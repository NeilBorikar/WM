/**
 * Exact monetary helpers using integer paise to prevent IEEE-754 float drift
 * (e.g., 0.1 + 0.2 !== 0.3).
 */

export function rupeesToPaise(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }
  return Math.round(num * 100);
}

export function paiseToRupees(paise) {
  const num = Number(paise) || 0;
  return Number((num / 100).toFixed(2));
}

export function roundRupees(amount) {
  return paiseToRupees(rupeesToPaise(amount));
}
