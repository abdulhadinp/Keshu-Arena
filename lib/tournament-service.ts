import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import {
  db,
  mapResultsTable,
  registrationsTable,
  tournamentCheckInsTable,
  tournamentMapsTable,
  tournamentsTable,
  type Registration,
  type Tournament,
  type TournamentMember,
} from "./db";

export type ApiPlayer = TournamentMember & { checkedIn: boolean };

export async function toTournamentSummary(tournament: Tournament) {
  const [maps, [registered], [approved]] = await Promise.all([
    db
      .select()
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournament.id))
      .orderBy(asc(tournamentMapsTable.position)),
    db
      .select({ total: count() })
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, tournament.id),
          ne(registrationsTable.status, "rejected")
        )
      ),
    db
      .select({ total: count() })
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, tournament.id),
          eq(registrationsTable.status, "approved")
        )
      ),
  ]);

  const isFull = (registered?.total || 0) >= tournament.maxTeams;
  return {
    id: tournament.id,
    title: tournament.title,
    description: tournament.description,
    mode: tournament.mode,
    teamSize: tournament.teamSize,
    entryFeeNpr: Number(tournament.entryFeeNpr || 0),
    maxTeams: tournament.maxTeams,
    startsAt: tournament.startsAt,
    registrationDeadline: tournament.registrationDeadline,
    status:
      tournament.status === "open" && isFull ? "full" : tournament.status,
    mapCount: maps.length,
    mapNames: maps.map((map) => map.name),
    killPointValue: tournament.killPointValue,
    placementPoints: tournament.placementPoints,
    registeredTeams: registered?.total || 0,
    approvedTeams: approved?.total || 0,
    paymentQrAvailable: Boolean(tournament.paymentQrPath),
  };
}

export async function toTournamentDetail(
  tournament: Tournament,
  userId?: string | null,
  isAdmin?: boolean
) {
  const [summary, maps, userReg] = await Promise.all([
    toTournamentSummary(tournament),
    db
      .select()
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournament.id))
      .orderBy(asc(tournamentMapsTable.position)),
    userId
      ? db
          .select({ status: registrationsTable.status })
          .from(registrationsTable)
          .where(
            and(
              eq(registrationsTable.tournamentId, tournament.id),
              eq(registrationsTable.userId, userId)
            )
          )
          .then((rows) => rows[0])
      : Promise.resolve(null),
  ]);

  const canViewCredentials = isAdmin || userReg?.status === "approved";

  return {
    ...summary,
    maps: maps.map((map) => ({
      id: map.id,
      position: map.position,
      name: map.name,
      startsAt: map.startsAt,
      status: map.status,
      // Credentials only visible to approved teams or admin
      roomCode: canViewCredentials ? map.roomCode : null,
      roomPassword: canViewCredentials ? map.roomPassword : null,
      hasCredentials: Boolean(map.roomCode || map.roomPassword),
    })),
  };
}

export async function toAdminTournament(tournament: Tournament) {
  const [detail, maps] = await Promise.all([
    toTournamentDetail(tournament, null, true),
    db
      .select()
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournament.id))
      .orderBy(asc(tournamentMapsTable.position)),
  ]);

  return {
    ...detail,
    paymentQrPath: tournament.paymentQrPath,
    maps: maps.map((map) => ({
      id: map.id,
      position: map.position,
      name: map.name,
      startsAt: map.startsAt,
      status: map.status,
      roomCode: map.roomCode,
      roomPassword: map.roomPassword,
    })),
  };
}

export async function registrationMembers(
  registration: Registration
): Promise<ApiPlayer[]> {
  const checkIns = await db
    .select({ uid: tournamentCheckInsTable.uid })
    .from(tournamentCheckInsTable)
    .where(eq(tournamentCheckInsTable.registrationId, registration.id));
  const checkedInUids = new Set(checkIns.map((checkIn) => checkIn.uid));

  return (registration.members || []).map((member) => ({
    ...member,
    checkedIn: checkedInUids.has(member.uid),
  }));
}

export async function toRegistration(registration: Registration) {
  const [tournament, members] = await Promise.all([
    db
      .select({ title: tournamentsTable.title })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, registration.tournamentId))
      .then((rows) => rows[0]),
    registrationMembers(registration),
  ]);

  return {
    id: registration.id,
    tournamentId: registration.tournamentId,
    tournamentTitle: tournament?.title ?? "Tournament",
    teamName: registration.teamName,
    members,
    slotNumber: registration.slotNumber,
    status: registration.status,
    paymentProofPath: registration.paymentProofPath,
    reviewerNote: registration.reviewerNote,
    createdAt: registration.createdAt,
  };
}

export async function toMyRegistration(registration: Registration) {
  const [base, tournament, maps] = await Promise.all([
    toRegistration(registration),
    db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, registration.tournamentId))
      .then((rows) => rows[0]),
    db
      .select()
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, registration.tournamentId))
      .orderBy(asc(tournamentMapsTable.position)),
  ]);

  return {
    ...base,
    startsAt: tournament?.startsAt ?? registration.createdAt,
    entryFeeNpr: Number(tournament?.entryFeeNpr || 0),
    paymentQrAvailable: Boolean(tournament?.paymentQrPath),
    maps: maps.map((map) => ({
      id: map.id,
      position: map.position,
      name: map.name,
      startsAt: map.startsAt,
      status: map.status,
      // Strictly reveal room credentials ONLY to approved teams
      ...(registration.status === "approved"
        ? {
            roomCode: map.roomCode,
            roomPassword: map.roomPassword,
          }
        : {
            roomCode: null,
            roomPassword: null,
          }),
    })),
  };
}

export async function toAdminRegistration(registration: Registration) {
  const [base, tournament] = await Promise.all([
    toRegistration(registration),
    db
      .select({ entryFeeNpr: tournamentsTable.entryFeeNpr })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, registration.tournamentId))
      .then((rows) => rows[0]),
  ]);

  return {
    ...base,
    userEmail: registration.ownerEmail,
    entryFeeNpr: Number(tournament?.entryFeeNpr || 0),
  };
}

export async function getLeaderboard(tournamentId: number) {
  const [tournament, maps, registrations] = await Promise.all([
    db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId))
      .then((rows) => rows[0]),
    db
      .select()
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournamentId))
      .orderBy(asc(tournamentMapsTable.position)),
    db
      .select()
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, tournamentId),
          eq(registrationsTable.status, "approved")
        )
      ),
  ]);
  if (!tournament) return null;

  const mapIds = maps.map((map) => map.id);
  const [results, checkIns] = await Promise.all([
    mapIds.length
      ? db
          .select()
          .from(mapResultsTable)
          .where(inArray(mapResultsTable.mapId, mapIds))
      : Promise.resolve([]),
    db
      .select({
        registrationId: tournamentCheckInsTable.registrationId,
        uid: tournamentCheckInsTable.uid,
      })
      .from(tournamentCheckInsTable)
      .where(eq(tournamentCheckInsTable.tournamentId, tournamentId)),
  ]);

  const resultByKey = new Map(
    results.map((row) => [`${row.mapId}:${row.registrationId}`, row])
  );
  const checkedInByRegistration = new Map<number, Set<string>>();
  for (const checkIn of checkIns) {
    const current =
      checkedInByRegistration.get(checkIn.registrationId) ?? new Set();
    current.add(checkIn.uid);
    checkedInByRegistration.set(checkIn.registrationId, current);
  }

  const pointsForPlace = (place: number | null) =>
    place ? (tournament.placementPoints[place - 1] ?? 0) : 0;

  const rows = registrations.map((registration) => {
    const memberCheckins =
      checkedInByRegistration.get(registration.id) ?? new Set<string>();
    let totalKills = 0;
    let totalPlacementPoints = 0;
    let totalPoints = 0;

    const mapScores = maps.map((map) => {
      const result = resultByKey.get(`${map.id}:${registration.id}`);
      const placement = result?.placement ?? null;
      const kills = result?.kills ?? 0;
      const placementPoints = pointsForPlace(placement);
      const points = placementPoints + kills * tournament.killPointValue;
      totalKills += kills;
      totalPlacementPoints += placementPoints;
      totalPoints += points;
      return {
        mapId: map.id,
        mapName: map.name,
        placement,
        kills,
        points,
      };
    });

    return {
      registrationId: registration.id,
      teamName: registration.teamName,
      slotNumber: registration.slotNumber,
      members: (registration.members || []).map((member) => ({
        ...member,
        checkedIn: memberCheckins.has(member.uid),
      })),
      totalKills,
      totalPlacementPoints,
      totalPoints,
      mapScores,
    };
  });

  rows.sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.totalKills - a.totalKills ||
      b.totalPlacementPoints - a.totalPlacementPoints ||
      a.teamName.localeCompare(b.teamName)
  );

  return rows.map((row, index) => ({ rank: index + 1, ...row }));
}
