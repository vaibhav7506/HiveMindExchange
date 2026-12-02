import { useState, useEffect } from "react";
import { usePrivyAuth } from "./hooks/usePrivyAuth";
import { useMarkets } from "./hooks/useMarkets";
import { useQueryClient } from "@tanstack/react-query";
import type { Market } from "./types";
import { MarketList } from "./components/MarketList";
import { MarketDetail } from "./components/MarketDetail";
import { OrderForm } from "./components/OrderForm";
import { Balance } from "./components/Balance";
import { Positions } from "./components/Positions";
import { OrderHistory } from "./components/OrderHistory";
import { SplitMerge } from "./components/SplitMerge";
import "./App.css";

function App() {
  const { authenticated, ready, user, login, logout, getAuthToken, isMockMode } = usePrivyAuth();
  const { data: markets = [] } = useMarkets();
  const [token, setToken] = useState<string>("");
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [activeTab, setActiveTab] = useState<string>("markets");
  const [authError, setAuthError] = useState<string>("");
  
  const queryClient = useQueryClient();

  // Load auth token on login
  useEffect(() => {
    if (authenticated && user) {
      getAuthToken().then(setToken).catch(err => {
        console.error("Failed to get auth token:", err);
        setAuthError("Failed to get authentication token");
      });
    } else {
      setToken("");
    }
  }, [authenticated, user, getAuthToken]);

  // WebSocket Live Updates Connection
  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: any;

    const connectWS = () => {
      ws = new WebSocket("ws://localhost:3000/ws");
      
      ws.onopen = () => {
        console.log("🦊 WebSocket connected to Elysia live updates");
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ORDER_PLACED" || msg.type === "AMM_TRADE" || msg.type === "MARKET_RESOLVED") {
            console.log(`[WS Live Event] Refetching data for market ID: ${msg.marketId}`);
            
            // Invalidate queries to auto-update UI elements
            queryClient.invalidateQueries({ queryKey: ["markets"] });
            queryClient.invalidateQueries({ queryKey: ["market", msg.marketId] });
            if (token) {
              queryClient.invalidateQueries({ queryKey: ["balance", token] });
              queryClient.invalidateQueries({ queryKey: ["positions", token] });
              queryClient.invalidateQueries({ queryKey: ["orderHistory", token] });
            }
          }
        } catch (e) {
          // Ignore text heartbeats or echo responses
        }
      };

      ws.onclose = () => {
        console.log("WebSocket disconnected. Retrying connection in 5s...");
        reconnectTimeout = setTimeout(connectWS, 5000);
      };
    };

    connectWS();

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, [queryClient, token]);

  const handleSignIn = async () => {
    await login();
  };

  const handleSignOut = async () => {
    await logout();
    setToken("");
    setSelectedMarket(null);
    setActiveTab("markets");
  };

  const handleSelectMarket = (marketId: string) => {
    const market = markets.find(m => m.id === marketId);
    if (market) {
      setSelectedMarket(market);
      setActiveTab("trading");
    }
  };

  const handleActionComplete = () => {
    // Invalidate caches to refresh
    queryClient.invalidateQueries({ queryKey: ["markets"] });
    if (token) {
      queryClient.invalidateQueries({ queryKey: ["balance", token] });
      queryClient.invalidateQueries({ queryKey: ["positions", token] });
      queryClient.invalidateQueries({ queryKey: ["orderHistory", token] });
    }
  };

  // Synchronize selectedMarket when markets update
  const currentSelectedMarket = selectedMarket 
    ? markets.find(m => m.id === selectedMarket.id) || selectedMarket 
    : null;

  if (!authenticated) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <div className="logo-container">
            <span className="logo-icon">🐝</span>
            <h1>HiveMind Exchange</h1>
          </div>
          <p className="auth-subtitle">
            {isMockMode 
              ? "Running in Developer Mode (Mock Wallets)"
              : "Next-Gen Web3 Prediction Markets"}
          </p>
          
          {authError && <p className="error">{authError}</p>}
          
          {ready ? (
            <button onClick={handleSignIn} className="signin-button">
              {isMockMode ? "Launch Demo Embedded Wallet" : "Sign In with Privy"}
            </button>
          ) : (
            <p className="loading-auth">Loading secure gateway...</p>
          )}

          {isMockMode && (
            <p className="auth-helper-text">
              Passkeys and Solana keypairs will be simulated in memory. No browser extension required.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-logo">
          <span className="logo-icon">🐝</span>
          <h1>HiveMind Exchange</h1>
        </div>
        <div className="header-user">
          <span className="wallet-badge">
            {user?.wallet?.address 
              ? `${user.wallet.address.substring(0, 6)}...${user.wallet.address.substring(user.wallet.address.length - 4)}` 
              : "Demo Account"}
          </span>
          <button onClick={handleSignOut} className="logout-button">
            Disconnect
          </button>
        </div>
      </header>

      <nav className="app-nav">
        <button
          className={activeTab === "markets" ? "active" : ""}
          onClick={() => {
            setActiveTab("markets");
            setSelectedMarket(null);
          }}
        >
          Markets
        </button>
        <button
          className={activeTab === "trading" ? "active" : ""}
          onClick={() => setActiveTab("trading")}
          disabled={!currentSelectedMarket}
        >
          Trading
        </button>
        <button
          className={activeTab === "balance" ? "active" : ""}
          onClick={() => setActiveTab("balance")}
        >
          My Balance
        </button>
        <button
          className={activeTab === "positions" ? "active" : ""}
          onClick={() => setActiveTab("positions")}
        >
          My Positions
        </button>
        <button
          className={activeTab === "history" ? "active" : ""}
          onClick={() => setActiveTab("history")}
        >
          Trade History
        </button>
      </nav>

      <main className="app-main">
        {activeTab === "markets" && (
          <MarketList markets={markets} onSelectMarket={handleSelectMarket} />
        )}

        {activeTab === "trading" && currentSelectedMarket && (
          <div className="trading-container">
            <MarketDetail
              market={currentSelectedMarket}
              onBack={() => {
                setActiveTab("markets");
                setSelectedMarket(null);
              }}
            />
            <aside className="trade-sidebar">
              <OrderForm
                market={currentSelectedMarket}
                token={token}
                onOrderPlaced={handleActionComplete}
              />
              <SplitMerge
                market={currentSelectedMarket}
                token={token}
                onActionComplete={handleActionComplete}
              />
            </aside>
          </div>
        )}

        {activeTab === "balance" && <Balance token={token} />}

        {activeTab === "positions" && (
          <Positions token={token} markets={markets} />
        )}

        {activeTab === "history" && (
          <OrderHistory token={token} markets={markets} />
        )}
      </main>
    </div>
  );
}

export default App;
