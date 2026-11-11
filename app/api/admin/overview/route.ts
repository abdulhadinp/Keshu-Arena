import { count, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth";
import { db, registrationsTable, tournamentsTable } from "@/lib/db";
import { toAdminRegistration } from "@/lib/tournament-service";

export async function GET() {
  try {
    await requireAdminUser();

    const [
      [totalTournaments],
      [openTournaments],
      [pendingPayments],
      [approvedTeams],
      recentRows,
    ] = await Promise.all([
      db.select({ total: count() }).from(tournamentsTable),
      db
        .select({ total: count() })
        .from(tournamentsTable)
        .where(eq(tournamentsTable.status, "open")),
      db
        .select({ total: count() })
        .from(registrationsTable)
        .where(eq(registrationsTable.status, "pending_review")),
      db
        .select({ total: count() })
        .from(registrationsTable)
        .where(eq(registrationsTable.status, "approved")),
      db
        .select()
        .from(registrationsTable)
        .orderBy(desc(registrationsTable.createdAt))
        .limit(8),
    ]);

    const recentRegistrations = await Promise.all(
      recentRows.map(toAdminRegistration)
    );

    return NextResponse.json({
      totalTournaments: totalTournaments?.total || 0,
      openTournaments: openTournaments?.total || 0,
      pendingPayments: pendingPayments?.total || 0,
      approvedTeams: approvedTeams?.total || 0,
      recentRegistrations,
    });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load admin overview" },
      { status: 500 }
    );
  }
}

