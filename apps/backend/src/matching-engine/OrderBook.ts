import type { MatchingOrder } from "./types";

export class OrderBook {
  public yesBids: MatchingOrder[] = []; // Buy Yes (ordered price DESC)
  public yesAsks: MatchingOrder[] = []; // Sell Yes (ordered price ASC)
  public noBids: MatchingOrder[] = [];  // Buy No (ordered price DESC)
  public noAsks: MatchingOrder[] = [];  // Sell No (ordered price ASC)

  constructor(openOrders: MatchingOrder[]) {
    for (const order of openOrders) {
      if (order.status !== "open" && order.status !== "partially_filled") continue;
      if (order.remainingQty <= 0) continue;

      if (order.outcome === "Yes") {
        if (order.side === "buy") {
          this.yesBids.push(order);
        } else {
          this.yesAsks.push(order);
        }
      } else {
        if (order.side === "buy") {
          this.noBids.push(order);
        } else {
          this.noAsks.push(order);
        }
      }
    }

    // Bids sorted DESC (highest price first)
    this.yesBids.sort((a, b) => b.price - a.price);
    this.noBids.sort((a, b) => b.price - a.price);

    // Asks sorted ASC (lowest price first)
    this.yesAsks.sort((a, b) => a.price - b.price);
    this.noAsks.sort((a, b) => a.price - b.price);
  }
}
