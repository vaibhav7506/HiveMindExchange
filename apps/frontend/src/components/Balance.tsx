import { useState } from "react";
import { useBalance, useOnramp, useOfframp } from "../hooks/useUserData";

interface BalanceProps {
  token: string;
}

export function Balance({ token }: BalanceProps) {
  const { data: balance = 0, isLoading } = useBalance(token);
  const onrampMutation = useOnramp();
  const offrampMutation = useOfframp();

  const [amount, setAmount] = useState<string>("100");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");

  const handleOnramp = async () => {
    setError("");
    setSuccess("");
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    onrampMutation.mutate(
      { token, amount: parsedAmount },
      {
        onSuccess: () => {
          setSuccess(`Successfully added $${parsedAmount.toFixed(2)} to your balance!`);
        },
        onError: (err: any) => {
          setError(err.message || "Onramp failed");
        },
      }
    );
  };

  const handleOfframp = async () => {
    setError("");
    setSuccess("");
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    offrampMutation.mutate(
      { token, amount: parsedAmount },
      {
        onSuccess: () => {
          setSuccess(`Successfully withdrew $${parsedAmount.toFixed(2)} from your balance!`);
        },
        onError: (err: any) => {
          setError(err.message || "Offramp failed");
        },
      }
    );
  };

  const processing = onrampMutation.isPending || offrampMutation.isPending;

  return (
    <div className="balance-section">
      <h3>Balance Management</h3>
      <div className="balance-display">
        {isLoading ? (
          <span className="balance-amount">Loading...</span>
        ) : (
          <span className="balance-amount">${(balance / 100).toFixed(2)}</span>
        )}
      </div>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      <div className="balance-actions">
        <div className="form-group">
          <label>Amount ($):</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={processing}
          />
        </div>

        <div className="button-group">
          <button onClick={handleOnramp} disabled={processing || !token} className="btn btn-primary">
            {onrampMutation.isPending ? "Processing..." : "Deposit (Onramp)"}
          </button>
          <button onClick={handleOfframp} disabled={processing || !token} className="btn btn-secondary">
            {offrampMutation.isPending ? "Processing..." : "Withdraw (Offramp)"}
          </button>
        </div>
      </div>
    </div>
  );
}