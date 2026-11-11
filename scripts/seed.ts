import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../lib/db/schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.log("No DATABASE_URL provided, skipping seed.");
  process.exit(0);
}

const client = postgres(connectionString, { prepare: false });
const db = drizzle(client, { schema });

async function seed() {
  console.log("Seeding Free Fire Tournament Platform database...");

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  console.log("Inserting tournaments...");
  const [t1] = await db
    .insert(schema.tournamentsTable)
    .values({
      title: "Free Fire Nepal Championship 2026 - Qualifiers",
      description:
        "Official community qualifier hosted by @KeshuWithStory. 12 Teams, 3 Maps (Bermuda, Purgatory, Alpine). Top squads advance to Finals.",
      mode: "BR",
      teamSize: 4,
      entryFeeNpr: "200.00",
      maxTeams: 12,
      startsAt: new Date(now.getTime() + 30 * 60 * 60 * 1000),
      registrationDeadline: tomorrow,
      status: "open",
      killPointValue: 1,
      placementPoints: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      createdBy: "admin-seed",
    })
    .returning();

  const [t2] = await db
    .insert(schema.tournamentsTable)
    .values({
      title: "Keshu Clash Squad 4v4 Weekend Showdown",
      description:
        "Fast-paced 4v4 Clash Squad single elimination tournament. 8 slots, first come first serve. Free entry with cash prize!",
      mode: "CS",
      teamSize: 4,
      entryFeeNpr: "0.00",
      maxTeams: 8,
      startsAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
      registrationDeadline: tomorrow,
      status: "open",
      killPointValue: 1,
      placementPoints: [1, 0],
      createdBy: "admin-seed",
    })
    .returning();

  const [t3] = await db
    .insert(schema.tournamentsTable)
    .values({
      title: "Midnight Solo Rush - Bermuda Blitz",
      description:
        "Solo survival contest. 48 players enter Bermuda, only one takes the Booyah and cash prize.",
      mode: "BR",
      teamSize: 1,
      entryFeeNpr: "50.00",
      maxTeams: 48,
      startsAt: new Date(now.getTime() + 18 * 60 * 60 * 1000),
      registrationDeadline: tomorrow,
      status: "open",
      killPointValue: 1,
      placementPoints: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      createdBy: "admin-seed",
    })
    .returning();

  if (t1) {
    console.log("Inserting tournament maps...");
    await db.insert(schema.tournamentMapsTable).values([
      {
        tournamentId: t1.id,
        position: 1,
        name: "Bermuda",
        status: "upcoming",
      },
      {
        tournamentId: t1.id,
        position: 2,
        name: "Purgatory",
        status: "upcoming",
      },
      {
        tournamentId: t1.id,
        position: 3,
        name: "Alpine",
        status: "upcoming",
      },
    ]);
  }

  console.log("Seed completed successfully!");
  await client.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
