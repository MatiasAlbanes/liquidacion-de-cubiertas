import { describe, expect, it } from 'vitest';
import { calculateAdjustedPrice, isValidAdjustmentPercentage } from '../utils/priceAdjustment';

describe('calculateAdjustedPrice', () => {
  it('increases price by percentage and rounds to nearest 1000 by default', () => {
    expect(calculateAdjustedPrice(87000, 10, 1000)).toBe(96000);
    expect(calculateAdjustedPrice(70000, 10, 1000)).toBe(77000);
    expect(calculateAdjustedPrice(73000, 15, 1000)).toBe(84000);
  });

  it('supports discounts and finer rounding steps', () => {
    expect(calculateAdjustedPrice(90000, -10, 500)).toBe(81000);
    expect(calculateAdjustedPrice(87000, 5, 500)).toBe(91500);
    expect(calculateAdjustedPrice(87000, 5, 100)).toBe(91400);
    expect(calculateAdjustedPrice(87000, 5, 1)).toBe(91350);
  });

  it('never drops below the minimum positive step', () => {
    expect(calculateAdjustedPrice(500, -85, 1000)).toBe(1000);
    expect(calculateAdjustedPrice(10, -85, 1)).toBe(2);
  });
});

describe('isValidAdjustmentPercentage', () => {
  it('validates allowed percentage bounds', () => {
    expect(isValidAdjustmentPercentage(10)).toBe(true);
    expect(isValidAdjustmentPercentage(-15.5)).toBe(true);
    expect(isValidAdjustmentPercentage(0)).toBe(false);
    expect(isValidAdjustmentPercentage(-90)).toBe(false);
    expect(isValidAdjustmentPercentage(501)).toBe(false);
    expect(isValidAdjustmentPercentage(Number.NaN)).toBe(false);
  });
});
