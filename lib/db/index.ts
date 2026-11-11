import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Cache database connection across hot reloads in development
declare global {
  // eslint-disable-next-line no-var
  var _postgresClient: postgres.Sql | undefined;
}

const connectionString = process.env.DATABASE_URL || "";

// Supabase Transaction pooler (port 6543) requires prepared statements disabled
const client =
  globalThis._postgresClient ||
  (connectionString
    ? postgres(connectionString, {
        prepare: false, // Essential for Supabase transaction pooler (port 6543)
        max: 10,
        idle_timeout: 20,
        connect_timeout: 10,
      })
    : null);

if (process.env.NODE_ENV !== "production" && client) {
  globalThis._postgresClient = client;
}

export const db = client
  ? drizzle(client, { schema })
  : (null as unknown as ReturnType<typeof drizzle<typeof schema>>);

export * from "./schema";

