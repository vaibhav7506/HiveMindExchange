import { db } from './index.ts';
import { sql } from 'drizzle-orm';

async function recreateDatabase() {
  try {
    console.log('Dropping existing tables...');

    // Drop tables in reverse order of dependencies
    await db.execute(sql`DROP TABLE IF EXISTS trades CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS orders CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS positions CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS markets CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS users CASCADE`);

    // Drop enums if they exist
    await db.execute(sql`DROP TYPE IF EXISTS position_type CASCADE`);
    await db.execute(sql`DROP TYPE IF EXISTS order_side CASCADE`);
    await db.execute(sql`DROP TYPE IF EXISTS order_status CASCADE`);
    await db.execute(sql`DROP TYPE IF EXISTS trade_type CASCADE`);

    console.log('Creating tables with correct schema...');

    // Create enums
    await db.execute(sql`CREATE TYPE position_type AS ENUM ('Yes', 'No')`);
    await db.execute(sql`CREATE TYPE order_side AS ENUM ('buy', 'sell')`);
    await db.execute(sql`CREATE TYPE order_status AS ENUM ('open', 'filled', 'partially_filled', 'cancelled')`);
    await db.execute(sql`CREATE TYPE trade_type AS ENUM ('direct', 'split', 'merge')`);

    // Create users table
    await db.execute(sql`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        address TEXT UNIQUE NOT NULL,
        usd_balance INTEGER NOT NULL DEFAULT 0
      )
    `);
    console.log('Users table created');

    // Create markets table
    await db.execute(sql`
      CREATE TABLE markets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        resolution_description TEXT NOT NULL,
        total_qty INTEGER NOT NULL DEFAULT 0,
        resolution position_type,
        lmsr_b INTEGER NOT NULL DEFAULT 1000,
        lmsr_q_yes INTEGER NOT NULL DEFAULT 0,
        lmsr_q_no INTEGER NOT NULL DEFAULT 0
      )
    `);
    console.log('Markets table created');

    // Create positions table
    await db.execute(sql`
      CREATE TABLE positions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        market_id UUID NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
        type position_type NOT NULL,
        qty INTEGER NOT NULL DEFAULT 0,
        UNIQUE(user_id, market_id, type)
      )
    `);
    console.log('Positions table created');

    // Create orders table
    await db.execute(sql`
      CREATE TABLE orders (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        market_id UUID NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        side order_side NOT NULL,
        outcome position_type NOT NULL,
        price INTEGER NOT NULL,
        qty INTEGER NOT NULL,
        remaining_qty INTEGER NOT NULL,
        status order_status NOT NULL DEFAULT 'open',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      )
    `);
    console.log('Orders table created');

    // Create trades table
    await db.execute(sql`
      CREATE TABLE trades (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        market_id UUID NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
        buyer_id UUID REFERENCES users(id) ON DELETE CASCADE,
        seller_id UUID REFERENCES users(id) ON DELETE CASCADE,
        outcome position_type NOT NULL,
        price INTEGER NOT NULL,
        qty INTEGER NOT NULL,
        trade_type trade_type NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
      )
    `);
    console.log('Trades table created');

    console.log('All tables recreated successfully!');
  } catch (error) {
    console.error('Error recreating tables:', error);
    process.exit(1);
  }
}

recreateDatabase();
