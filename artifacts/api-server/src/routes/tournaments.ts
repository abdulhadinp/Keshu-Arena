import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import {
  CreateRegistrationBody,
  CreateRegistrationParams,
  CreateRegistrationResponse,
  GetPaymentProofParams,
  GetTournamentLeaderboardParams,
  GetTournamentLeaderboardResponse,
  GetTournamentParams,
  GetTournamentPaymentQrParams,
  GetTournamentResponse,
  ListMyRegistrationsResponse,
  ListTournamentsQueryParams,
  ListTournamentsResponse,
  SubmitPaymentProofBody,
  SubmitPaymentProofParams,
  SubmitPaymentProofResponse,
} from "@workspace/api-zod";
import {
  db,
  registrationsTable,
  tournamentsTable,
  uploadAssetsTable,
} from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
import { Readable } from "stream";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import {
  getLeaderboard,
  toMyRegistration,
  toRegistration,
  toTournamentDetail,
  toTournamentSummary,
} from "../lib/tournament-service";
import {
  authenticatedUserId,
  getClerkUserEmail,
  isTournamentAdmin,
  requireAuth,
} from "../middlewares/auth";

const router: IRouter = Router();
const objectStorage = new ObjectStorageService();
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxProofSize = 10 * 1024 * 1024;

class RouteError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function sendRouteError(res: Response, error: unknown): void {
  if (error instanceof RouteError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  if (code === "23505") {
    res.status(409).json({ error: "A registration already exists" });
    return;
  }
  throw error;
}

async function streamImage(
  req: Request,
  res: Response,
  objectPath: string,
): Promise<void> {
  try {
    const file = await objectStorage.getObjectEntityFile(objectPath);
    const response = await objectStorage.downloadObject(file, 0);
    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.setHeader("Cache-Control", "no-store");
    if (response.body) {
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Image not found" });
      return;
    }
    req.log.error({ err: error }, "Error serving tournament image");
    res.status(500).json({ error: "Failed to serve image" });
  }
}

router.get(
  "/tournaments",
  async (req: Request, res: Response): Promise<void> => {
    const query = ListTournamentsQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }

    const filters = [ne(tournamentsTable.status, "draft")];
    if (query.data.mode) {
      filters.push(eq(tournamentsTable.mode, query.data.mode));
    }

    const rows = await db
      .select()
      .from(tournamentsTable)
      .where(and(...filters))
      .orderBy(asc(tournamentsTable.startsAt));
    const summaries = await Promise.all(rows.map(toTournamentSummary));
    const visible = query.data.status
      ? summaries.filter((tournament) => tournament.status === query.data.status)
      : summaries;
    res.json(ListTournamentsResponse.parse(visible));
  },
);

router.get(
  "/tournaments/:tournamentId",
  async (req: Request, res: Response): Promise<void> => {
    const params = GetTournamentParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [tournament] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, params.data.tournamentId));
    if (!tournament || tournament.status === "draft") {
      res.status(404).json({ error: "Tournament not found" });
      return;
    }

    res.json(GetTournamentResponse.parse(await toTournamentDetail(tournament)));
  },
);

router.get(
  "/tournaments/:tournamentId/leaderboard",
  async (req: Request, res: Response): Promise<void> => {
    const params = GetTournamentLeaderboardParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const leaderboard = await getLeaderboard(params.data.tournamentId);
    if (!leaderboard) {
      res.status(404).json({ error: "Tournament not found" });
      return;
    }
    res.json(GetTournamentLeaderboardResponse.parse(leaderboard));
  },
);

router.get(
  "/tournaments/:tournamentId/payment-qr",
  async (req: Request, res: Response): Promise<void> => {
    const params = GetTournamentPaymentQrParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [tournament] = await db
      .select({ paymentQrPath: tournamentsTable.paymentQrPath })
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, params.data.tournamentId));
    if (!tournament?.paymentQrPath) {
      res.status(404).send();
      return;
    }
    await streamImage(req, res, tournament.paymentQrPath);
  },
);

router.post(
  "/tournaments/:tournamentId/registrations",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const params = CreateRegistrationParams.safeParse(req.params);
    const body = CreateRegistrationBody.safeParse(req.body);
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

    const members = body.data.members.map((member) => ({
      gameName: member.gameName.trim(),
      uid: member.uid.trim(),
    }));
    if (new Set(members.map((member) => member.uid)).size !== members.length) {
      res.status(400).json({ error: "Each team member must have a unique UID" });
      return;
    }

    const email = await getClerkUserEmail(userId);
    let registration;
    try {
      registration = await db.transaction(async (tx) => {
        const [tournament] = await tx
          .select()
          .from(tournamentsTable)
          .where(eq(tournamentsTable.id, params.data.tournamentId))
          .for("update");
        if (!tournament || tournament.status === "draft") {
          throw new RouteError(404, "Tournament not found");
        }
        if (tournament.status !== "open") {
          throw new RouteError(400, "Registration is closed for this tournament");
        }
        if (members.length !== tournament.teamSize) {
          throw new RouteError(
            400,
            `This event requires exactly ${tournament.teamSize} player(s)`,
          );
        }
        if (
          tournament.registrationDeadline &&
          tournament.registrationDeadline.getTime() < Date.now()
        ) {
          throw new RouteError(400, "The registration deadline has passed");
        }

        const [existing] = await tx
          .select({ id: registrationsTable.id })
          .from(registrationsTable)
          .where(
            and(
              eq(registrationsTable.tournamentId, tournament.id),
              eq(registrationsTable.userId, userId),
              ne(registrationsTable.status, "rejected"),
            ),
          );
        if (existing) {
          throw new RouteError(409, "You already have a registration for this event");
        }

        const currentRegistrations = await tx
          .select({
            id: registrationsTable.id,
            status: registrationsTable.status,
            members: registrationsTable.members,
          })
          .from(registrationsTable)
          .where(eq(registrationsTable.tournamentId, tournament.id));
        const active = currentRegistrations.filter(
          (item) => item.status !== "rejected",
        );
        if (active.length >= tournament.maxTeams) {
          throw new RouteError(400, "This tournament is full");
        }

        const existingUids = new Set(
          active.flatMap((item) => item.members.map((member) => member.uid)),
        );
        if (members.some((member) => existingUids.has(member.uid))) {
          throw new RouteError(
            409,
            "One or more player UIDs already belong to a team in this tournament",
          );
        }

        const [created] = await tx
          .insert(registrationsTable)
          .values({
            tournamentId: tournament.id,
            userId,
            ownerEmail: email,
            teamName: body.data.teamName.trim(),
            members,
            status: "awaiting_payment",
          })
          .returning();
        if (!created) throw new Error("Registration was not created");
        return created;
      });
    } catch (error) {
      sendRouteError(res, error);
      return;
    }

    res
      .status(201)
      .json(CreateRegistrationResponse.parse(await toRegistration(registration)));
  },
);

router.get(
  "/me/registrations",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    const registrations = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.userId, userId))
      .orderBy(desc(registrationsTable.createdAt));
    const response = await Promise.all(registrations.map(toMyRegistration));
    res.json(ListMyRegistrationsResponse.parse(response));
  },
);

router.put(
  "/registrations/:registrationId/payment-proof",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const params = SubmitPaymentProofParams.safeParse(req.params);
    const body = SubmitPaymentProofBody.safeParse(req.body);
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
    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, params.data.registrationId));
    if (!registration) {
      res.status(404).json({ error: "Registration not found" });
      return;
    }
    if (registration.userId !== userId) {
      res.status(403).json({ error: "This registration belongs to another user" });
      return;
    }
    if (registration.status === "approved") {
      res.status(400).json({ error: "An approved registration cannot be changed" });
      return;
    }

    const [asset] = await db
      .select()
      .from(uploadAssetsTable)
      .where(
        and(
          eq(uploadAssetsTable.objectPath, body.data.objectPath),
          eq(uploadAssetsTable.ownerUserId, userId),
          eq(uploadAssetsTable.purpose, "payment_proof"),
        ),
      );
    if (!asset || asset.claimedAt) {
      res.status(400).json({ error: "Upload a new payment-proof image first" });
      return;
    }

    try {
      const file = await objectStorage.getObjectEntityFile(asset.objectPath);
      const [metadata] = await file.getMetadata();
      const actualSize = Number(metadata.size ?? 0);
      const actualType = String(metadata.contentType ?? "");
      if (
        actualSize <= 0 ||
        actualSize > maxProofSize ||
        !allowedImageTypes.has(actualType)
      ) {
        res.status(400).json({
          error: "The uploaded file must be a PNG, JPG, or WEBP image under 10 MB",
        });
        return;
      }
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(400).json({ error: "The payment-proof upload is not complete" });
        return;
      }
      throw error;
    }

    await objectStorage.trySetObjectEntityAclPolicy(asset.objectPath, {
      owner: userId,
      visibility: "private",
    });
    const [updated] = await db
      .update(registrationsTable)
      .set({
        paymentProofPath: asset.objectPath,
        paymentProofSubmittedAt: new Date(),
        status: "pending_review",
        reviewerNote: null,
        reviewedBy: null,
      })
      .where(eq(registrationsTable.id, registration.id))
      .returning();
    await db
      .update(uploadAssetsTable)
      .set({ claimedAt: new Date() })
      .where(eq(uploadAssetsTable.objectPath, asset.objectPath));

    if (registration.paymentProofPath) {
      try {
        const oldFile = await objectStorage.getObjectEntityFile(
          registration.paymentProofPath,
        );
        await oldFile.delete();
      } catch (error) {
        req.log.warn({ err: error }, "Unable to remove replaced payment proof");
      }
    }

    res.json(
      SubmitPaymentProofResponse.parse(
        await toRegistration(updated!),
      ),
    );
  },
);

router.get(
  "/registrations/:registrationId/payment-proof",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const params = GetPaymentProofParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }

    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(eq(registrationsTable.id, params.data.registrationId));
    if (!registration?.paymentProofPath) {
      res.status(404).json({ error: "Payment proof not found" });
      return;
    }
    if (
      registration.userId !== userId &&
      !(await isTournamentAdmin(userId))
    ) {
      res.status(403).json({ error: "Not allowed to view this payment proof" });
      return;
    }
    await streamImage(req, res, registration.paymentProofPath);
  },
);

export default router;
