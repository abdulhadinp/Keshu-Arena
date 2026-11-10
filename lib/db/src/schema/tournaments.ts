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

export type TournamentUploadPurpose = "payment_proof" | "payment_qr";

export const tournamentsTable = pgTable(
  "tournaments",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    mode: text("mode").notNull(),
    teamSize: integer("team_size").notNull(),
    entryFeeNpr: numeric("entry_fee_npr", {
      precision: 10,
      scale: 2,
      mode: "number",
    })
      .notNull()
      .default(0),
    maxTeams: integer("max_teams").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    registrationDeadline: timestamp("registration_deadline", {
      withTimezone: true,
    }),
    status: text("status").notNull().default("open"),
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
  (table) => [index("tournaments_status_starts_idx").on(table.status, table.startsAt)],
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
    status: text("status").notNull().default("upcoming"),
    roomCode: text("room_code"),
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
  "registrations",
  {
    id: serial("id").primaryKey(),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournamentsTable.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    teamName: text("team_name").notNull(),
    members: jsonb("members")
      .$type<TournamentMember[]>()
      .notNull(),
    status: text("status").notNull().default("awaiting_payment"),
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
export type TournamentMap = typeof tournamentMapsTable.$inferSelect;
export type Registration = typeof registrationsTable.$inferSelect;
export type MapResult = typeof mapResultsTable.$inferSelect;
