import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser } from "@/lib/auth";
import { db, playerTeamsTable } from "@/lib/db";

const TeamMemberSchema = z.object({
  gameName: z.string().min(1, "Name required").max(60),
  uid: z.string().min(5, "UID required").max(30),
});

const CreateTeamSchema = z.object({
  name: z.string().min(2, "Team name required").max(80),
  members: z
    .array(TeamMemberSchema)
    .refine((m) => m.length === 2 || m.length === 4, {
      message: "Teams must have exactly 2 (Duo) or 4 (Squad) players",
    }),
});

export async function GET() {
  try {
    const user = await requireAuthUser();

    const teams = await db
      .select()
      .from(playerTeamsTable)
      .where(eq(playerTeamsTable.userId, user.id))
      .orderBy(asc(playerTeamsTable.createdAt));

    return NextResponse.json(teams);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load teams" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();

    const parsed = CreateTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const { name, members } = parsed.data;
    const uniqueUids = new Set(members.map((m) => m.uid.trim()));
    if (uniqueUids.size !== members.length) {
      return NextResponse.json(
        { error: "Each team member must have a unique UID" },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(playerTeamsTable)
      .values({
        userId: user.id,
        name: name.trim(),
        members: members.map((m) => ({
          gameName: m.gameName.trim(),
          uid: m.uid.trim(),
        })),
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to create team" },
      { status: 500 }
    );
  }
}

