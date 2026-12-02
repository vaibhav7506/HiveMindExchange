import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { marketRoutes } from "./src/routes/MarketRoutes";
import { walletRoutes } from "./src/routes/WalletRoutes";
import { splitMergeRoutes } from "./src/routes/SplitMergeRoutes";
import { orderRoutes } from "./src/routes/OrderRoutes";
import { oracleRoutes } from "./src/routes/OracleRoutes";
import { checkRateLimit, RateLimitError } from "./src/middleware/rateLimiter";
import { CustomError } from "./src/utils/CustomError";
import { metrics, MonitoringController } from "./src/controllers/MonitoringController";
import { MarketRepository } from "./src/repositories/MarketRepository";

const startTimes = new WeakMap<any, number>();

export const app = new Elysia()
  .use(cors())
  // 1. Global Metrics Hooks
  .onRequest(({ request }) => {
    startTimes.set(request, performance.now());
    metrics.requestCount++;
  })
  .onAfterResponse(({ request }) => {
    const start = startTimes.get(request);
    if (start) {
      const latency = performance.now() - start;
      metrics.latencySum += latency;
      metrics.latencyCount++;
    }
  })
  // 2. Global Rate Limiter
  .derive(({ request, set }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    if (!checkRateLimit(ip)) {
      set.status = 429;
      throw new RateLimitError();
    }
    return { ip };
  })
  // 3. Global Error Handler
  .onError(({ error, set }) => {
    metrics.errorCount++;
    console.error("API Error:", error);
    
    if (error instanceof CustomError) {
      set.status = error.statusCode;
      return { message: error.message };
    }
    set.status = 500;
    return { message: error.message || "Internal Server Error" };
  })
  // 4. WebSocket setup
  .ws("/ws", {
    open(ws) {
      ws.subscribe("markets");
      console.log("WebSocket connected to market stream");
    },
    message(ws, message) {
      ws.send(`Echo: ${message}`);
    },
    close(ws) {
      ws.unsubscribe("markets");
      console.log("WebSocket disconnected from market stream");
    }
  })
  // 5. Monitoring Dashboard Endpoint
  .get("/metrics", () => MonitoringController.getMetrics())
  // 6. Modular Router Plugins
  .use(marketRoutes)
  .use(walletRoutes)
  .use(splitMergeRoutes)
  .use(orderRoutes)
  .use(oracleRoutes)
  .listen(3000);

export type App = typeof app;

console.log(`🦊 Elysia is running at http://localhost:${app.server?.port}`);

// Decentralized Oracle background checker: Check Bitcoin price every 30s to auto-resolve BTC market
setInterval(async () => {
  try {
    const response = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT");
    if (!response.ok) return;
    const data = (await response.json()) as { symbol: string; price: string };
    const price = parseFloat(data.price);

    if (price >= 100000) {
      console.log(`[Oracle] BTC price is ${price} (>= 100k). Attempting to resolve BTC market...`);
      // Find Bitcoin market using Repository
      const allMarkets = await MarketRepository.findAll();
      const btcMarket = allMarkets.find((m: { title: string | string[]; }) => m.title.includes("Bitcoin") && m.title.includes("100,000"));

      if (btcMarket && !btcMarket.resolution) {
        console.log(`[Oracle] Resolving BTC market ID ${btcMarket.id} to Yes`);
        const res = await fetch("http://localhost:3000/oracle/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ marketId: btcMarket.id, resolution: "Yes" })
        });
        const resData = await res.json();
        console.log(`[Oracle] Resolution response:`, resData);
      }
    }
  } catch (error) {
    // Suppress background logs unless necessary
  }
}, 30000);
