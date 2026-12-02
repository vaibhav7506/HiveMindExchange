/**
 * LMSR cost function implementation using a stable log-sum-exp method to prevent overflow.
 * C = b * ln(e^(qYes/b) + e^(qNo/b))
 */
export function lmsrCost(qYes: number, qNo: number, b: number): number {
  const x = qYes / b;
  const y = qNo / b;
  const max = Math.max(x, y);
  return b * (max + Math.log(Math.exp(x - max) + Math.exp(y - max)));
}

/**
 * Calculates the cost to buy a quantity of YES or NO shares.
 */
export function calculateBuyCost(
  side: "yes" | "no",
  qty: number,
  qYes: number,
  qNo: number,
  b: number
): number {
  const currentCost = lmsrCost(qYes, qNo, b);
  const nextCost = side === "yes"
    ? lmsrCost(qYes + qty, qNo, b)
    : lmsrCost(qYes, qNo + qty, b);
  return Math.round(nextCost - currentCost);
}

/**
 * Calculates the revenue received by selling a quantity of YES or NO shares back to the AMM.
 */
export function calculateSellRevenue(
  side: "yes" | "no",
  qty: number,
  qYes: number,
  qNo: number,
  b: number
): number {
  const currentCost = lmsrCost(qYes, qNo, b);
  const nextCost = side === "yes"
    ? lmsrCost(qYes - qty, qNo, b)
    : lmsrCost(qYes, qNo - qty, b);
  return Math.round(currentCost - nextCost);
}
