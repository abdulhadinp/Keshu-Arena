import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db, tournamentsTable } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const tournamentId = parseInt(rawId, 10);
    if (isNaN(tournamentId)) {
      return NextResponse.json({ error: "Invalid tournament ID" }, { status: 400 });
    }

    const [tournament] = await db
      .select({ paymentQrPath: tournamentsTable.paymentQrPath })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId));

    if (!tournament?.paymentQrPath) {
      return NextResponse.json({ error: "No payment QR configured" }, { status: 404 });
    }

    // If it's a full URL, redirect directly
    if (tournament.paymentQrPath.startsWith("http://") || tournament.paymentQrPath.startsWith("https://")) {
      return NextResponse.redirect(tournament.paymentQrPath);
    }

    // If it's stored in Supabase Storage, generate a signed URL
    const supabaseAdmin = createAdminClient();
    if (supabaseAdmin) {
      const bucket = "tournament_assets";
      const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUrl(tournament.paymentQrPath, 3600);

      if (!error && data?.signedUrl) {
        return NextResponse.redirect(data.signedUrl);
      }
    }

    return NextResponse.json({ path: tournament.paymentQrPath });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load payment QR" },
      { status: 500 }
    );
  }
}

