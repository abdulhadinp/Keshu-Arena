import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import { db, tournamentMapsTable, tournamentsTable } from "@/lib/db";

const CreateMapSchema = z.object({
  name: z.string().min(2, "Map name is required").max(60),
  startsAt: z.string().optional().nullable(),
  roomCode: z.string().max(50).optional().nullable(),
  roomPassword: z.string().max(50).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminUser();
    const { id: rawId } = await params;
    const tournamentId = parseInt(rawId, 10);
    if (isNaN(tournamentId)) {
      return NextResponse.json({ error: "Invalid tournament ID" }, { status: 400 });
    }

    const [tournament] = await db
      .select({ id: tournamentsTable.id })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId));

    if (!tournament) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = CreateMapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const currentMaps = await db
      .select({ position: tournamentMapsTable.position })
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournament.id));

    const nextPosition =
      Math.max(0, ...currentMaps.map((m) => m.position)) + 1;

    const [created] = await db
      .insert(tournamentMapsTable)
      .values({
        tournamentId: tournament.id,
        position: nextPosition,
        name: parsed.data.name.trim(),
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : null,
        roomCode: parsed.data.roomCode?.trim() || null,
        roomPassword: parsed.data.roomPassword?.trim() || null,
        status: "upcoming",
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to create map" },
      { status: 500 }
    );
  }
}

