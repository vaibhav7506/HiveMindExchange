import { Elysia, t } from "elysia";
import { OrderController } from "../controllers/OrderController";
import { verifyAuth } from "../../auth";
import { UnauthorizedError } from "../utils/CustomError";

async function getAuthenticatedUserId(headers: Record<string, string | undefined>): Promise<string> {
  const userId = await verifyAuth(headers.authorization || null);
  if (!userId) {
    throw new UnauthorizedError();
  }
  return userId;
}

export const orderRoutes = new Elysia()
  .post("/order", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    const result = await OrderController.placeOrder({ userId, body, headers: headers as any });
    
    // Broadcast order placement to WS clients
    orderRoutes.server?.publish("markets", JSON.stringify({ type: "ORDER_PLACED", marketId: body.marketId }));
    
    return result;
  }, {
    body: t.Object({
      marketId: t.String(),
      side: t.Union([t.Literal("yes"), t.Literal("no")]),
      type: t.Union([t.Literal("buy"), t.Literal("sell")]),
      price: t.Number(),
      qty: t.Number()
    })
  })
  .post("/order/cancel", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    const result = await OrderController.cancelOrder({ userId, body });
    
    // Broadcast order cancellation to WS clients
    orderRoutes.server?.publish("markets", JSON.stringify({ type: "ORDER_CANCELLED", marketId: body.marketId }));
    
    return result;
  }, {
    body: t.Object({
      orderId: t.String(),
      marketId: t.String()
    })
  })
  .post("/amm/trade", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    const result = await OrderController.placeAmmTrade({ userId, body, headers: headers as any });
    
    // Broadcast AMM trade to WS clients
    orderRoutes.server?.publish("markets", JSON.stringify({ type: "AMM_TRADE", marketId: body.marketId }));
    
    return result;
  }, {
    body: t.Object({
      marketId: t.String(),
      side: t.Union([t.Literal("yes"), t.Literal("no")]),
      type: t.Union([t.Literal("buy"), t.Literal("sell")]),
      qty: t.Number()
    })
  })
  .get("/positions", async ({ headers }) => {
    const userId = await getAuthenticatedUserId(headers);
    return OrderController.getPositions({ userId });
  })
  .post("/history", async ({ headers }) => {
    const userId = await getAuthenticatedUserId(headers);
    return OrderController.getOrderHistory({ userId });
  });
