import { and, asc, eq } from "drizzle-orm";
import {
  CreateMyTeamBody,
  CreateMyTeamResponse,
  GetMyPlayerProfileResponse,
  ListMyTeamsResponse,
  SaveMyPlayerProfileBody,
  SaveMyPlayerProfileResponse,
  UpdateMyTeamBody,
  UpdateMyTeamParams,
  UpdateMyTeamResponse,
} from "@workspace/api-zod";
import {
  db,
  playerProfilesTable,
  playerTeamsTable,
} from "@workspace/db";
import { Router, type IRouter, type Request, type Response } from "express";
import { authenticatedUserId, requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function validTeamMembers(
  members: Array<{ gameName: string; uid: string }>,
): boolean {
  return (
    (members.length === 2 || members.length === 4) &&
    new Set(members.map((member) => member.uid.trim())).size === members.length
  );
}

router.get(
  "/me/profile",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }

    const [profile] = await db
      .select()
      .from(playerProfilesTable)
      .where(eq(playerProfilesTable.userId, userId));

    res.json(
      GetMyPlayerProfileResponse.parse({
        profile: profile
          ? {
              gameName: profile.gameName,
              uid: profile.uid,
              updatedAt: profile.updatedAt,
            }
          : null,
      }),
    );
  },
);

router.put(
  "/me/profile",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    const body = SaveMyPlayerProfileBody.safeParse(req.body);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }

    const [profile] = await db
      .insert(playerProfilesTable)
      .values({
        userId,
        gameName: body.data.gameName.trim(),
        uid: body.data.uid.trim(),
      })
      .onConflictDoUpdate({
        target: playerProfilesTable.userId,
        set: {
          gameName: body.data.gameName.trim(),
          uid: body.data.uid.trim(),
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json(SaveMyPlayerProfileResponse.parse(profile));
  },
);

router.get(
  "/me/teams",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }

    const teams = await db
      .select()
      .from(playerTeamsTable)
      .where(eq(playerTeamsTable.userId, userId))
      .orderBy(asc(playerTeamsTable.createdAt));

    res.json(
      ListMyTeamsResponse.parse(
        teams.map((team) => ({
          id: team.id,
          name: team.name,
          members: team.members,
          updatedAt: team.updatedAt,
        })),
      ),
    );
  },
);

router.post(
  "/me/teams",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    const body = CreateMyTeamBody.safeParse(req.body);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    if (!validTeamMembers(body.data.members)) {
      res.status(400).json({ error: "Teams must have 2 or 4 unique player UIDs" });
      return;
    }

    const [team] = await db
      .insert(playerTeamsTable)
      .values({
        userId,
        name: body.data.name.trim(),
        members: body.data.members.map((member) => ({
          gameName: member.gameName.trim(),
          uid: member.uid.trim(),
        })),
      })
      .returning();

    res.status(201).json(
      CreateMyTeamResponse.parse({
        id: team.id,
        name: team.name,
        members: team.members,
        updatedAt: team.updatedAt,
      }),
    );
  },
);

router.patch(
  "/me/teams/:teamId",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    const params = UpdateMyTeamParams.safeParse(req.params);
    const body = UpdateMyTeamBody.safeParse(req.body);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    if (!params.success || !body.success) {
      res.status(400).json({
        error: !params.success ? params.error.message : body.error.message,
      });
      return;
    }
    if (!validTeamMembers(body.data.members)) {
      res.status(400).json({ error: "Teams must have 2 or 4 unique player UIDs" });
      return;
    }

    const [team] = await db
      .update(playerTeamsTable)
      .set({
        name: body.data.name.trim(),
        members: body.data.members.map((member) => ({
          gameName: member.gameName.trim(),
          uid: member.uid.trim(),
        })),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(playerTeamsTable.id, params.data.teamId),
          eq(playerTeamsTable.userId, userId),
        ),
      )
      .returning();

    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }

    res.json(
      UpdateMyTeamResponse.parse({
        id: team.id,
        name: team.name,
        members: team.members,
        updatedAt: team.updatedAt,
      }),
    );
  },
);

router.delete(
  "/me/teams/:teamId",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const userId = authenticatedUserId(req);
    const params = UpdateMyTeamParams.safeParse(req.params);
    if (!userId) {
      res.status(401).json({ error: "Sign in to continue" });
      return;
    }
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [team] = await db
      .delete(playerTeamsTable)
      .where(
        and(
          eq(playerTeamsTable.id, params.data.teamId),
          eq(playerTeamsTable.userId, userId),
        ),
      )
      .returning({ id: playerTeamsTable.id });
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }

    res.sendStatus(204);
  },
);

export default router;
