import { and, asc, eq, ne } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import { db, tournamentMapsTable, tournamentsTable } from "@/lib/db";
import { toAdminTournament, toTournamentSummary } from "@/lib/tournament-service";

const CreateTournamentSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(2000).optional().default(""),
  mode: z.enum(["BR", "CS"]),
  teamSize: z.coerce.number().refine((val) => [1, 2, 4].includes(val), {
    message: "Team size must be 1 (Solo), 2 (Duo), or 4 (Squad)",
  }),
  entryFeeNpr: z.coerce.number().min(0).default(0),
  maxTeams: z.coerce.number().min(2).max(100),
  startsAt: z.string().datetime({ offset: true }).or(z.string()),
  registrationDeadline: z.string().datetime({ offset: true }).or(z.string()).optional().nullable(),
  status: z.enum(["draft", "open", "full", "live", "completed", "cancelled"]).default("open"),
  mapNames: z.array(z.string()).default([]),
  killPointValue: z.coerce.number().min(0).default(1),
  placementPoints: z.array(z.number()).default([12, 9, 8, 7, 6, 5, 4, 3, 2, 1]),
  paymentQrPath: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");
    const status = searchParams.get("status");

    const filters = [ne(tournamentsTable.status, "draft")];
    if (mode && (mode === "BR" || mode === "CS")) {
      filters.push(eq(tournamentsTable.mode, mode));
    }

    const rows = await db
      .select()
      .from(tournamentsTable)
      .where(and(...filters))
      .orderBy(asc(tournamentsTable.startsAt));

    const summaries = await Promise.all(rows.map(toTournamentSummary));
    const visible = status
      ? summaries.filter((item) => item.status === status)
      : summaries;

    return NextResponse.json(visible);
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { error: err.message || "Failed to load tournaments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminUser();
    const body = await req.json();
    const parsed = CreateTournamentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const [created] = await db.transaction(async (tx) => {
      const [tournament] = await tx
        .insert(tournamentsTable)
        .values({
          title: data.title.trim(),
          description: data.description.trim(),
          mode: data.mode,
          teamSize: data.teamSize,
          entryFeeNpr: String(data.entryFeeNpr),
          maxTeams: data.maxTeams,
          startsAt: new Date(data.startsAt),
          registrationDeadline: data.registrationDeadline
            ? new Date(data.registrationDeadline)
            : null,
          status: data.status,
          killPointValue: data.killPointValue,
          placementPoints: data.placementPoints,
          paymentQrPath: data.paymentQrPath ?? null,
          createdBy: admin.id,
        })
        .returning();

      if (!tournament) throw new Error("Failed to create tournament");

      if (data.mapNames.length > 0) {
        await tx.insert(tournamentMapsTable).values(
          data.mapNames.map((name, index) => ({
            tournamentId: tournament.id,
            position: index + 1,
            name: name.trim(),
          }))
        );
      }

      return [tournament];
    });

    const result = await toAdminTournament(created);
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to create tournament" },
      { status: 500 }
    );
  }
}
