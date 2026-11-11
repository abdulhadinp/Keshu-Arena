import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser } from "@/lib/auth";
import {
  db,
  registrationsTable,
  tournamentCheckInsTable,
} from "@/lib/db";

const CheckInSchema = z.object({
  uid: z.string().min(4, "UID is required"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { id: rawId } = await params;
    const tournamentId = parseInt(rawId, 10);
    if (isNaN(tournamentId)) {
      return NextResponse.json({ error: "Invalid tournament ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = CheckInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const targetUid = parsed.data.uid.trim();

    // Find the approved registration for this tournament that contains this UID
    const approvedTeams = await db
      .select()
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, tournamentId),
          eq(registrationsTable.status, "approved")
        )
      );

    const matchingReg = approvedTeams.find(
      (reg) =>
        (reg.userId === user.id || reg.members?.some((m) => m.uid === targetUid)) &&
        reg.members?.some((m) => m.uid === targetUid)
    );

    if (!matchingReg) {
      return NextResponse.json(
        { error: "UID is not part of an approved registration for this tournament" },
        { status: 404 }
      );
    }

    const member = matchingReg.members.find((m) => m.uid === targetUid)!;

    // Check if already checked in
    const [existing] = await db
      .select()
      .from(tournamentCheckInsTable)
      .where(
        and(
          eq(tournamentCheckInsTable.tournamentId, tournamentId),
          eq(tournamentCheckInsTable.uid, targetUid)
        )
      );

    if (existing) {
      return NextResponse.json({
        result: "already_checked_in",
        gameName: member.gameName,
        uid: targetUid,
        teamName: matchingReg.teamName,
        registrationId: matchingReg.id,
        checkedInAt: existing.checkedInAt,
      });
    }

    const [created] = await db
      .insert(tournamentCheckInsTable)
      .values({
        tournamentId,
        registrationId: matchingReg.id,
        uid: targetUid,
        checkedInBy: user.id,
      })
      .returning();

    return NextResponse.json({
      result: "checked_in",
      gameName: member.gameName,
      uid: targetUid,
      teamName: matchingReg.teamName,
      registrationId: matchingReg.id,
      checkedInAt: created.checkedInAt,
    });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to check in" },
      { status: 500 }
    );
  }
}

