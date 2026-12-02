import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres:Legend@123@localhost:5432/prediction_market",
});

export const db = drizzle(pool, { schema });
export * from "./schema";