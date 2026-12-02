import { OrderBook } from "./OrderBook";
import type { MatchingOrder, MatchingTrade, MatchResult } from "./types";

export class OrderMatcher {
  /**
   * Matches an incoming taker order against the existing order book.
   * Returns the list of resulting trades, maker orders to update, and the updated taker order.
   */
  public static match(takerOrder: MatchingOrder, book: OrderBook): MatchResult {
    const trades: MatchingTrade[] = [];
    const makerOrdersToUpdate: MatchingOrder[] = [];

    // Copy takerOrder to avoid direct mutations on the original input
    const taker = { ...takerOrder };
    const marketId = taker.marketId;

    if (taker.side === "buy") {
      if (taker.outcome === "Yes") {
        // Buy YES matches with:
        // 1. Sell YES (yesAsks): price_maker <= price_taker (Direct trade)
        // 2. Buy NO (noBids): price_maker + price_taker >= 100 => price_maker >= 100 - price_taker (Split trade)
        
        while (taker.remainingQty > 0) {
          let bestSellYes: MatchingOrder | null = null;
          if (book.yesAsks.length > 0) {
            const first = book.yesAsks[0]!;
            if (first.price <= taker.price) {
              bestSellYes = first;
            }
          }

          let bestBuyNo: MatchingOrder | null = null;
          if (book.noBids.length > 0) {
            const first = book.noBids[0]!;
            if (first.price >= 100 - taker.price) {
              bestBuyNo = first;
            }
          }

          if (!bestSellYes && !bestBuyNo) {
            break; // No matching makers
          }

          // Choose the maker with the lower effective YES price (best price for taker)
          let matchWithSellYes = false;
          if (bestSellYes && bestBuyNo) {
            const effYesPriceSellYes = bestSellYes.price;
            const effYesPriceBuyNo = 100 - bestBuyNo.price;

            if (effYesPriceSellYes < effYesPriceBuyNo) {
              matchWithSellYes = true;
            } else if (effYesPriceSellYes > effYesPriceBuyNo) {
              matchWithSellYes = false;
            } else {
              // Tie: default to Sell YES maker
              matchWithSellYes = true; 
            }
          } else if (bestSellYes) {
            matchWithSellYes = true;
          } else {
            matchWithSellYes = false;
          }

          if (matchWithSellYes) {
            const maker = book.yesAsks[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPrice = maker.price;
              
            trades.push({
              marketId,
              buyerId: taker.userId,
              sellerId: maker.userId,
              outcome: "Yes",
              price: matchPrice,
              qty: matchedQty,
              tradeType: "direct"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;
            
            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.yesAsks.shift();
            }
          } else {
            const maker = book.noBids[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPriceYes = 100 - maker.price;

            trades.push({
              marketId,
              buyerId: taker.userId, // Buyer of YES
              sellerId: null,
              outcome: "Yes",
              price: matchPriceYes,
              qty: matchedQty,
              tradeType: "split"
            });
            trades.push({
              marketId,
              buyerId: maker.userId, // Buyer of NO
              sellerId: null,
              outcome: "No",
              price: maker.price,
              qty: matchedQty,
              tradeType: "split"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.noBids.shift();
            }
          }
        }
      } else {
        // Buy NO matches with:
        // 1. Sell NO (noAsks): price_maker <= price_taker (Direct trade)
        // 2. Buy YES (yesBids): price_maker + price_taker >= 100 => price_maker >= 100 - price_taker (Split trade)
        
        while (taker.remainingQty > 0) {
          let bestSellNo: MatchingOrder | null = null;
          if (book.noAsks.length > 0) {
            const first = book.noAsks[0];
            if (first.price <= taker.price) {
              bestSellNo = first;
            }
          }

          let bestBuyYes: MatchingOrder | null = null;
          if (book.yesBids.length > 0) {
            const first = book.yesBids[0];
            if (first.price >= 100 - taker.price) {
              bestBuyYes = first;
            }
          }

          if (!bestSellNo && !bestBuyYes) {
            break;
          }

          // Choose the maker with the lower effective NO price
          let matchWithSellNo = false;
          if (bestSellNo && bestBuyYes) {
            const effNoPriceSellNo = bestSellNo.price;
            const effNoPriceBuyYes = 100 - bestBuyYes.price;

            if (effNoPriceSellNo < effNoPriceBuyYes) {
              matchWithSellNo = true;
            } else if (effNoPriceSellNo > effNoPriceBuyYes) {
              matchWithSellNo = false;
            } else {
              matchWithSellNo = true;
            }
          } else if (bestSellNo) {
            matchWithSellNo = true;
          } else {
            matchWithSellNo = false;
          }

          if (matchWithSellNo) {
            const maker = book.noAsks[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPrice = maker.price;

            trades.push({
              marketId,
              buyerId: taker.userId,
              sellerId: maker.userId,
              outcome: "No",
              price: matchPrice,
              qty: matchedQty,
              tradeType: "direct"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.noAsks.shift();
            }
          } else {
            const maker = book.yesBids[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPriceNo = 100 - maker.price;

            trades.push({
              marketId,
              buyerId: taker.userId, // Buyer of NO
              sellerId: null,
              outcome: "No",
              price: matchPriceNo,
              qty: matchedQty,
              tradeType: "split"
            });
            trades.push({
              marketId,
              buyerId: maker.userId, // Buyer of YES
              sellerId: null,
              outcome: "Yes",
              price: maker.price,
              qty: matchedQty,
              tradeType: "split"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.yesBids.shift();
            }
          }
        }
      }
    } else {
      // Sell side matching
      if (taker.outcome === "Yes") {
        // Sell YES matches with:
        // 1. Buy YES (yesBids): price_maker >= price_taker (Direct trade)
        // 2. Sell NO (noAsks): price_maker + price_taker <= 100 => price_maker <= 100 - price_taker (Merge trade)
        
        while (taker.remainingQty > 0) {
          let bestBuyYes: MatchingOrder | null = null;
          if (book.yesBids.length > 0) {
            const first = book.yesBids[0];
            if (first.price >= taker.price) {
              bestBuyYes = first;
            }
          }

          let bestSellNo: MatchingOrder | null = null;
          if (book.noAsks.length > 0) {
            const first = book.noAsks[0];
            if (first.price <= 100 - taker.price) {
              bestSellNo = first;
            }
          }

          if (!bestBuyYes && !bestSellNo) {
            break;
          }

          // Choose the maker with the HIGHEST effective YES price
          let matchWithBuyYes = false;
          if (bestBuyYes && bestSellNo) {
            const effYesPriceBuyYes = bestBuyYes.price;
            const effYesPriceSellNo = 100 - bestSellNo.price;

            if (effYesPriceBuyYes > effYesPriceSellNo) {
              matchWithBuyYes = true;
            } else if (effYesPriceBuyYes < effYesPriceSellNo) {
              matchWithBuyYes = false;
            } else {
              matchWithBuyYes = true;
            }
          } else if (bestBuyYes) {
            matchWithBuyYes = true;
          } else {
            matchWithBuyYes = false;
          }

          if (matchWithBuyYes) {
            const maker = book.yesBids[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPrice = maker.price;

            trades.push({
              marketId,
              buyerId: maker.userId,
              sellerId: taker.userId,
              outcome: "Yes",
              price: matchPrice,
              qty: matchedQty,
              tradeType: "direct"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.yesBids.shift();
            }
          } else {
            const maker = book.noAsks[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPriceYes = 100 - maker.price;

            trades.push({
              marketId,
              buyerId: null,
              sellerId: taker.userId, // Seller of YES
              outcome: "Yes",
              price: matchPriceYes,
              qty: matchedQty,
              tradeType: "merge"
            });
            trades.push({
              marketId,
              buyerId: null,
              sellerId: maker.userId, // Seller of NO
              outcome: "No",
              price: maker.price,
              qty: matchedQty,
              tradeType: "merge"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.noAsks.shift();
            }
          }
        }
      } else {
        // Sell NO matches with:
        // 1. Buy NO (noBids): price_maker >= price_taker (Direct trade)
        // 2. Sell YES (yesAsks): price_maker + price_taker <= 100 => price_maker <= 100 - price_taker (Merge trade)
        
        while (taker.remainingQty > 0) {
          let bestBuyNo: MatchingOrder | null = null;
          if (book.noBids.length > 0) {
            const first = book.noBids[0];
            if (first.price >= taker.price) {
              bestBuyNo = first;
            }
          }

          let bestSellYes: MatchingOrder | null = null;
          if (book.yesAsks.length > 0) {
            const first = book.yesAsks[0];
            if (first.price <= 100 - taker.price) {
              bestSellYes = first;
            }
          }

          if (!bestBuyNo && !bestSellYes) {
            break;
          }

          // Choose the maker with the HIGHEST effective NO price
          let matchWithBuyNo = false;
          if (bestBuyNo && bestSellYes) {
            const effNoPriceBuyNo = bestBuyNo.price;
            const effNoPriceSellYes = 100 - bestSellYes.price;

            if (effNoPriceBuyNo > effNoPriceSellYes) {
              matchWithBuyNo = true;
            } else if (effNoPriceBuyNo < effNoPriceSellYes) {
              matchWithBuyNo = false;
            } else {
              matchWithBuyNo = true;
            }
          } else if (bestBuyNo) {
            matchWithBuyNo = true;
          } else {
            matchWithBuyNo = false;
          }

          if (matchWithBuyNo) {
            const maker = book.noBids[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPrice = maker.price;

            trades.push({
              marketId,
              buyerId: maker.userId,
              sellerId: taker.userId,
              outcome: "No",
              price: matchPrice,
              qty: matchedQty,
              tradeType: "direct"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.noBids.shift();
            }
          } else {
            const maker = book.yesAsks[0];
            const matchedQty = Math.min(taker.remainingQty, maker.remainingQty);
            const matchPriceNo = 100 - maker.price;

            trades.push({
              marketId,
              buyerId: null,
              sellerId: taker.userId, // Seller of NO
              outcome: "No",
              price: matchPriceNo,
              qty: matchedQty,
              tradeType: "merge"
            });
            trades.push({
              marketId,
              buyerId: null,
              sellerId: maker.userId, // Seller of YES
              outcome: "Yes",
              price: maker.price,
              qty: matchedQty,
              tradeType: "merge"
            });

            taker.remainingQty -= matchedQty;
            maker.remainingQty -= matchedQty;

            maker.status = maker.remainingQty === 0 ? "filled" : "partially_filled";
            makerOrdersToUpdate.push(maker);

            if (maker.remainingQty === 0) {
              book.yesAsks.shift();
            }
          }
        }
      }
    }

    // Set taker order final status
    if (taker.remainingQty === 0) {
      taker.status = "filled";
    } else if (taker.remainingQty < taker.qty) {
      taker.status = "partially_filled";
    } else {
      taker.status = "open";
    }

    return {
      trades,
      makerOrdersToUpdate,
      takerOrder: taker
    };
  }
}
