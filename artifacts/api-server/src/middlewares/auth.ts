import { clerkClient, getAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

export function authenticatedUserId(req: Request): string | null {
  return getAuth(req).userId ?? null;
}

export async function getClerkUserEmail(userId: string): Promise<string> {
  const user = await clerkClient.users.getUser(userId);
  return (
    user.emailAddresses
      .find((address) => address.id === user.primaryEmailAddressId)
      ?.emailAddress.trim()
      .toLowerCase() ?? ""
  );
}

export async function isTournamentAdmin(userId: string): Promise<boolean> {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredEmail) return false;

  return (await getClerkUserEmail(userId)) === configuredEmail;
}

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!authenticatedUserId(req)) {
    res.status(401).json({ error: "Sign in to continue" });
    return;
  }

  next();
};

export const requireAdmin: RequestHandler = async (req, res, next) => {
  const userId = authenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in to continue" });
    return;
  }

  try {
    if (!(await isTournamentAdmin(userId))) {
      res.status(403).json({ error: "Administrator access required" });
      return;
    }

    next();
  } catch (error) {
    req.log.error({ err: error }, "Unable to verify tournament administrator");
    res.status(503).json({ error: "Unable to verify administrator access" });
  }
};
