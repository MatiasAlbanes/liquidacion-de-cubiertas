export type PriceRoundStep = 1 | 100 | 500 | 1000;

export const ALLOWED_ROUND_STEPS: readonly PriceRoundStep[] = [1, 100, 500, 1000];

export function calculateAdjustedPrice(
  currentPrice: number,
  percentage: number,
  roundTo: PriceRoundStep = 1000
): number {
  const raw = currentPrice * (1 + percentage / 100);
  const step = ALLOWED_ROUND_STEPS.includes(roundTo) ? roundTo : 1000;
  const rounded = step > 1 ? Math.round(raw / step) * step : Math.round(raw);
  return Math.max(step > 1 ? step : 1, rounded);
}

export function isValidAdjustmentPercentage(value: number): boolean {
  return Number.isFinite(value) && value !== 0 && value > -90 && value <= 500;
}
