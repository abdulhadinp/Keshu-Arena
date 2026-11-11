import { NextResponse } from "next/server";
import { getAuthUser, isTournamentAdmin } from "@/lib/auth";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ user: null, isAdmin: false });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      user_metadata: user.user_metadata,
    },
    isAdmin: isTournamentAdmin(user),
  });
}

