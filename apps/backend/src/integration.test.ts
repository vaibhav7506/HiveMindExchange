import { beforeAll, describe, test, expect } from "bun:test";
import { app } from "../index-elysia";
import { db, users, markets, positions, orders, trades } from "db";
import { sql } from "drizzle-orm";

const marketId = "88888888-8888-8888-8888-888888888888";
const buyerAuth = "mock_token_0xBuyerAddress";
const sellerAuth = "mock_token_0xSellerAddress";

async function cleanAndSetupDb() {
  console.log("[Test Setup] Cleaning tables...");
  await db.execute(sql`TRUNCATE TABLE trades, orders, positions, markets, users CASCADE;`);

  console.log("[Test Setup] Creating a sample market...");
  await db.insert(markets).values({
    id: marketId,
    title: "Will integration tests pass successfully?",
    description: "This market resolves to Yes if all integration tests pass.",
    resolutionDescription: "Resolves based on test outcomes",
    totalQty: 0,
    lmsrB: 1000,
    lmsrQYes: 0,
    lmsrQNo: 0
  });
}

describe("HiveMind Exchange - API Integration Tests", () => {
  beforeAll(async () => {
    await cleanAndSetupDb();
  });

  test("1. Onramp & Balance Check for Buyer and Seller", async () => {
    // Check initial balance (mocking registers user and seeds $1,000.00 = 100000 cents by default in auth.ts)
    const buyerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    expect(buyerBalanceRes.status).toBe(200);
    const buyerBalanceData = await buyerBalanceRes.json();
    expect(buyerBalanceData.balance).toBe(100000);

    const sellerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: sellerAuth }
      })
    );
    expect(sellerBalanceRes.status).toBe(200);
    const sellerBalanceData = await sellerBalanceRes.json();
    expect(sellerBalanceData.balance).toBe(100000);

    // Onramp an extra $500.00 to the buyer (50000 cents)
    const onrampRes = await app.handle(
      new Request("http://localhost/onramp", {
        method: "POST",
        headers: {
          Authorization: buyerAuth,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ amount: 500 })
      })
    );
    expect(onrampRes.status).toBe(200);
    const onrampData = await onrampRes.json();
    expect(onrampData.message).toBe("Onramp successful");

    // Fetch updated balance for buyer (should be 150000 cents)
    const buyerUpdatedBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerUpdatedBalanceData = await buyerUpdatedBalanceRes.json();
    expect(buyerUpdatedBalanceData.balance).toBe(150000);
  });

  test("2. Place Limit Orders & Auto Match (Split)", async () => {
    // Buyer places a Buy YES @ 60 for 10 qty. Cost = 10 * 60 = 600 cents.
    const order1Res = await app.handle(
      new Request("http://localhost/order", {
        method: "POST",
        headers: {
          Authorization: buyerAuth,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          marketId,
          side: "yes",
          type: "buy",
          price: 60,
          qty: 10
        })
      })
    );
    expect(order1Res.status).toBe(200);
    const order1Data = await order1Res.json();
    expect(order1Data.message).toBe("Order placed successfully");

    // Verify buyer's USD is locked up front (150,000 - 600 = 149,400)
    const buyerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerBalanceData = await buyerBalanceRes.json();
    expect(buyerBalanceData.balance).toBe(149400);

    // Seller places a Buy NO @ 40 for 10 qty. Cost = 10 * 40 = 400 cents.
    // Price YES (60) + Price NO (40) = 100, which triggers a Split match!
    const order2Res = await app.handle(
      new Request("http://localhost/order", {
        method: "POST",
        headers: {
          Authorization: sellerAuth,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          marketId,
          side: "no",
          type: "buy",
          price: 40,
          qty: 10
        })
      })
    );
    expect(order2Res.status).toBe(200);
    const order2Data = await order2Res.json();
    expect(order2Data.message).toBe("Order executed successfully");

    // Verify seller's USD balance (100,000 - 400 = 99,600)
    const sellerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: sellerAuth }
      })
    );
    const sellerBalanceData = await sellerBalanceRes.json();
    expect(sellerBalanceData.balance).toBe(99600);

    // Verify positions: Buyer should have 10 YES shares (1000 units), Seller should have 10 NO shares (1000 units)
    const buyerPosRes = await app.handle(
      new Request("http://localhost/positions", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerPosData = await buyerPosRes.json();
    const yesPos = buyerPosData.positions.find((p: any) => p.marketId === marketId && p.type === "Yes");
    expect(yesPos).toBeDefined();
    expect(yesPos.qty).toBe(1000);

    const sellerPosRes = await app.handle(
      new Request("http://localhost/positions", {
        method: "GET",
        headers: { Authorization: sellerAuth }
      })
    );
    const sellerPosData = await sellerPosRes.json();
    const noPos = sellerPosData.positions.find((p: any) => p.marketId === marketId && p.type === "No");
    expect(noPos).toBeDefined();
    expect(noPos.qty).toBe(1000);
  });

  test("3. Split & Merge Positions", async () => {
    // Buyer splits $10 (1000 cents)
    const splitRes = await app.handle(
      new Request("http://localhost/split", {
        method: "POST",
        headers: {
          Authorization: buyerAuth,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          marketId,
          amount: 10
        })
      })
    );
    expect(splitRes.status).toBe(200);

    // Verify buyer's USD is reduced by 1000 (149,400 - 1000 = 148,400)
    const buyerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerBalanceData = await buyerBalanceRes.json();
    expect(buyerBalanceData.balance).toBe(148400);

    // Verify buyer's positions incremented by 1000 units each (YES: 2000, NO: 1000)
    const buyerPosRes = await app.handle(
      new Request("http://localhost/positions", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerPosData = await buyerPosRes.json();
    const yesPos = buyerPosData.positions.find((p: any) => p.type === "Yes");
    const noPos = buyerPosData.positions.find((p: any) => p.type === "No");
    expect(yesPos.qty).toBe(2000);
    expect(noPos.qty).toBe(1000);

    // Buyer merges $10 back to USD
    const mergeRes = await app.handle(
      new Request("http://localhost/merge", {
        method: "POST",
        headers: {
          Authorization: buyerAuth,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          marketId,
          amount: 10
        })
      })
    );
    expect(mergeRes.status).toBe(200);

    // Verify buyer's balance is refunded to 149,400
    const buyerBalanceAfterMergeRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerBalanceAfterMergeData = await buyerBalanceAfterMergeRes.json();
    expect(buyerBalanceAfterMergeData.balance).toBe(149400);

    // Verify positions decremented back to YES: 1000, NO: 0
    const buyerPosAfterMergeRes = await app.handle(
      new Request("http://localhost/positions", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerPosAfterMergeData = await buyerPosAfterMergeRes.json();
    const yesPosAfter = buyerPosAfterMergeData.positions.find((p: any) => p.type === "Yes");
    const noPosAfter = buyerPosAfterMergeData.positions.find((p: any) => p.type === "No");
    expect(yesPosAfter.qty).toBe(1000);
    expect(noPosAfter.qty).toBe(0);
  });

  test("4. Oracle Market Resolution & Payouts", async () => {
    // Resolve market to Yes
    const resolveRes = await app.handle(
      new Request("http://localhost/oracle/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketId,
          resolution: "Yes"
        })
      })
    );
    expect(resolveRes.status).toBe(200);
    const resolveData = await resolveRes.json();
    expect(resolveData.message).toContain("resolved successfully to Yes");

    // Buyer held 10 YES shares (1000 units), resolving to YES pays out 1000 cents
    // Buyer balance: 149,400 + 1000 = 150,400 cents
    const buyerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerBalanceData = await buyerBalanceRes.json();
    expect(buyerBalanceData.balance).toBe(150400);

    // Seller held 10 NO shares (1000 units), resolving to YES pays out 0 cents
    // Seller balance: 99,600 cents
    const sellerBalanceRes = await app.handle(
      new Request("http://localhost/balance", {
        method: "GET",
        headers: { Authorization: sellerAuth }
      })
    );
    const sellerBalanceData = await sellerBalanceRes.json();
    expect(sellerBalanceData.balance).toBe(99600);

    // Verify positions for resolved market are cleared
    const buyerPosRes = await app.handle(
      new Request("http://localhost/positions", {
        method: "GET",
        headers: { Authorization: buyerAuth }
      })
    );
    const buyerPosData = await buyerPosRes.json();
    const marketPos = buyerPosData.positions.filter((p: any) => p.marketId === marketId);
    expect(marketPos.length).toBe(0);
  });
});
