import { db } from './index.ts';
import { sql } from 'drizzle-orm';

async function setupDatabase() {
  try {
    console.log('Setting up tables and enums...');

    // Create enums if they do not exist
    // Postgres doesn't support CREATE TYPE IF NOT EXISTS directly in a single statement before v14, 
    // but we can execute it in a transaction or catch error, or check if it exists first.
    try {
      await db.execute(sql`CREATE TYPE position_type AS ENUM ('Yes', 'No')`);
    } catch (e) {
      // Ignore if type already exists
    }
    try {
      await db.execute(sql`CREATE TYPE order_side AS ENUM ('buy', 'sell')`);
    } catch (e) {
      // Ignore if type already exists
    }
    try {
      await db.execute(sql`CREATE TYPE order_status AS ENUM ('open', 'filled', 'partially_filled', 'cancelled')`);
    } catch (e) {
      // Ignore if type already exists
    }
    try {
      await db.execute(sql`CREATE TYPE trade_type AS ENUM ('direct', 'split', 'merge')`);
    } catch (e) {
      // Ignore if type already exists
    }

    // Create users table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        address TEXT UNIQUE NOT NULL,
        usd_balance INTEGER NOT NULL DEFAULT 0
      )
    `);
    console.log('Users table checked/created');

    // Create markets table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS markets (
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
    console.log('Markets table checked/created');

    // Create positions table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS positions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        market_id UUID NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
        type position_type NOT NULL,
        qty INTEGER NOT NULL DEFAULT 0,
        UNIQUE(user_id, market_id, type)
      )
    `);
    console.log('Positions table checked/created');

    // Create orders table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS orders (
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
    console.log('Orders table checked/created');

    // Create trades table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS trades (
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
    console.log('Trades table checked/created');

    console.log('All tables verified and set up successfully!');
  } catch (error) {
    console.error('Error setting up tables:', error);
    process.exit(1);
  }
}

setupDatabase();
