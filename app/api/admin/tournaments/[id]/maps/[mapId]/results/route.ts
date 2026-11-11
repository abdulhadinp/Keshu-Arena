import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import {
  db,
  mapResultsTable,
  registrationsTable,
  tournamentMapsTable,
  tournamentsTable,
} from "@/lib/db";
import { getLeaderboard } from "@/lib/tournament-service";

const TeamResultSchema = z.object({
  registrationId: z.number().int().positive(),
  placement: z.number().int().min(1),
  kills: z.number().int().min(0).default(0),
});

const SaveResultsSchema = z.object({
  results: z.array(TeamResultSchema),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; mapId: string }> }
) {
  try {
    await requireAdminUser();
    const { id: rawTId, mapId: rawMId } = await params;
    const tournamentId = parseInt(rawTId, 10);
    const mapId = parseInt(rawMId, 10);

    if (isNaN(tournamentId) || isNaN(mapId)) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = SaveResultsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const results = parsed.data.results;

    // Check for duplicate teams or duplicate placements
    const teamIds = results.map((r) => r.registrationId);
    if (new Set(teamIds).size !== teamIds.length) {
      return NextResponse.json(
        { error: "A team can only have one result per map" },
        { status: 400 }
      );
    }

    const placements = results.map((r) => r.placement);
    if (new Set(placements).size !== placements.length) {
      return NextResponse.json(
        { error: "Each team must have a unique placement (1st, 2nd, 3rd, etc.)" },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      const [map] = await tx
        .select()
        .from(tournamentMapsTable)
        .where(
          and(
            eq(tournamentMapsTable.id, mapId),
            eq(tournamentMapsTable.tournamentId, tournamentId)
          )
        );

      if (!map) throw new Error("Map not found");

      if (results.length > 0) {
        const eligible = await tx
          .select({ id: registrationsTable.id })
          .from(registrationsTable)
          .where(
            and(
              eq(registrationsTable.tournamentId, tournamentId),
              eq(registrationsTable.status, "approved"),
              inArray(registrationsTable.id, teamIds)
            )
          );

        if (eligible.length !== results.length) {
          throw new Error(
            "Scores can only be submitted for approved teams in this tournament"
          );
        }
      }

      // Delete existing results for this map
      await tx.delete(mapResultsTable).where(eq(mapResultsTable.mapId, mapId));

      // Insert new scores
      if (results.length > 0) {
        await tx.insert(mapResultsTable).values(
          results.map((r) => ({
            mapId,
            registrationId: r.registrationId,
            placement: r.placement,
            kills: r.kills,
          }))
        );
      }

      // Mark this map as completed
      await tx
        .update(tournamentMapsTable)
        .set({ status: "completed" })
        .where(eq(tournamentMapsTable.id, mapId));

      // Check all maps status in tournament
      const allMaps = await tx
        .select({ status: tournamentMapsTable.status })
        .from(tournamentMapsTable)
        .where(eq(tournamentMapsTable.tournamentId, tournamentId));

      if (
        allMaps.length > 0 &&
        allMaps.every((m) => m.status === "completed")
      ) {
        await tx
          .update(tournamentsTable)
          .set({ status: "completed" })
          .where(eq(tournamentsTable.id, tournamentId));
      } else {
        await tx
          .update(tournamentsTable)
          .set({ status: "live" })
          .where(eq(tournamentsTable.id, tournamentId));
      }
    });

    const leaderboard = await getLeaderboard(tournamentId);
    return NextResponse.json(leaderboard ?? []);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to save results" },
      { status: 500 }
    );
  }
}

