import { NextRequest, NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/tournament-service";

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

    const leaderboard = await getLeaderboard(tournamentId);
    if (!leaderboard) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    return NextResponse.json(leaderboard);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load leaderboard" },
      { status: 500 }
    );
  }
}

