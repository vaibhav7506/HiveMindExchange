import { Elysia } from "elysia";
import { MarketController } from "../controllers/MarketController";

export const marketRoutes = new Elysia()
  .get("/markets", () => MarketController.getMarkets())
  .get("/market", (ctx) => MarketController.getMarket(ctx));
