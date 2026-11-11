import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/auth";
import { db, registrationsTable } from "@/lib/db";
import { toMyRegistration } from "@/lib/tournament-service";

export async function GET() {
  try {
    const user = await requireAuthUser();

    const registrations = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.userId, user.id))
      .orderBy(desc(registrationsTable.createdAt));

    const response = await Promise.all(registrations.map(toMyRegistration));
    return NextResponse.json(response);
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to load registrations" },
      { status: 500 }
    );
  }
}

