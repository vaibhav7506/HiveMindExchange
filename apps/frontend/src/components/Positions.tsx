import { usePositions } from "../hooks/useUserData";
import type { Market } from "../types";

interface PositionsProps {
  token: string;
  markets: Market[];
}

export function Positions({ token, markets }: PositionsProps) {
  const { data: positions = [], isLoading, refetch } = usePositions(token);
  const marketTitleById = new Map(markets.map((market) => [market.id, market.title]));

  if (isLoading) {
    return <div className="positions-section">Loading positions...</div>;
  }

  return (
    <div className="positions-section">
      <h3>Your Positions</h3>
      {positions.length === 0 ? (
        <p>No positions yet</p>
      ) : (
        <table className="positions-table">
          <thead>
            <tr>
              <th>Market</th>
              <th>Outcome Type</th>
              <th>Quantity (Shares)</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((position: any) => (
              <tr key={position.id}>
                <td className="market-cell">
                  <span className="market-title">{marketTitleById.get(position.marketId) || "Unknown market"}</span>
                  <span className="market-id">{position.marketId}</span>
                </td>
                <td className={position.type.toLowerCase()}>{position.type}</td>
                <td>{position.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button onClick={() => refetch()} className="refresh-button">
        Refresh
      </button>
    </div>
  );
}