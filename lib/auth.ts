import { createClient } from "./supabase/server";

export type AuthUser = {
  id: string;
  email: string;
  role?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
};

export async function getAuthUser(): Promise<AuthUser | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email?.trim().toLowerCase() ?? "",
      role: (user.app_metadata?.role as string) || (user.user_metadata?.role as string),
      user_metadata: user.user_metadata,
      app_metadata: user.app_metadata,
    };
  } catch {
    return null;
  }
}

export function isTournamentAdmin(user: AuthUser | null): boolean {
  if (!user) return false;

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && user.email === adminEmail) {
    return true;
  }

  if (user.role === "admin" || user.app_metadata?.role === "admin" || user.user_metadata?.role === "admin") {
    return true;
  }

  return false;
}

export class AuthError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new AuthError(401, "Sign in to continue");
  }
  return user;
}

export async function requireAdminUser(): Promise<AuthUser> {
  const user = await requireAuthUser();
  if (!isTournamentAdmin(user)) {
    throw new AuthError(403, "Administrator access required");
  }
  return user;
}

