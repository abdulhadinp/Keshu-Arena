import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import { db, tournamentMapsTable } from "@/lib/db";

const UpdateMapSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  startsAt: z.string().optional().nullable(),
  status: z.enum(["upcoming", "live", "completed"]).optional(),
  roomCode: z.string().max(50).optional().nullable(),
  roomPassword: z.string().max(50).optional().nullable(),
});

export async function PATCH(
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

    const [map] = await db
      .select()
      .from(tournamentMapsTable)
      .where(
        and(
          eq(tournamentMapsTable.id, mapId),
          eq(tournamentMapsTable.tournamentId, tournamentId)
        )
      );

    if (!map) {
      return NextResponse.json({ error: "Map not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateMapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const values: Partial<typeof tournamentMapsTable.$inferInsert> = {};
    if (parsed.data.name !== undefined) values.name = parsed.data.name.trim();
    if (parsed.data.startsAt !== undefined) {
      values.startsAt = parsed.data.startsAt
        ? new Date(parsed.data.startsAt)
        : null;
    }
    if (parsed.data.status !== undefined) values.status = parsed.data.status;
    if (parsed.data.roomCode !== undefined) {
      values.roomCode = parsed.data.roomCode?.trim() || null;
    }
    if (parsed.data.roomPassword !== undefined) {
      values.roomPassword = parsed.data.roomPassword?.trim() || null;
    }

    const [updated] = await db
      .update(tournamentMapsTable)
      .set(values)
      .where(eq(tournamentMapsTable.id, map.id))
      .returning();

    return NextResponse.json(updated);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to update map" },
      { status: 500 }
    );
  }
}

