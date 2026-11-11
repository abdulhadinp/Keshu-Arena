import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isTournamentAdmin, requireAuthUser } from "@/lib/auth";
import { db, registrationsTable } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { toRegistration } from "@/lib/tournament-service";

const SubmitProofSchema = z.object({
  objectPath: z.string().min(1, "Object path is required"),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { id: rawId } = await params;
    const registrationId = parseInt(rawId, 10);
    if (isNaN(registrationId)) {
      return NextResponse.json({ error: "Invalid registration ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = SubmitProofSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, registrationId));

    if (!registration) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    if (registration.userId !== user.id && !isTournamentAdmin(user)) {
      return NextResponse.json(
        { error: "This registration belongs to another user" },
        { status: 403 }
      );
    }

    if (registration.status === "approved") {
      return NextResponse.json(
        { error: "An approved registration cannot be altered" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(registrationsTable)
      .set({
        paymentProofPath: parsed.data.objectPath,
        paymentProofSubmittedAt: new Date(),
        status: "pending_review",
        reviewerNote: null,
        reviewedBy: null,
      })
      .where(eq(registrationsTable.id, registration.id))
      .returning();

    return NextResponse.json(await toRegistration(updated!));
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to submit payment proof" },
      { status: 500 }
    );
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { id: rawId } = await params;
    const registrationId = parseInt(rawId, 10);
    if (isNaN(registrationId)) {
      return NextResponse.json({ error: "Invalid registration ID" }, { status: 400 });
    }

    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, registrationId));

    if (!registration || !registration.paymentProofPath) {
      return NextResponse.json({ error: "Payment proof not found" }, { status: 404 });
    }

    const isAdmin = isTournamentAdmin(user);
    if (registration.userId !== user.id && !isAdmin) {
      return NextResponse.json(
        { error: "Not authorized to view this payment proof" },
        { status: 403 }
      );
    }

    // If it's a full public URL, redirect
    if (
      registration.paymentProofPath.startsWith("http://") ||
      registration.paymentProofPath.startsWith("https://")
    ) {
      return NextResponse.redirect(registration.paymentProofPath);
    }

    // Generate signed URL from Supabase Storage bucket
    const supabaseAdmin = createAdminClient();
    if (supabaseAdmin) {
      const bucket = "payment_proofs";
      const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUrl(registration.paymentProofPath, 3600);

      if (!error && data?.signedUrl) {
        return NextResponse.redirect(data.signedUrl);
      }
    }

    return NextResponse.json({ path: registration.paymentProofPath });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load proof" },
      { status: 500 }
    );
  }
}

