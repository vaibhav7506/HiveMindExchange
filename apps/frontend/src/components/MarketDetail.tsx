import { useState } from "react";
import type { Market, Orderbook } from "../types";
import { useResolveMarket } from "../hooks/useUserData";

interface MarketDetailProps {
  market: Market;
  onBack: () => void;
}

interface Level {
  price: number;
  availableQty: number;
  total: number;
}

function parseOrderbook(value: string | Orderbook): Orderbook {
  if (!value) return {};
  return typeof value === "string" ? JSON.parse(value) : value;
}

function formatPrice(price: number) {
  return `$${(price / 100).toFixed(2)}`;
}

function formatCents(price: number | null) {
  return price === null ? "—" : `${price}¢`;
}

function formatTotal(total: number) {
  return `$${total.toFixed(2)}`;
}

function toLevels(orderbook: Orderbook, getPrice: (price: number) => number): Level[] {
  return Object.entries(orderbook).map(([price, data]) => {
    const displayPrice = getPrice(Number(price));
    return {
      price: displayPrice,
      availableQty: data.availableQty,
      total: (displayPrice / 100) * data.availableQty,
    };
  });
}

function bestBid(levels: Level[]) {
  return levels.length ? Math.max(...levels.map((level) => level.price)) : null;
}

function bestAsk(levels: Level[]) {
  return levels.length ? Math.min(...levels.map((level) => level.price)) : null;
}

function OrderbookCard({ title, bids, asks }: { title: string; bids: Level[]; asks: Level[] }) {
  const bid = bestBid(bids);
  const ask = bestAsk(asks);
  const spread = bid !== null && ask !== null ? ask - bid : null;
  const asksForDisplay = [...asks].sort((a, b) => b.price - a.price);
  const bidsForDisplay = [...bids].sort((a, b) => b.price - a.price);

  return (
    <section className="book-card">
      <div className="book-card-header">
        <div>
          <h3>{title}</h3>
          <p>{formatCents(bid)} bid · {formatCents(ask)} ask</p>
        </div>
        <span className="spread-pill">Spread {spread !== null ? `${spread}¢` : "—"}</span>
      </div>

      <div className="book-table">
        <div className="book-row book-head">
          <span>Price</span>
          <span>Shares</span>
          <span>Total</span>
        </div>

        <div className="book-side-label ask-label">Asks</div>
        {asksForDisplay.length === 0 ? (
          <div className="empty-book-row">No asks</div>
        ) : (
          asksForDisplay.map((level) => (
            <div className="book-row ask-row" key={`ask-${level.price}`}>
              <span>{formatPrice(level.price)}</span>
              <span>{level.availableQty.toLocaleString()}</span>
              <span>{formatTotal(level.total)}</span>
            </div>
          ))
        )}

        <div className="spread-row">
          <span>Spread</span>
          <strong>{spread !== null ? `${spread}¢` : "—"}</strong>
        </div>

        <div className="book-side-label bid-label">Bids</div>
        {bidsForDisplay.length === 0 ? (
          <div className="empty-book-row">No bids</div>
        ) : (
          bidsForDisplay.map((level) => (
            <div className="book-row bid-row" key={`bid-${level.price}`}>
              <span>{formatPrice(level.price)}</span>
              <span>{level.availableQty.toLocaleString()}</span>
              <span>{formatTotal(level.total)}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export function MarketDetail({ market, onBack }: MarketDetailProps) {
  const resolveMutation = useResolveMarket();
  const [oracleStatus, setOracleStatus] = useState<string>("");
  const [checkingPrice, setCheckingPrice] = useState(false);

  const yesOrderbook = parseOrderbook(market.yesOrderbook);
  const noOrderbook = parseOrderbook(market.noOrderbook);

  const yesAsks = toLevels(yesOrderbook, (price) => price);
  const noAsks = toLevels(noOrderbook, (price) => price);
  const yesBids = toLevels(noOrderbook, (price) => 100 - price);
  const noBids = toLevels(yesOrderbook, (price) => 100 - price);
  const yesBid = bestBid(yesBids);
  const yesAsk = bestAsk(yesAsks);
  const noBid = bestBid(noBids);
  const noAsk = bestAsk(noAsks);

  const handleLivePriceCheck = async () => {
    setCheckingPrice(true);
    setOracleStatus("");
    try {
      // Fetch live price from Binance public API
      const res = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT");
      const data = await res.json() as { price: string };
      const currentPrice = parseFloat(data.price);

      if (market.title.includes("Bitcoin") || market.title.includes("BTC")) {
        if (currentPrice >= 100000) {
          setOracleStatus(`BTC Price is $${currentPrice.toLocaleString()}. Resolving market to YES...`);
          resolveMutation.mutate({ marketId: market.id, resolution: "Yes" }, {
            onSuccess: () => setOracleStatus("Decentralized Oracle successfully resolved market to YES!"),
            onError: (err) => setOracleStatus(`Resolution failed: ${err.message}`)
          });
        } else {
          setOracleStatus(`BTC Price is $${currentPrice.toLocaleString()} (below the $100k target). Market remains active.`);
        }
      } else {
        setOracleStatus(`Current BTC Price is $${currentPrice.toLocaleString()}. (This is not a Bitcoin market, so no auto-resolution was triggered)`);
      }
    } catch (e) {
      setOracleStatus("Oracle failed to fetch live price feed.");
    } finally {
      setCheckingPrice(false);
    }
  };

  const handleSimulateResolve = (resolution: "Yes" | "No") => {
    setOracleStatus(`Simulating oracle resolution to ${resolution.toUpperCase()}...`);
    resolveMutation.mutate({ marketId: market.id, resolution }, {
      onSuccess: () => setOracleStatus(`Market simulated and successfully resolved to ${resolution.toUpperCase()}!`),
      onError: (err) => setOracleStatus(`Simulation resolution failed: ${err.message}`)
    });
  };

  return (
    <div className="market-detail">
      <button onClick={onBack} className="back-button">← All markets</button>

      <section className="market-hero">
        <div className="market-hero-copy">
          <span className="eyebrow">
            {market.resolution ? (
              <span className={`status-pill resolved-${market.resolution.toLowerCase()}`}>
                RESOLVED TO {market.resolution.toUpperCase()}
              </span>
            ) : (
              <span className="status-pill active-pill">ACTIVE MARKET</span>
            )}
          </span>
          <h2>{market.title}</h2>
          <p>{market.description}</p>
        </div>

        <div className="outcome-cards">
          <div className="outcome-card yes-outcome">
            <span>Yes</span>
            <strong>{formatCents(yesAsk)}</strong>
            <small>Best ask · Bid {formatCents(yesBid)}</small>
          </div>
          <div className="outcome-card no-outcome">
            <span>No</span>
            <strong>{formatCents(noAsk)}</strong>
            <small>Best ask · Bid {formatCents(noBid)}</small>
          </div>
        </div>
      </section>

      <div className="market-meta-row">
        <div>
          <span>Liquidity</span>
          <strong>{market.totalQty.toLocaleString()} shares</strong>
        </div>
        <div>
          <span>Yes spread</span>
          <strong>{yesBid !== null && yesAsk !== null ? `${yesAsk - yesBid}¢` : "—"}</strong>
        </div>
        <div>
          <span>No spread</span>
          <strong>{noBid !== null && noAsk !== null ? `${noAsk - noBid}¢` : "—"}</strong>
        </div>
      </div>

      <section className="resolution-card">
        <span>Resolution criteria</span>
        <p>{market.resolutionDescription}</p>
      </section>

      {/* Decentralized Oracle Resolution Section */}
      <section className="oracle-section">
        <div className="oracle-header">
          <h3>Decentralized Oracle Control</h3>
          <span className="oracle-badge">Chainlink / Pyth Simulated Feed</span>
        </div>
        <p className="oracle-desc">
          In production, this prediction market is resolved by real-time cryptographic oracles. You can trigger a live check or simulate an oracle response below.
        </p>

        {oracleStatus && (
          <div className="oracle-status-alert">
            <strong>Status:</strong> {oracleStatus}
          </div>
        )}

        <div className="oracle-actions">
          <button 
            type="button" 
            onClick={handleLivePriceCheck} 
            disabled={checkingPrice || resolveMutation.isPending || !!market.resolution}
            className="oracle-btn check-btn"
          >
            {checkingPrice ? "Poller Querying..." : "Query Live Oracle Feed (BTC)"}
          </button>
          
          {!market.resolution && (
            <div className="simulation-actions">
              <span>Force Resolve (Simulate Oracle):</span>
              <button 
                type="button" 
                onClick={() => handleSimulateResolve("Yes")} 
                disabled={resolveMutation.isPending}
                className="oracle-btn yes-btn"
              >
                Resolve YES
              </button>
              <button 
                type="button" 
                onClick={() => handleSimulateResolve("No")} 
                disabled={resolveMutation.isPending}
                className="oracle-btn no-btn"
              >
                Resolve NO
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="orderbooks-container">
        <OrderbookCard title="Yes orderbook" bids={yesBids} asks={yesAsks} />
        <OrderbookCard title="No orderbook" bids={noBids} asks={noAsks} />
      </div>
    </div>
  );
}
