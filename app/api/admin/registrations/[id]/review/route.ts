import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import { db, registrationsTable } from "@/lib/db";
import { toAdminRegistration } from "@/lib/tournament-service";

const ReviewSchema = z.object({
  status: z.enum(["approved", "rejected", "pending_review", "awaiting_payment"]),
  note: z.string().max(500).optional().nullable(),
  slotNumber: z.coerce.number().min(1).max(100).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminUser();
    const { id: rawId } = await params;
    const registrationId = parseInt(rawId, 10);
    if (isNaN(registrationId)) {
      return NextResponse.json({ error: "Invalid registration ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = ReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join(", ") },
        { status: 400 }
      );
    }

    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, registrationId));

    if (!registration) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const { status, note, slotNumber } = parsed.data;

    if (status === "approved" && !registration.paymentProofPath) {
      return NextResponse.json(
        { error: "Payment proof screenshot is required before approval" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(registrationsTable)
      .set({
        status,
        reviewerNote: note?.trim() || null,
        reviewedBy: admin.id,
        ...(slotNumber !== undefined ? { slotNumber } : {}),
      })
      .where(eq(registrationsTable.id, registration.id))
      .returning();

    return NextResponse.json(await toAdminRegistration(updated!));
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to review registration" },
      { status: 500 }
    );
  }
}

// Support PATCH as well
export { POST as PATCH };

