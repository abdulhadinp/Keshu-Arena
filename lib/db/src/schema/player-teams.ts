import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export type SavedTeamMember = {
  gameName: string;
  uid: string;
};

export const playerProfilesTable = pgTable("player_profiles", {
  userId: text("user_id").primaryKey(),
  gameName: text("game_name").notNull(),
  uid: text("uid").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const playerTeamsTable = pgTable(
  "player_teams",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    members: jsonb("members").$type<SavedTeamMember[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("player_teams_owner_updated_idx").on(table.userId, table.updatedAt)],
);

export type PlayerProfile = typeof playerProfilesTable.$inferSelect;
export type PlayerTeam = typeof playerTeamsTable.$inferSelect;
