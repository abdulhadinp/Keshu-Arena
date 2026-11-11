import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser } from "@/lib/auth";
import { db, playerProfilesTable } from "@/lib/db";

const SaveProfileSchema = z.object({
  gameName: z.string().min(2, "In-game name must be at least 2 characters").max(60),
  uid: z.string().min(5, "Free Fire UID must be at least 5 digits").max(30),
  phone: z.string().max(20).optional().nullable(),
  whatsapp: z.string().max(20).optional().nullable(),
  stats: z
    .object({
      kd: z.number().optional(),
      headshots: z.number().optional(),
      tier: z.string().optional(),
      matches: z.number().optional(),
      wins: z.number().optional(),
    })
    .optional()
    .nullable(),
});

export async function GET() {
  try {
    const user = await requireAuthUser();

    const [profile] = await db
      .select()
      .from(playerProfilesTable)
      .where(eq(playerProfilesTable.userId, user.id));

    return NextResponse.json({
      profile: profile || null,
      email: user.email,
    });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();

    const parsed = SaveProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const { gameName, uid, phone, whatsapp, stats } = parsed.data;

    const [profile] = await db
      .insert(playerProfilesTable)
      .values({
        userId: user.id,
        gameName: gameName.trim(),
        uid: uid.trim(),
        phone: phone ? phone.trim() : null,
        whatsapp: whatsapp ? whatsapp.trim() : null,
        stats: stats || null,
      })
      .onConflictDoUpdate({
        target: playerProfilesTable.userId,
        set: {
          gameName: gameName.trim(),
          uid: uid.trim(),
          phone: phone ? phone.trim() : null,
          whatsapp: whatsapp ? whatsapp.trim() : null,
          stats: stats || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json(profile);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to save profile" },
      { status: 500 }
    );
  }
}

