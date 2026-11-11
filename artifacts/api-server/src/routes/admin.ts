import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import {
  CreateTournamentBody,
  CreateTournamentMapBody,
  CreateTournamentMapParams,
  CreateTournamentMapResponse,
  CreateTournamentResponse,
  GetAdminOverviewResponse,
  ListAdminRegistrationsQueryParams,
  ListAdminRegistrationsResponse,
  ListAdminTournamentsResponse,
  ListTournamentCheckInsParams,
  ListTournamentCheckInsResponse,
  ReviewRegistrationBody,
  ReviewRegistrationParams,
  ReviewRegistrationResponse,
  SaveMapResultsBody,
  SaveMapResultsParams,
  SaveMapResultsResponse,
  UpdateTournamentBody,
  UpdateTournamentMapBody,
  UpdateTournamentMapParams,
  UpdateTournamentMapResponse,
  UpdateTournamentParams,
  UpdateTournamentResponse,
  VerifyPlayerCheckInBody,
  VerifyPlayerCheckInParams,
  VerifyPlayerCheckInResponse,
} from "@workspace/api-zod";
import {
  db,
  mapResultsTable,
  registrationsTable,
  tournamentCheckInsTable,
  tournamentMapsTable,
  tournamentsTable,
  uploadAssetsTable,
} from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import {
  getLeaderboard,
  registrationMembers,
  toAdminRegistration,
  toAdminTournament,
} from "../lib/tournament-service";
import { authenticatedUserId, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxQrSize = 10 * 1024 * 1024;

class AdminRouteError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function respondWithError(res: Response, error: unknown): void {
  if (error instanceof AdminRouteError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  if (code === "23505") {
    res.status(409).json({ error: "This value is already in use" });
    return;
  }
  throw error;
}

async function validateQrUpload(
  objectPath: string | null | undefined,
  ownerUserId: string,
): Promise<void> {
  if (!objectPath) return;
  const [asset] = await db
    .select()
    .from(uploadAssetsTable)
    .where(
      and(
        eq(uploadAssetsTable.objectPath, objectPath),
        eq(uploadAssetsTable.ownerUserId, ownerUserId),
        eq(uploadAssetsTable.purpose, "payment_qr"),
      ),
    );
  if (!asset || asset.claimedAt) {
    throw new AdminRouteError(400, "Upload a new eSewa QR image first");
  }

  try {
    const file = await objectStorage.getObjectEntityFile(objectPath);
    const [metadata] = await file.getMetadata();
    const size = Number(metadata.size ?? 0);
    const contentType = String(metadata.contentType ?? "");
    if (size <= 0 || size > maxQrSize || !imageTypes.has(contentType)) {
      throw new AdminRouteError(
        400,
        "The QR must be a PNG, JPG, or WEBP image under 10 MB",
      );
    }
    await objectStorage.trySetObjectEntityAclPolicy(objectPath, {
      owner: ownerUserId,
      visibility: "private",
    });
  } catch (error) {
    if (error instanceof AdminRouteError) throw error;
    if (error instanceof ObjectNotFoundError) {
      throw new AdminRouteError(400, "The QR upload is not complete");
    }
    throw error;
  }
}

async function claimQrUpload(objectPath: string | null | undefined) {
  if (!objectPath) return;
  await db
    .update(uploadAssetsTable)
    .set({ claimedAt: new Date() })
    .where(eq(uploadAssetsTable.objectPath, objectPath));
}

router.get(
  "/admin/overview",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const [
      [totalTournaments],
      [openTournaments],
      [pendingPayments],
      [approvedTeams],
      recentRows,
    ] = await Promise.all([
      db.select({ total: count() }).from(tournamentsTable),
      db
        .select({ total: count() })
        .from(tournamentsTable)
        .where(eq(tournamentsTable.status, "open")),
      db
        .select({ total: count() })
        .from(registrationsTable)
        .where(eq(registrationsTable.status, "pending_review")),
      db
        .select({ total: count() })
        .from(registrationsTable)
        .where(eq(registrationsTable.status, "approved")),
      db
        .select()
        .from(registrationsTable)
        .orderBy(desc(registrationsTable.createdAt))
        .limit(8),
    ]);

    const recentRegistrations = await Promise.all(
      recentRows.map(toAdminRegistration),
    );
    res.json(
      GetAdminOverviewResponse.parse({
        totalTournaments: totalTournaments.total,
        openTournaments: openTournaments.total,
        pendingPayments: pendingPayments.total,
        approvedTeams: approvedTeams.total,
        recentRegistrations,
      }),
    );
  },
);

router.get(
  "/admin/tournaments",
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    const rows = await db
      .select()
      .from(tournamentsTable)
      .orderBy(desc(tournamentsTable.startsAt));
    const items = await Promise.all(rows.map(toAdminTournament));
    res.json(ListAdminTournamentsResponse.parse(items));
  },
);

router.post(
  "/admin/tournaments",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const body = CreateTournamentBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    const data = body.data;
    if (data.paymentQrPath) {
      await validateQrUpload(data.paymentQrPath, userId);
    }

    try {
      const [created] = await db.transaction(async (tx) => {
        const [tournament] = await tx
          .insert(tournamentsTable)
          .values({
            title: data.title.trim(),
            description: data.description.trim(),
            mode: data.mode,
            teamSize: data.teamSize,
            entryFeeNpr: data.entryFeeNpr,
            maxTeams: data.maxTeams,
            startsAt: new Date(data.startsAt),
            registrationDeadline: data.registrationDeadline
              ? new Date(data.registrationDeadline)
              : null,
            status: data.status ?? "open",
            killPointValue: data.killPointValue,
            placementPoints: data.placementPoints,
            paymentQrPath: data.paymentQrPath ?? null,
            createdBy: userId,
          })
          .returning();
        if (!tournament) throw new Error("Tournament was not created");

        if (data.mapNames.length > 0) {
          await tx.insert(tournamentMapsTable).values(
            data.mapNames.map((name, index) => ({
              tournamentId: tournament.id,
              position: index + 1,
              name: name.trim(),
            })),
          );
        }
        return [tournament];
      });
      await claimQrUpload(data.paymentQrPath);
      res.status(201).json(
        CreateTournamentResponse.parse(await toAdminTournament(created)),
      );
    } catch (error) {
      respondWithError(res, error);
    }
  },
);

router.patch(
  "/admin/tournaments/:tournamentId",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = UpdateTournamentParams.safeParse(req.params);
    const body = UpdateTournamentBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    const [existing] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, params.data.tournamentId));
    if (!existing) {
      res.status(404).json({ error: "Tournament not found" });
      return;
    }

    const data = body.data;
    if (
      data.paymentQrPath &&
      data.paymentQrPath !== existing.paymentQrPath
    ) {
      await validateQrUpload(data.paymentQrPath, userId);
    }

    const values: Partial<typeof tournamentsTable.$inferInsert> = {};
    if (data.title !== undefined) values.title = data.title.trim();
    if (data.description !== undefined) values.description = data.description.trim();
    if (data.mode !== undefined) values.mode = data.mode;
    if (data.teamSize !== undefined) values.teamSize = data.teamSize;
    if (data.entryFeeNpr !== undefined) values.entryFeeNpr = data.entryFeeNpr;
    if (data.maxTeams !== undefined) values.maxTeams = data.maxTeams;
    if (data.startsAt !== undefined) values.startsAt = new Date(data.startsAt);
    if (data.registrationDeadline !== undefined) {
      values.registrationDeadline = data.registrationDeadline
        ? new Date(data.registrationDeadline)
        : null;
    }
    if (data.status !== undefined) values.status = data.status;
    if (data.killPointValue !== undefined) {
      values.killPointValue = data.killPointValue;
    }
    if (data.placementPoints !== undefined) {
      values.placementPoints = data.placementPoints;
    }
    if (data.paymentQrPath !== undefined) {
      values.paymentQrPath = data.paymentQrPath;
    }

    try {
      await db.transaction(async (tx) => {
        if (Object.keys(values).length > 0) {
          await tx
            .update(tournamentsTable)
            .set(values)
            .where(eq(tournamentsTable.id, existing.id));
        }

        if (data.mapNames !== undefined) {
          const currentMaps = await tx
            .select()
            .from(tournamentMapsTable)
            .where(eq(tournamentMapsTable.tournamentId, existing.id))
            .orderBy(asc(tournamentMapsTable.position));
          if (data.mapNames.length < currentMaps.length) {
            const removed = currentMaps.slice(data.mapNames.length);
            const removedIds = removed.map((map) => map.id);
            if (removedIds.length > 0) {
              const existingResults = await tx
                .select({ id: mapResultsTable.id })
                .from(mapResultsTable)
                .where(inArray(mapResultsTable.mapId, removedIds));
              if (existingResults.length > 0) {
                throw new AdminRouteError(
                  400,
                  "Maps with saved results cannot be removed",
                );
              }
              await tx
                .delete(tournamentMapsTable)
                .where(inArray(tournamentMapsTable.id, removedIds));
            }
          }

          for (let index = 0; index < data.mapNames.length; index += 1) {
            const name = data.mapNames[index]!.trim();
            const current = currentMaps[index];
            if (current) {
              await tx
                .update(tournamentMapsTable)
                .set({ name, position: index + 1 })
                .where(eq(tournamentMapsTable.id, current.id));
            } else {
              await tx.insert(tournamentMapsTable).values({
                tournamentId: existing.id,
                position: index + 1,
                name,
              });
            }
          }
        }
      });
      if (
        data.paymentQrPath &&
        data.paymentQrPath !== existing.paymentQrPath
      ) {
        await claimQrUpload(data.paymentQrPath);
      }
    } catch (error) {
      respondWithError(res, error);
      return;
    }

    const [updated] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, existing.id));
    res.json(UpdateTournamentResponse.parse(await toAdminTournament(updated!)));
  },
);

router.post(
  "/admin/tournaments/:tournamentId/maps",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = CreateTournamentMapParams.safeParse(req.params);
    const body = CreateTournamentMapBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const [tournament] = await db
      .select({ id: tournamentsTable.id })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, params.data.tournamentId));
    if (!tournament) {
      res.status(404).json({ error: "Tournament not found" });
      return;
    }
    const currentMaps = await db
      .select({ position: tournamentMapsTable.position })
      .from(tournamentMapsTable)
      .where(eq(tournamentMapsTable.tournamentId, tournament.id));
    const [created] = await db
      .insert(tournamentMapsTable)
      .values({
        tournamentId: tournament.id,
        position: Math.max(0, ...currentMaps.map((map) => map.position)) + 1,
        name: body.data.name.trim(),
        startsAt: body.data.startsAt ? new Date(body.data.startsAt) : null,
        roomCode: body.data.roomCode ?? null,
        roomPassword: body.data.roomPassword ?? null,
      })
      .returning();
    res.status(201).json(CreateTournamentMapResponse.parse({
      id: created!.id,
      position: created!.position,
      name: created!.name,
      startsAt: created!.startsAt,
      status: created!.status,
      roomCode: created!.roomCode,
      roomPassword: created!.roomPassword,
    }));
  },
);

router.patch(
  "/admin/tournaments/:tournamentId/maps/:mapId",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = UpdateTournamentMapParams.safeParse(req.params);
    const body = UpdateTournamentMapBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const [map] = await db
      .select()
      .from(tournamentMapsTable)
      .where(
        and(
          eq(tournamentMapsTable.id, params.data.mapId),
          eq(tournamentMapsTable.tournamentId, params.data.tournamentId),
        ),
      );
    if (!map) {
      res.status(404).json({ error: "Map not found" });
      return;
    }

    const values: Partial<typeof tournamentMapsTable.$inferInsert> = {};
    if (body.data.name !== undefined) values.name = body.data.name.trim();
    if (body.data.startsAt !== undefined) {
      values.startsAt = body.data.startsAt ? new Date(body.data.startsAt) : null;
    }
    if (body.data.status !== undefined) values.status = body.data.status;
    if (body.data.roomCode !== undefined) values.roomCode = body.data.roomCode;
    if (body.data.roomPassword !== undefined) {
      values.roomPassword = body.data.roomPassword;
    }
    if (Object.keys(values).length === 0) {
      res.status(400).json({ error: "Provide at least one map field to update" });
      return;
    }

    const [updated] = await db
      .update(tournamentMapsTable)
      .set(values)
      .where(eq(tournamentMapsTable.id, map.id))
      .returning();
    res.json(
      UpdateTournamentMapResponse.parse({
        id: updated!.id,
        position: updated!.position,
        name: updated!.name,
        startsAt: updated!.startsAt,
        status: updated!.status,
        roomCode: updated!.roomCode,
        roomPassword: updated!.roomPassword,
      }),
    );
  },
);

router.put(
  "/admin/tournaments/:tournamentId/maps/:mapId/results",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = SaveMapResultsParams.safeParse(req.params);
    const body = SaveMapResultsBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const { tournamentId, mapId } = params.data;
    const results = body.data.results;
    if (new Set(results.map((result) => result.registrationId)).size !== results.length) {
      res.status(400).json({ error: "A team can only have one result per map" });
      return;
    }
    if (new Set(results.map((result) => result.placement)).size !== results.length) {
      res.status(400).json({ error: "Each team must have a unique placement" });
      return;
    }

    try {
      await db.transaction(async (tx) => {
        const [map] = await tx
          .select()
          .from(tournamentMapsTable)
          .where(
            and(
              eq(tournamentMapsTable.id, mapId),
              eq(tournamentMapsTable.tournamentId, tournamentId),
            ),
          );
        if (!map) throw new AdminRouteError(404, "Map not found");

        if (results.length > 0) {
          const eligible = await tx
            .select({ id: registrationsTable.id })
            .from(registrationsTable)
            .where(
              and(
                eq(registrationsTable.tournamentId, tournamentId),
                eq(registrationsTable.status, "approved"),
                inArray(
                  registrationsTable.id,
                  results.map((result) => result.registrationId),
                ),
              ),
            );
          if (eligible.length !== results.length) {
            throw new AdminRouteError(
              400,
              "Results can only be entered for approved teams in this event",
            );
          }
        }

        await tx.delete(mapResultsTable).where(eq(mapResultsTable.mapId, mapId));
        if (results.length > 0) {
          await tx.insert(mapResultsTable).values(
            results.map((result) => ({
              mapId,
              registrationId: result.registrationId,
              placement: result.placement,
              kills: result.kills,
            })),
          );
        }
        await tx
          .update(tournamentMapsTable)
          .set({ status: "completed" })
          .where(eq(tournamentMapsTable.id, mapId));

        const allMaps = await tx
          .select({ status: tournamentMapsTable.status })
          .from(tournamentMapsTable)
          .where(eq(tournamentMapsTable.tournamentId, tournamentId));
        if (allMaps.length > 0 && allMaps.every((item) => item.status === "completed")) {
          await tx
            .update(tournamentsTable)
            .set({ status: "completed" })
            .where(eq(tournamentsTable.id, tournamentId));
        } else {
          await tx
            .update(tournamentsTable)
            .set({ status: "live" })
            .where(eq(tournamentsTable.id, tournamentId));
        }
      });
    } catch (error) {
      respondWithError(res, error);
      return;
    }

    const leaderboard = await getLeaderboard(tournamentId);
    res.json(SaveMapResultsResponse.parse(leaderboard ?? []));
  },
);

router.get(
  "/admin/registrations",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const query = ListAdminRegistrationsQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }
    const filters = [];
    if (query.data.status) {
      filters.push(eq(registrationsTable.status, query.data.status));
    }
    if (query.data.tournamentId) {
      filters.push(eq(registrationsTable.tournamentId, query.data.tournamentId));
    }
    const rows = await db
      .select()
      .from(registrationsTable)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(registrationsTable.createdAt));
    const response = await Promise.all(rows.map(toAdminRegistration));
    res.json(ListAdminRegistrationsResponse.parse(response));
  },
);

router.patch(
  "/admin/registrations/:registrationId/review",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = ReviewRegistrationParams.safeParse(req.params);
    const body = ReviewRegistrationBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, params.data.registrationId));
    if (!registration) {
      res.status(404).json({ error: "Registration not found" });
      return;
    }
    if (body.data.status === "approved" && !registration.paymentProofPath) {
      res.status(400).json({ error: "Payment proof is required before approval" });
      return;
    }
    const [updated] = await db
      .update(registrationsTable)
      .set({
        status: body.data.status,
        reviewerNote: body.data.note?.trim() || null,
        reviewedBy: authenticatedUserId(req),
      })
      .where(eq(registrationsTable.id, registration.id))
      .returning();
    res.json(
      ReviewRegistrationResponse.parse(await toAdminRegistration(updated!)),
    );
  },
);

router.get(
  "/admin/tournaments/:tournamentId/check-ins",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = ListTournamentCheckInsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const rows = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.tournamentId, params.data.tournamentId))
      .orderBy(asc(registrationsTable.teamName));
    const response = await Promise.all(
      rows.map(async (registration) => {
        const members = await registrationMembers(registration);
        return {
          registrationId: registration.id,
          teamName: registration.teamName,
          status: registration.status,
          members,
          checkedInCount: members.filter((member) => member.checkedIn).length,
        };
      }),
    );
    res.json(ListTournamentCheckInsResponse.parse(response));
  },
);

router.post(
  "/admin/tournaments/:tournamentId/check-ins",
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    const params = VerifyPlayerCheckInParams.safeParse(req.params);
    const body = VerifyPlayerCheckInBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const uid = body.data.uid.trim();
    const approvedTeams = await db
      .select()
      .from(registrationsTable)
      .where(
        and(
          eq(registrationsTable.tournamentId, params.data.tournamentId),
          eq(registrationsTable.status, "approved"),
        ),
      );
    const match = approvedTeams.find((registration) =>
      registration.members.some((member) => member.uid === uid),
    );
    if (!match) {
      res.status(404).json({ error: "UID is not part of an approved registration" });
      return;
    }

    const member = match.members.find((item) => item.uid === uid)!;
    const [existing] = await db
      .select()
      .from(tournamentCheckInsTable)
      .where(
        and(
          eq(tournamentCheckInsTable.tournamentId, params.data.tournamentId),
          eq(tournamentCheckInsTable.uid, uid),
        ),
      );
    if (existing) {
      res.json(
        VerifyPlayerCheckInResponse.parse({
          result: "already_checked_in",
          gameName: member.gameName,
          uid,
          teamName: match.teamName,
          registrationId: match.id,
          checkedInAt: existing.checkedInAt,
        }),
      );
      return;
    }

    const [created] = await db
      .insert(tournamentCheckInsTable)
      .values({
        tournamentId: params.data.tournamentId,
        registrationId: match.id,
        uid,
        checkedInBy: authenticatedUserId(req) ?? "admin",
      })
      .returning();
    res.json(
      VerifyPlayerCheckInResponse.parse({
        result: "checked_in",
        gameName: member.gameName,
        uid,
        teamName: match.teamName,
        registrationId: match.id,
        checkedInAt: created!.checkedInAt,
      }),
    );
  },
);

export default router;
