import { and, asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import {
  db,
  registrationsTable,
  tournamentCheckInsTable,
} from "@/lib/db";
import { registrationMembers } from "@/lib/tournament-service";

const VerifyUIDSchema = z.object({
  uid: z.string().min(4, "UID is required"),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminUser();
    const { id: rawId } = await params;
    const tournamentId = parseInt(rawId, 10);
    if (isNaN(tournamentId)) {
      return NextResponse.json({ error: "Invalid tournament ID" }, { status: 400 });
    }

    const rows = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.tournamentId, tournamentId))
      .orderBy(asc(registrationsTable.teamName));

    const response = await Promise.all(
      rows.map(async (reg) => {
        const members = await registrationMembers(reg);
        return {
          registrationId: reg.id,
          teamName: reg.teamName,
          status: reg.status,
          slotNumber: reg.slotNumber,
          members,
          checkedInCount: members.filter((m) => m.checkedIn).length,
        };
      })
    );

    return NextResponse.json(response);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load check-ins" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminUser();
    const { id: rawId } = await params;
    const tournamentId = parseInt(rawId, 10);
    if (isNaN(tournamentId)) {
      return NextResponse.json({ error: "Invalid tournament ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = VerifyUIDSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const uid = parsed.data.uid.trim();

    // Check approved teams for this tournament
    const approvedTeams = await db
      .select()
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, tournamentId),
          eq(registrationsTable.status, "approved")
        )
      );

    const match = approvedTeams.find((reg) =>
      reg.members?.some((m) => m.uid === uid)
    );

    if (!match) {
      return NextResponse.json(
        { error: "UID is not part of any approved team in this tournament" },
        { status: 404 }
      );
    }

    const member = match.members.find((m) => m.uid === uid)!;

    // Check if already checked in
    const [existing] = await db
      .select()
      .from(tournamentCheckInsTable)
      .where(
        and(
          eq(tournamentCheckInsTable.tournamentId, tournamentId),
          eq(tournamentCheckInsTable.uid, uid)
        )
      );

    if (existing) {
      return NextResponse.json({
        result: "already_checked_in",
        gameName: member.gameName,
        uid,
        teamName: match.teamName,
        registrationId: match.id,
        checkedInAt: existing.checkedInAt,
      });
    }

    const [created] = await db
      .insert(tournamentCheckInsTable)
      .values({
        tournamentId,
        registrationId: match.id,
        uid,
        checkedInBy: admin.id,
      })
      .returning();

    return NextResponse.json({
      result: "checked_in",
      gameName: member.gameName,
      uid,
      teamName: match.teamName,
      registrationId: match.id,
      checkedInAt: created.checkedInAt,
    });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to verify check-in" },
      { status: 500 }
    );
  }
}

