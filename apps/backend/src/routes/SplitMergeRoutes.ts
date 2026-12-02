import { Elysia, t } from "elysia";
import { SplitMergeController } from "../controllers/SplitMergeController";
import { verifyAuth } from "../../auth";
import { UnauthorizedError } from "../utils/CustomError";

async function getAuthenticatedUserId(headers: Record<string, string | undefined>): Promise<string> {
  const userId = await verifyAuth(headers.authorization || null);
  if (!userId) {
    throw new UnauthorizedError();
  }
  return userId;
}

export const splitMergeRoutes = new Elysia()
  .post("/split", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    return SplitMergeController.split({ userId, body });
  }, {
    body: t.Object({
      marketId: t.String(),
      amount: t.Number()
    })
  })
  .post("/merge", async ({ headers, body }) => {
    const userId = await getAuthenticatedUserId(headers);
    return SplitMergeController.merge({ userId, body });
  }, {
    body: t.Object({
      marketId: t.String(),
      amount: t.Number()
    })
  });
