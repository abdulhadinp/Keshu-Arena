import { and, eq, ne } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser } from "@/lib/auth";
import { db, registrationsTable, tournamentsTable } from "@/lib/db";
import { toRegistration } from "@/lib/tournament-service";

const MemberSchema = z.object({
  gameName: z.string().min(1, "Player name is required").max(60),
  uid: z.string().min(5, "Free Fire UID is too short").max(30),
});

const RegisterSchema = z.object({
  teamName: z.string().min(2, "Team name is required").max(80),
  members: z.array(MemberSchema).min(1, "At least one player is required"),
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
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const { teamName, members: rawMembers } = parsed.data;
    const members = rawMembers.map((m) => ({
      gameName: m.gameName.trim(),
      uid: m.uid.trim(),
    }));

    // Verify all UIDs inside the roster are unique
    const uniqueUids = new Set(members.map((m) => m.uid));
    if (uniqueUids.size !== members.length) {
      return NextResponse.json(
        { error: "Each player in the roster must have a unique Free Fire UID" },
        { status: 400 }
      );
    }

    // Atomic transaction with row locking
    const created = await db.transaction(async (tx) => {
      const [tournament] = await tx
        .select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, tournamentId))
        .for("update");

      if (!tournament || tournament.status === "draft") {
        throw new Error("Tournament not found");
      }

      if (tournament.status !== "open") {
        throw new Error(`Registration is closed (status: ${tournament.status})`);
      }

      if (members.length !== tournament.teamSize) {
        throw new Error(
          `This event requires exactly ${tournament.teamSize} player(s)`
        );
      }

      if (
        tournament.registrationDeadline &&
        new Date(tournament.registrationDeadline).getTime() < Date.now()
      ) {
        throw new Error("The registration deadline has passed");
      }

      // Check if user already registered for this tournament
      const [existingUserReg] = await tx
        .select({ id: registrationsTable.id })
        .from(registrationsTable)
        .where(
          and(
            eq(registrationsTable.tournamentId, tournament.id),
            eq(registrationsTable.userId, user.id),
            ne(registrationsTable.status, "rejected")
          )
        );

      if (existingUserReg) {
        throw new Error("You already have an active registration for this event");
      }

      // Check slot availability (never exceed max_slots)
      const currentRegistrations = await tx
        .select({
          id: registrationsTable.id,
          status: registrationsTable.status,
          members: registrationsTable.members,
          slotNumber: registrationsTable.slotNumber,
        })
        .from(registrationsTable)
        .where(eq(registrationsTable.tournamentId, tournament.id));

      const active = currentRegistrations.filter(
        (reg) => reg.status !== "rejected"
      );

      if (active.length >= tournament.maxTeams) {
        throw new Error("This tournament is full");
      }

      // Verify no member UID is already registered in another active team
      const existingUids = new Set(
        active.flatMap((reg) => (reg.members || []).map((m) => m.uid))
      );
      for (const m of members) {
        if (existingUids.has(m.uid)) {
          throw new Error(
            `Player with UID ${m.uid} (${m.gameName}) is already registered in another team`
          );
        }
      }

      // Calculate next available slot number
      const assignedSlots = new Set(
        active.map((reg) => reg.slotNumber).filter(Boolean)
      );
      let nextSlot = 1;
      while (assignedSlots.has(nextSlot) && nextSlot <= tournament.maxTeams) {
        nextSlot++;
      }

      const [newRegistration] = await tx
        .insert(registrationsTable)
        .values({
          tournamentId: tournament.id,
          userId: user.id,
          ownerEmail: user.email,
          teamName: teamName.trim(),
          members,
          slotNumber: nextSlot <= tournament.maxTeams ? nextSlot : null,
          status: "awaiting_payment",
        })
        .returning();

      return newRegistration;
    });

    const responseData = await toRegistration(created);
    return NextResponse.json(responseData, { status: 201 });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = error?.message || "Failed to register";
    const status = message.includes("full") || message.includes("already") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

