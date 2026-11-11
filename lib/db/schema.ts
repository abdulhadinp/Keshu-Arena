import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type TournamentMember = {
  gameName: string;
  uid: string;
};

export type SavedTeamMember = {
  gameName: string;
  uid: string;
};

export type TournamentUploadPurpose = "payment_proof" | "payment_qr";

export const tournamentsTable = pgTable(
  "tournaments",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    mode: text("mode").notNull(), // 'BR' | 'CS'
    teamSize: integer("team_size").notNull(), // 1, 2, 4
    entryFeeNpr: numeric("entry_fee_npr", {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default("0"),
    maxTeams: integer("max_teams").notNull(), // max slots
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    registrationDeadline: timestamp("registration_deadline", {
      withTimezone: true,
    }),
    status: text("status").notNull().default("open"), // 'draft' | 'open' | 'full' | 'live' | 'completed' | 'cancelled'
    killPointValue: integer("kill_point_value").notNull().default(1),
    placementPoints: jsonb("placement_points")
      .$type<number[]>()
      .notNull()
      .default([12, 9, 8, 7, 6, 5, 4, 3, 2, 1]),
    paymentQrPath: text("payment_qr_path"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("tournaments_status_starts_idx").on(table.status, table.startsAt),
  ],
);

export const tournamentMapsTable = pgTable(
  "tournament_maps",
  {
    id: serial("id").primaryKey(),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournamentsTable.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    status: text("status").notNull().default("upcoming"), // 'upcoming' | 'live' | 'completed'
    roomCode: text("room_code"), // Room ID
    roomPassword: text("room_password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tournament_maps_position_unique").on(
      table.tournamentId,
      table.position,
    ),
  ],
);

export const registrationsTable = pgTable(
  "tournament_registrations",
  {
    id: serial("id").primaryKey(),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournamentsTable.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    teamName: text("team_name").notNull(),
    members: jsonb("members").$type<TournamentMember[]>().notNull(),
    slotNumber: integer("slot_number"),
    status: text("status").notNull().default("awaiting_payment"), // 'awaiting_payment' | 'pending_review' | 'approved' | 'rejected'
    paymentProofPath: text("payment_proof_path"),
    paymentProofSubmittedAt: timestamp("payment_proof_submitted_at", {
      withTimezone: true,
    }),
    reviewerNote: text("reviewer_note"),
    reviewedBy: text("reviewed_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("registrations_tournament_user_unique").on(
      table.tournamentId,
      table.userId,
    ),
    index("registrations_tournament_status_idx").on(
      table.tournamentId,
      table.status,
    ),
    index("registrations_proof_retention_idx").on(
      table.paymentProofSubmittedAt,
    ),
  ],
);

export const mapResultsTable = pgTable(
  "map_results",
  {
    id: serial("id").primaryKey(),
    mapId: integer("map_id")
      .notNull()
      .references(() => tournamentMapsTable.id, { onDelete: "cascade" }),
    registrationId: integer("registration_id")
      .notNull()
      .references(() => registrationsTable.id, { onDelete: "cascade" }),
    placement: integer("placement").notNull(),
    kills: integer("kills").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("map_results_map_registration_unique").on(
      table.mapId,
      table.registrationId,
    ),
  ],
);

export const tournamentCheckInsTable = pgTable(
  "tournament_check_ins",
  {
    id: serial("id").primaryKey(),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournamentsTable.id, { onDelete: "cascade" }),
    registrationId: integer("registration_id")
      .notNull()
      .references(() => registrationsTable.id, { onDelete: "cascade" }),
    uid: text("uid").notNull(),
    checkedInBy: text("checked_in_by").notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tournament_checkins_uid_unique").on(
      table.tournamentId,
      table.uid,
    ),
    index("tournament_checkins_registration_idx").on(table.registrationId),
  ],
);

export const playerProfilesTable = pgTable("player_profiles", {
  userId: text("user_id").primaryKey(),
  gameName: text("game_name").notNull(),
  uid: text("uid").notNull(),
  phone: text("phone"),
  whatsapp: text("whatsapp"),
  stats: jsonb("stats").$type<{
    kd?: number;
    headshots?: number;
    tier?: string;
    matches?: number;
    wins?: number;
  }>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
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
  (table) => [
    index("player_teams_owner_updated_idx").on(table.userId, table.updatedAt),
  ],
);

export const uploadAssetsTable = pgTable(
  "upload_assets",
  {
    objectPath: text("object_path").primaryKey(),
    ownerUserId: text("owner_user_id").notNull(),
    purpose: text("purpose").$type<TournamentUploadPurpose>().notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
  },
  (table) => [
    index("upload_assets_owner_created_idx").on(
      table.ownerUserId,
      table.createdAt,
    ),
  ],
);

export type Tournament = typeof tournamentsTable.$inferSelect;
export type TournamentInsert = typeof tournamentsTable.$inferInsert;
export type TournamentMap = typeof tournamentMapsTable.$inferSelect;
export type TournamentMapInsert = typeof tournamentMapsTable.$inferInsert;
export type Registration = typeof registrationsTable.$inferSelect;
export type RegistrationInsert = typeof registrationsTable.$inferInsert;
export type MapResult = typeof mapResultsTable.$inferSelect;
export type MapResultInsert = typeof mapResultsTable.$inferInsert;
export type TournamentCheckIn = typeof tournamentCheckInsTable.$inferSelect;
export type PlayerProfile = typeof playerProfilesTable.$inferSelect;
export type PlayerTeam = typeof playerTeamsTable.$inferSelect;
export type UploadAsset = typeof uploadAssetsTable.$inferSelect;
