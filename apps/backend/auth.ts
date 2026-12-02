import { db, users } from "db";
import { eq } from "drizzle-orm";
import * as jose from "jose";

const privyAppId = process.env.VITE_PRIVY_APP_ID || "mock";

// Cache JWKS client to avoid fetching on every request
let jwksClient: any = null;
function getJwksClient() {
  if (!jwksClient && privyAppId !== "mock") {
    jwksClient = jose.createRemoteJWKSet(
      new URL(`https://auth.privy.io/api/v1/apps/${privyAppId}/.well-known/jwks.json`)
    );
  }
  return jwksClient;
}

export async function verifyAuth(authHeader: string | null): Promise<string | null> {
  if (!authHeader) return null;

  // Support Bearer schema
  const token = authHeader.startsWith("Bearer ") ? authHeader.substring(7) : authHeader;
  if (!token) return null;

  try {
    let address = "";

    // 1. Mock Authentication
    if (token.startsWith("mock_token_")) {
      const rawAddress = token.replace("mock_token_", "");
      address = rawAddress || "0x1234567890123456789012345678901234567890";
    } else if (privyAppId === "mock") {
      address = token;
    } else {
      // 2. Real Privy JWT token validation
      const jwks = getJwksClient();
      const { payload } = await jose.jwtVerify(token, jwks, {
        issuer: "privy.io",
        audience: privyAppId,
      });

      // Extract wallet or fallback to privy ID
      const linkedAccounts = (payload as any).linked_accounts || [];
      const walletAccount = linkedAccounts.find((acc: any) => acc.type === "wallet");
      
      if (walletAccount && walletAccount.address) {
        address = walletAccount.address;
      } else {
        address = payload.sub || `privy_user_${token.substring(0, 10)}`;
      }
    }

    // 3. Upsert user in the DB
    const existingUsers = await db.select().from(users).where(eq(users.address, address));
    
    if (existingUsers.length === 0) {
      const newUser = await db.insert(users).values({
        address,
        usdBalance: 100000 // Give new users $1,000.00 starting balance
      }).returning();
      return newUser[0]?.id || null;
    } else {
      return existingUsers[0]?.id || null;
    }
  } catch (error) {
    console.error("Privy authentication failed:", error);
    return null;
  }
}
