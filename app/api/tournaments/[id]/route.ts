import { asc, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser, isTournamentAdmin, requireAdminUser } from "@/lib/auth";
import {
  db,
  mapResultsTable,
  tournamentMapsTable,
  tournamentsTable,
} from "@/lib/db";
import { toAdminTournament, toTournamentDetail } from "@/lib/tournament-service";

const UpdateTournamentSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().max(2000).optional(),
  mode: z.enum(["BR", "CS"]).optional(),
  teamSize: z.coerce.number().refine((val) => [1, 2, 4].includes(val)).optional(),
  entryFeeNpr: z.coerce.number().min(0).optional(),
  maxTeams: z.coerce.number().min(2).max(100).optional(),
  startsAt: z.string().optional(),
  registrationDeadline: z.string().optional().nullable(),
  status: z.enum(["draft", "open", "full", "live", "completed", "cancelled"]).optional(),
  killPointValue: z.coerce.number().min(0).optional(),
  placementPoints: z.array(z.number()).optional(),
  paymentQrPath: z.string().optional().nullable(),
  mapNames: z.array(z.string()).optional(),
});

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
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId));

    if (!tournament) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    const user = await getAuthUser();
    const isAdmin = isTournamentAdmin(user);

    if (tournament.status === "draft" && !isAdmin) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    const detail = await toTournamentDetail(tournament, user?.id, isAdmin);
    return NextResponse.json(detail);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load tournament" },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    const [existing] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId));

    if (!existing) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateTournamentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const values: Partial<typeof tournamentsTable.$inferInsert> = {};

    if (data.title !== undefined) values.title = data.title.trim();
    if (data.description !== undefined) values.description = data.description.trim();
    if (data.mode !== undefined) values.mode = data.mode;
    if (data.teamSize !== undefined) values.teamSize = data.teamSize;
    if (data.entryFeeNpr !== undefined) values.entryFeeNpr = String(data.entryFeeNpr);
    if (data.maxTeams !== undefined) values.maxTeams = data.maxTeams;
    if (data.startsAt !== undefined) values.startsAt = new Date(data.startsAt);
    if (data.registrationDeadline !== undefined) {
      values.registrationDeadline = data.registrationDeadline
        ? new Date(data.registrationDeadline)
        : null;
    }
    if (data.status !== undefined) values.status = data.status;
    if (data.killPointValue !== undefined) values.killPointValue = data.killPointValue;
    if (data.placementPoints !== undefined) values.placementPoints = data.placementPoints;
    if (data.paymentQrPath !== undefined) values.paymentQrPath = data.paymentQrPath;

    await db.transaction(async (tx) => {
      if (Object.keys(values).length > 0) {
        await tx
          .update(tournamentsTable)
          .set(values)
          .where(eq(tournamentsTable.id, existing.id));
      }

      if (data.mapNames !== undefined) {
        const currentMaps = await tx
          .select()
          .from(tournamentMapsTable)
          .where(eq(tournamentMapsTable.tournamentId, existing.id))
          .orderBy(asc(tournamentMapsTable.position));

        if (data.mapNames.length < currentMaps.length) {
          const removed = currentMaps.slice(data.mapNames.length);
          const removedIds = removed.map((map) => map.id);
          if (removedIds.length > 0) {
            const results = await tx
              .select({ id: mapResultsTable.id })
              .from(mapResultsTable)
              .where(inArray(mapResultsTable.mapId, removedIds));
            if (results.length > 0) {
              throw new Error("Maps with saved results cannot be removed");
            }
            await tx
              .delete(tournamentMapsTable)
              .where(inArray(tournamentMapsTable.id, removedIds));
          }
        }

        for (let i = 0; i < data.mapNames.length; i++) {
          const name = data.mapNames[i].trim();
          const current = currentMaps[i];
          if (current) {
            await tx
              .update(tournamentMapsTable)
              .set({ name, position: i + 1 })
              .where(eq(tournamentMapsTable.id, current.id));
          } else {
            await tx.insert(tournamentMapsTable).values({
              tournamentId: existing.id,
              position: i + 1,
              name,
            });
          }
        }
      }
    });

    const [updated] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, existing.id));

    return NextResponse.json(await toAdminTournament(updated!));
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to update tournament" },
      { status: 500 }
    );
  }
}
