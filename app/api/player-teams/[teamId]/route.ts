import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser } from "@/lib/auth";
import { db, playerTeamsTable } from "@/lib/db";

const TeamMemberSchema = z.object({
  gameName: z.string().min(1, "Name required").max(60),
  uid: z.string().min(5, "UID required").max(30),
});

const UpdateTeamSchema = z.object({
  name: z.string().min(2, "Team name required").max(80),
  members: z
    .array(TeamMemberSchema)
    .refine((m) => m.length === 2 || m.length === 4, {
      message: "Teams must have exactly 2 (Duo) or 4 (Squad) players",
    }),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { teamId: rawId } = await params;
    const teamId = parseInt(rawId, 10);
    if (isNaN(teamId)) {
      return NextResponse.json({ error: "Invalid team ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = UpdateTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const { name, members } = parsed.data;
    const [updated] = await db
      .update(playerTeamsTable)
      .set({
        name: name.trim(),
        members: members.map((m) => ({
          gameName: m.gameName.trim(),
          uid: m.uid.trim(),
        })),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(playerTeamsTable.id, teamId),
          eq(playerTeamsTable.userId, user.id)
        )
      )
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to update team" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { teamId: rawId } = await params;
    const teamId = parseInt(rawId, 10);
    if (isNaN(teamId)) {
      return NextResponse.json({ error: "Invalid team ID" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(playerTeamsTable)
      .where(
        and(
          eq(playerTeamsTable.id, teamId),
          eq(playerTeamsTable.userId, user.id)
        )
      )
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    return new NextResponse(null, { status: 204 });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to delete team" },
      { status: 500 }
    );
  }
}

