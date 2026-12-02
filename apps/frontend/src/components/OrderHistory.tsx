import { useOrderHistory } from "../hooks/useUserData";
import type { Market } from "../types";

interface OrderHistoryProps {
  token: string;
  markets: Market[];
}

export function OrderHistory({ token, markets }: OrderHistoryProps) {
  const { data: history = [], isLoading, refetch } = useOrderHistory(token);
  const marketTitleById = new Map(markets.map((market) => [market.id, market.title]));

  const formatPrice = (price: number) => {
    if (price === 0) return "-";
    return `$${(price / 100).toFixed(2)}`;
  };

  const getOrderTypeClass = (orderType: string) => {
    switch (orderType.toLowerCase()) {
      case "buy":
        return "buy";
      case "sell":
        return "sell";
      case "split":
        return "split";
      case "merge":
        return "merge";
      default:
        return "";
    }
  };

  if (isLoading) {
    return <div className="history-section">Loading order history...</div>;
  }

  return (
    <div className="history-section">
      <h3>Order History</h3>
      {history.length === 0 ? (
        <p>No order history yet</p>
      ) : (
        <table className="history-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Market</th>
              <th>Price</th>
              <th>Quantity (Shares)</th>
            </tr>
          </thead>
          <tbody>
            {history.map((order: any) => (
              <tr key={order.id}>
                <td className={getOrderTypeClass(order.orderType)}>{order.orderType}</td>
                <td className="market-cell">
                  <span className="market-title">{marketTitleById.get(order.marketId) || "Unknown market"}</span>
                  <span className="market-id">{order.marketId}</span>
                </td>
                <td>{formatPrice(order.price)}</td>
                <td>{order.qty}</td>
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