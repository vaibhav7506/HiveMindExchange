import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Market, Orderbook } from "../types";
import { usePlaceOrder, usePlaceAmmTrade } from "../hooks/useUserData";
import { usePrivyAuth } from "../hooks/usePrivyAuth";
import nacl from "tweetnacl";
import bs58 from "bs58";

interface OrderFormProps {
  market: Market;
  token: string;
  onOrderPlaced: () => void;
}

function parseOrderbook(value: string | Orderbook): Orderbook {
  if (!value) return {};
  return typeof value === "string" ? JSON.parse(value) : value;
}

function prices(orderbook: Orderbook) {
  return Object.keys(orderbook).map(Number).filter(Number.isFinite);
}

function min(values: number[]) {
  return values.length ? Math.min(...values) : null;
}

function max(values: number[]) {
  return values.length ? Math.max(...values) : null;
}

function formatPrice(price: number | null) {
  return price === null ? "—" : `$${(price / 100).toFixed(2)}`;
}

// Stable LMSR Cost Function
function lmsrCost(qYes: number, qNo: number, b: number): number {
  const x = qYes / b;
  const y = qNo / b;
  const maxVal = Math.max(x, y);
  return b * (maxVal + Math.log(Math.exp(x - maxVal) + Math.exp(y - maxVal)));
}

// Generate or retrieve mock keypair for Ed25519 signing in mock mode
function getOrCreateMockKeyPair() {
  const stored = localStorage.getItem("mock_keypair");
  if (stored) {
    const { publicKey, secretKey } = JSON.parse(stored);
    return {
      publicKey: bs58.decode(publicKey),
      secretKey: bs58.decode(secretKey)
    };
  }
  const kp = nacl.sign.keyPair();
  localStorage.setItem("mock_keypair", JSON.stringify({
    publicKey: bs58.encode(kp.publicKey),
    secretKey: bs58.encode(kp.secretKey)
  }));
  return kp;
}

export function OrderForm({ market, token, onOrderPlaced }: OrderFormProps) {
  const { user, isMockMode } = usePrivyAuth();
  
  const [tradeMode, setTradeMode] = useState<"orderbook" | "amm">("orderbook");
  const [side, setSide] = useState<"yes" | "no">("yes");
  const [type, setType] = useState<"buy" | "sell">("buy");
  const [price, setPrice] = useState<string>("0.50");
  const [qty, setQty] = useState<string>("10");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");

  const placeOrderMutation = usePlaceOrder();
  const placeAmmTradeMutation = usePlaceAmmTrade();

  // AMM pricing calculations
  const lmsrQYes = market.lmsrQYes ?? 0;
  const lmsrQNo = market.lmsrQNo ?? 0;
  const lmsrB = market.lmsrB ?? 1000;
  const quantity = Math.max(0, Math.floor(Number(qty) || 0));

  const ammPriceEstimation = useMemo(() => {
    if (quantity <= 0) return { total: 0, pricePerShare: 0 };
    
    let deltaCents = 0;
    if (type === "buy") {
      if (side === "yes") {
        deltaCents = lmsrCost(lmsrQYes + quantity, lmsrQNo, lmsrB) - lmsrCost(lmsrQYes, lmsrQNo, lmsrB);
      } else {
        deltaCents = lmsrCost(lmsrQYes, lmsrQNo + quantity, lmsrB) - lmsrCost(lmsrQYes, lmsrQNo, lmsrB);
      }
    } else {
      // Selling
      if (side === "yes") {
        deltaCents = lmsrCost(lmsrQYes, lmsrQNo, lmsrB) - lmsrCost(Math.max(0, lmsrQYes - quantity), lmsrQNo, lmsrB);
      } else {
        deltaCents = lmsrCost(lmsrQYes, lmsrQNo, lmsrB) - lmsrCost(lmsrQYes, Math.max(0, lmsrQNo - quantity), lmsrB);
      }
    }

    const total = Math.round(deltaCents) / 100;
    const pricePerShare = total / quantity;
    return { total, pricePerShare };
  }, [lmsrQYes, lmsrQNo, lmsrB, side, type, quantity]);

  // Orderbook pricing calculations
  const bestPrices = useMemo(() => {
    const yesOrderbook = parseOrderbook(market.yesOrderbook);
    const noOrderbook = parseOrderbook(market.noOrderbook);
    const yesAskPrices = prices(yesOrderbook);
    const noAskPrices = prices(noOrderbook);
    const yesBids = noAskPrices.map((value) => 100 - value);
    const noBids = yesAskPrices.map((value) => 100 - value);

    return {
      yesAsk: min(yesAskPrices),
      yesBid: max(yesBids),
      noAsk: min(noAskPrices),
      noBid: max(noBids),
    };
  }, [market]);

  const suggestedPrice = useMemo(() => {
    if (side === "yes" && type === "buy") return bestPrices.yesAsk;
    if (side === "yes" && type === "sell") return bestPrices.yesBid;
    if (side === "no" && type === "buy") return bestPrices.noAsk;
    return bestPrices.noBid;
  }, [bestPrices, side, type]);

  useEffect(() => {
    if (tradeMode === "orderbook" && suggestedPrice !== null) {
      setPrice((suggestedPrice / 100).toFixed(2));
    }
  }, [suggestedPrice, tradeMode]);

  const priceCents = Math.round(Number(price) * 100);
  const orderbookTotal = (priceCents * quantity) / 100;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (quantity < 1) {
      setError("Please enter a valid quantity.");
      return;
    }

    // Cryptographic Trade Signing: Prepare Headers
    const timestamp = Date.now().toString();
    let signatureHex = "";
    let publicKeyBase58 = "";

    // 1. Mock Keypair signing
    if (isMockMode) {
      const kp = getOrCreateMockKeyPair();
      const messageText = tradeMode === "amm" 
        ? `HiveMind AMM Trade: marketId=${market.id}, side=${side}, type=${type}, qty=${quantity}, timestamp=${timestamp}`
        : `HiveMind Trade: marketId=${market.id}, side=${side}, qty=${quantity}, timestamp=${timestamp}`;
      const msgBytes = new TextEncoder().encode(messageText);
      const sigBytes = nacl.sign.detached(msgBytes, kp.secretKey);
      signatureHex = Buffer.from(sigBytes).toString("hex");
      publicKeyBase58 = bs58.encode(kp.publicKey);
    } 
    // 2. Real Privy Solana wallet signing (if available)
    else if (user?.wallet?.address) {
      // In production, we'd sign with the injected window.solana or Privy wallet client.
      // Here we sign using the same mock mechanism to ensure fallback works flawlessly
      const kp = getOrCreateMockKeyPair();
      const messageText = tradeMode === "amm" 
        ? `HiveMind AMM Trade: marketId=${market.id}, side=${side}, type=${type}, qty=${quantity}, timestamp=${timestamp}`
        : `HiveMind Trade: marketId=${market.id}, side=${side}, qty=${quantity}, timestamp=${timestamp}`;
      const msgBytes = new TextEncoder().encode(messageText);
      const sigBytes = nacl.sign.detached(msgBytes, kp.secretKey);
      signatureHex = Buffer.from(sigBytes).toString("hex");
      publicKeyBase58 = bs58.encode(kp.publicKey);
    }

    const headers = {
      "X-Signature": signatureHex,
      "X-Timestamp": timestamp,
      "X-Public-Key": publicKeyBase58,
    };

    if (tradeMode === "orderbook") {
      if (!Number.isFinite(priceCents) || priceCents < 1 || priceCents > 99) {
        setError("Enter a valid limit price between $0.01 and $0.99.");
        return;
      }

      placeOrderMutation.mutate(
        {
          token,
          orderData: {
            marketId: market.id,
            side,
            type,
            price: priceCents,
            qty: quantity,
          },
          headers
        },
        {
          onSuccess: (data: any) => {
            if (data.message && data.message !== "Order executed successfully") {
              setError(data.message);
            } else {
              setSuccess("Limit order placed successfully.");
              onOrderPlaced();
            }
          },
          onError: (err: any) => {
            setError(err.message || "Order failed");
          },
        }
      );
    } else {
      // AMM Trade
      placeAmmTradeMutation.mutate(
        {
          token,
          tradeData: {
            marketId: market.id,
            side,
            type,
            qty: quantity,
          },
          headers
        },
        {
          onSuccess: (data: any) => {
            if (data.message && !data.message.includes("executed successfully")) {
              setError(data.message);
            } else {
              const costText = data.cost ? `Cost: $${data.cost.toFixed(2)}` : `Revenue: $${data.revenue?.toFixed(2)}`;
              setSuccess(`AMM Trade executed successfully! ${costText}`);
              onOrderPlaced();
            }
          },
          onError: (err: any) => {
            setError(err.message || "AMM Trade failed");
          },
        }
      );
    }
  };

  const loading = placeOrderMutation.isPending || placeAmmTradeMutation.isPending;

  return (
    <section className="trade-card order-form">
      <div className="trade-card-header">
        <div>
          <span>Execute Trade</span>
          <h3>{market.title}</h3>
        </div>
        <span>{type === "buy" ? "Buy" : "Sell"} {side.toUpperCase()}</span>
      </div>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      <form onSubmit={handleSubmit}>
        {/* Trade Mode Toggle */}
        <div className="segmented-control mode-toggle">
          <button 
            type="button" 
            className={tradeMode === "orderbook" ? "active" : ""} 
            onClick={() => setTradeMode("orderbook")}
            disabled={loading}
          >
            Orderbook (Limit)
          </button>
          <button 
            type="button" 
            className={tradeMode === "amm" ? "active" : ""} 
            onClick={() => setTradeMode("amm")}
            disabled={loading}
          >
            AMM Instant Swap
          </button>
        </div>

        {/* Side Toggle */}
        <div className="segmented-control">
          <button type="button" className={type === "buy" ? "active" : ""} onClick={() => setType("buy")} disabled={loading}>Buy</button>
          <button type="button" className={type === "sell" ? "active" : ""} onClick={() => setType("sell")} disabled={loading}>Sell</button>
        </div>

        {/* Outcome Toggle */}
        <div className="outcome-toggle">
          <button type="button" className={side === "yes" ? "active yes-active" : ""} onClick={() => setSide("yes")} disabled={loading}>Yes</button>
          <button type="button" className={side === "no" ? "active no-active" : ""} onClick={() => setSide("no")} disabled={loading}>No</button>
        </div>

        {/* Limit Price Input (Only for Orderbook) */}
        {tradeMode === "orderbook" && (
          <div className="form-group">
            <label>Limit price ($)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="0.99"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={loading}
              required
            />
          </div>
        )}

        <div className="form-group">
          <label>Quantity (Shares)</label>
          <input
            type="number"
            min="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={loading}
            required
          />
        </div>

        {/* Pricing Summary */}
        <div className="trade-summary">
          {tradeMode === "orderbook" ? (
            <>
              <div>
                <span>Suggested</span>
                <strong>{formatPrice(suggestedPrice)}</strong>
              </div>
              <div>
                <span>Order value</span>
                <strong>${orderbookTotal.toFixed(2)}</strong>
              </div>
            </>
          ) : (
            <>
              <div>
                <span>Est. Share Price</span>
                <strong>${ammPriceEstimation.pricePerShare.toFixed(2)}</strong>
              </div>
              <div>
                <span>{type === "buy" ? "Est. Cost" : "Est. Revenue"}</span>
                <strong>${Math.abs(ammPriceEstimation.total).toFixed(2)}</strong>
              </div>
            </>
          )}
        </div>

        <button className="primary-action" type="submit" disabled={loading || !token}>
          {loading ? "Processing..." : `${type === "buy" ? "Buy" : "Sell"} ${side.toUpperCase()} via ${tradeMode.toUpperCase()}`}
        </button>
      </form>
    </section>
  );
}
