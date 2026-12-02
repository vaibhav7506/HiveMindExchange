import { useState, useEffect } from "react";
import { usePrivy, useLogin } from "@privy-io/react-auth";

const privyAppId = import.meta.env.VITE_PRIVY_APP_ID;
const isMockMode = !privyAppId || privyAppId === "mock" || privyAppId === "your-privy-app-id";

export function usePrivyAuth() {
  let privyAuth: any = {};
  let privyLogin: any = {};
  
  // Conditionally call Privy hooks only if we are in real Privy mode
  if (!isMockMode) {
    try {
      privyAuth = usePrivy();
      privyLogin = useLogin();
    } catch (e) {
      console.warn("Privy hooks failed to initialize, falling back to mock mode:", e);
    }
  }

  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isMockMode) {
      const savedUser = localStorage.getItem("mock_user");
      if (savedUser) {
        setUser(JSON.parse(savedUser));
        setAuthenticated(true);
      }
      setReady(true);
    } else {
      setReady(privyAuth.ready || false);
      setAuthenticated(privyAuth.authenticated || false);
      setUser(privyAuth.user || null);
    }
  }, [privyAuth.ready, privyAuth.authenticated, privyAuth.user]);

  const handleLogin = async () => {
    if (isMockMode) {
      // Generate a mock Solana address for the user
      const randomAddress = "SolDemoWalletAddress11111111111111111111";
      const mockUserData = {
        id: "mock_user_123",
        email: "demo@hivemind.exchange",
        wallet: {
          address: randomAddress,
        },
      };
      localStorage.setItem("mock_user", JSON.stringify(mockUserData));
      setUser(mockUserData);
      setAuthenticated(true);
    } else {
      try {
        if (privyLogin.login) {
          await privyLogin.login();
        } else if (privyAuth.login) {
          await privyAuth.login();
        }
      } catch (error) {
        console.error("Privy login failed:", error);
      }
    }
  };

  const handleLogout = async () => {
    if (isMockMode) {
      localStorage.removeItem("mock_user");
      setUser(null);
      setAuthenticated(false);
    } else {
      try {
        if (privyAuth.logout) {
          await privyAuth.logout();
        }
      } catch (error) {
        console.error("Logout failed:", error);
      }
    }
  };

  const getAuthToken = async () => {
    if (isMockMode) {
      return user ? `mock_token_${user.wallet.address}` : null;
    }
    if (!authenticated || !user) return null;
    try {
      // In real Privy, we fetch the actual JWT token
      if (privyAuth.getAccessToken) {
        return await privyAuth.getAccessToken();
      }
      return null;
    } catch (error) {
      console.error("Failed to get Privy access token:", error);
      return null;
    }
  };

  return {
    authenticated,
    ready,
    user,
    login: handleLogin,
    logout: handleLogout,
    getAuthToken,
    isMockMode,
  };
}
