import { useState } from "react";
import type { Market } from "../types";
import { useSplitPosition, useMergePosition } from "../hooks/useUserData";

interface SplitMergeProps {
  markets?: Market[];
  market?: Market;
  token: string;
  onActionComplete: () => void;
}

export function SplitMerge({ markets = [], market, token, onActionComplete }: SplitMergeProps) {
  const [marketId, setMarketId] = useState<string>(market?.id || "");
  const [amount, setAmount] = useState<string>("10");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");

  const splitMutation = useSplitPosition();
  const mergeMutation = useMergePosition();

  const selectedMarketId = market?.id || marketId;
  const selectedMarketTitle = market?.title || markets.find((item) => item.id === selectedMarketId)?.title;

  const runAction = async (action: "split" | "merge") => {
    if (!selectedMarketId) {
      setError("Select a market first.");
      return;
    }

    const parsedAmount = Math.floor(Number(amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setError("Enter a valid quantity.");
      return;
    }

    setError("");
    setSuccess("");

    const mutation = action === "split" ? splitMutation : mergeMutation;

    mutation.mutate(
      {
        token,
        data: {
          marketId: selectedMarketId,
          amount: parsedAmount,
        },
      },
      {
        onSuccess: () => {
          setSuccess(action === "split" ? "Split completed successfully!" : "Merge completed successfully!");
          onActionComplete();
        },
        onError: (err: any) => {
          setError(err.message || `${action} failed`);
        },
      }
    );
  };

  const loading = splitMutation.isPending || mergeMutation.isPending;

  return (
    <section className="trade-card split-merge-section">
      <div className="trade-card-header">
        <div>
          <span>Market actions</span>
          <h3>Split / Merge</h3>
        </div>
        <span>{selectedMarketTitle || "Select market"}</span>
      </div>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      {!market && (
        <div className="form-group">
          <label>Market</label>
          <select value={marketId} onChange={(e) => setMarketId(e.target.value)} disabled={loading}>
            <option value="">Select a market</option>
            {markets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label>Quantity</label>
        <input
          type="number"
          min="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="split-merge-actions">
        <button type="button" onClick={() => runAction("split")} disabled={loading || !token}>
          {splitMutation.isPending ? "Splitting..." : "Split"}
        </button>
        <button type="button" onClick={() => runAction("merge")} disabled={loading || !token}>
          {mergeMutation.isPending ? "Merging..." : "Merge"}
        </button>
      </div>
    </section>
  );
}
