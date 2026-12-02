import { Elysia, t } from "elysia";
import { OracleController } from "../controllers/OracleController";

export const oracleRoutes = new Elysia()
  .post("/oracle/resolve", async ({ body }) => {
    const result = await OracleController.resolve({ body });
    
    // Broadcast market resolution to WS clients
    oracleRoutes.server?.publish("markets", JSON.stringify({ 
      type: "MARKET_RESOLVED", 
      marketId: body.marketId, 
      resolution: body.resolution 
    }));
    
    return result;
  }, {
    body: t.Object({
      marketId: t.String(),
      resolution: t.Union([t.Literal("Yes"), t.Literal("No")])
    })
  });
