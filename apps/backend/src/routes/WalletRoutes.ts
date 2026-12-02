import { Elysia, t } from "elysia";
import { WalletController } from "../controllers/WalletController";
import { verifyAuth } from "../../auth";
import { UnauthorizedError } from "../utils/CustomError";

// Helper to assert authentication
async function getAuthenticatedUserId(headers: Record<string, string | undefined>): Promise<string> {
  const userId = await verifyAuth(headers.authorization || null);
  if (!userId) {
    throw new UnauthorizedError();
  }
  return userId;
}

export const walletRoutes = new Elysia()
  .get("/balance", async ({ headers }) => {
    const userId = await getAuthenticatedUserId(headers);
    return WalletController.getBalance({ userId });
  })
  .post("/onramp", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    return WalletController.onramp({ userId, body });
  }, {
    body: t.Object({
      amount: t.Number()
    })
  })
  .post("/offramp", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    return WalletController.offramp({ userId, body });
  }, {
    body: t.Object({
      amount: t.Number()
    })
  });
