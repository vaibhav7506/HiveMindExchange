import { pgTable, uuid, text, integer, uniqueIndex, pgEnum, timestamp } from "drizzle-orm/pg-core";

export const positionTypeEnum = pgEnum("position_type", ["Yes", "No"]);
export const orderSideEnum = pgEnum("order_side", ["buy", "sell"]);
export const orderStatusEnum = pgEnum("order_status", ["open", "filled", "partially_filled", "cancelled"]);
export const tradeTypeEnum = pgEnum("trade_type", ["direct", "split", "merge"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  address: text("address").unique().notNull(),
  usdBalance: integer("usd_balance").notNull().default(0), // in cents
});

export const markets = pgTable("markets", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  resolutionDescription: text("resolution_description").notNull(),
  totalQty: integer("total_qty").notNull().default(0),
  resolution: positionTypeEnum("resolution"),
  // AMM State (LMSR)
  lmsrB: integer("lmsr_b").notNull().default(1000), // liquidity parameter
  lmsrQYes: integer("lmsr_q_yes").notNull().default(0), // net Yes shares outstanding
  lmsrQNo: integer("lmsr_q_no").notNull().default(0), // net No shares outstanding
});

export const positions = pgTable("positions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  marketId: uuid("market_id").references(() => markets.id, { onDelete: "cascade" }).notNull(),
  type: positionTypeEnum("type").notNull(),
  qty: integer("qty").notNull().default(0),
}, (table) => {
  return [
    uniqueIndex("user_market_type_idx").on(table.userId, table.marketId, table.type),
  ];
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  marketId: uuid("market_id").references(() => markets.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  side: orderSideEnum("side").notNull(), // buy or sell
  outcome: positionTypeEnum("outcome").notNull(), // Yes or No
  price: integer("price").notNull(), // in cents
  qty: integer("qty").notNull(),
  remainingQty: integer("remaining_qty").notNull(),
  status: orderStatusEnum("status").notNull().default("open"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const trades = pgTable("trades", {
  id: uuid("id").primaryKey().defaultRandom(),
  marketId: uuid("market_id").references(() => markets.id, { onDelete: "cascade" }).notNull(),
  buyerId: uuid("buyer_id").references(() => users.id, { onDelete: "cascade" }), // Nullable for AMM sells or special orders
  sellerId: uuid("seller_id").references(() => users.id, { onDelete: "cascade" }), // Nullable for AMM buys
  outcome: positionTypeEnum("outcome").notNull(),
  price: integer("price").notNull(), // in cents
  qty: integer("qty").notNull(),
  tradeType: tradeTypeEnum("trade_type").notNull(), // direct, split, merge
  executedAt: timestamp("executed_at").defaultNow().notNull(),
});
