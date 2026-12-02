import type { Config } from 'drizzle-kit'

export default {
  schema: './packages/db/schema.ts',
  out: './packages/db/drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:Legend@123@localhost:5432/prediction_market',
  },
} satisfies Config
