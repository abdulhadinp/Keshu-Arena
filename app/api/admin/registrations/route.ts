import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth";
import { db, registrationsTable } from "@/lib/db";
import { toAdminRegistration } from "@/lib/tournament-service";

export async function GET(req: NextRequest) {
  try {
    await requireAdminUser();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const tournamentIdStr = searchParams.get("tournamentId");

    const filters = [];
    if (status) {
      filters.push(eq(registrationsTable.status, status));
    }
    if (tournamentIdStr) {
      const tId = parseInt(tournamentIdStr, 10);
      if (!isNaN(tId)) {
        filters.push(eq(registrationsTable.tournamentId, tId));
      }
    }

    const rows = await db
      .select()
      .from(registrationsTable)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(registrationsTable.createdAt));

    const response = await Promise.all(rows.map(toAdminRegistration));
    return NextResponse.json(response);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load registrations" },
      { status: 500 }
    );
  }
}

