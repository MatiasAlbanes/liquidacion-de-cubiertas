import { describe, expect, it } from 'vitest';
import { reconcileCartWithInventory } from '../utils/cartValidation';
import type { StoredCartItem, TireProduct } from '../types/catalog';

const SAMPLE_PRODUCTS: TireProduct[] = [
  {
    id: 'mich-185',
    brand: 'Michelin',
    model: 'Energy XM2+',
    size: '185/65 R15',
    rim: 'R15',
    category: 'Auto',
    price: 85000,
    stock: 2,
    active: true,
  },
  {
    id: 'pir-195',
    brand: 'Pirelli',
    model: 'Cinturato P1',
    size: '195/55 R16',
    rim: 'R16',
    category: 'Auto',
    price: 115000,
    stock: 5,
    active: true,
  },
  {
    id: 'cont-out',
    brand: 'Continental',
    model: 'PowerContact 2',
    size: '195/55 R15',
    rim: 'R15',
    category: 'Auto',
    price: 94000,
    stock: 0,
    active: true,
  },
];

describe('reconcileCartWithInventory', () => {
  it('clamps requested quantity when live stock decreases and updates totals', () => {
    const cart: StoredCartItem[] = [
      {
        productId: 'mich-185',
        quantity: 4, // exceeds current stock of 2
        brand: 'Michelin',
        model: 'Energy XM2+',
        size: '185/65 R15',
        unitPrice: 85000,
        addedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = reconcileCartWithInventory(cart, SAMPLE_PRODUCTS);
    expect(result.hasBlockingOutOfStock).toBe(false);
    expect(result.totalUnits).toBe(2);
    expect(result.grandTotal).toBe(170000);
    expect(result.nextItems[0].quantity).toBe(2);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].type).toBe('stock_adjusted');
  });

  it('flags out-of-stock products as blocking and excludes them from totals', () => {
    const cart: StoredCartItem[] = [
      {
        productId: 'mich-185',
        quantity: 2,
        brand: 'Michelin',
        model: 'Energy XM2+',
        size: '185/65 R15',
        unitPrice: 85000,
        addedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        productId: 'cont-out',
        quantity: 2,
        brand: 'Continental',
        model: 'PowerContact 2',
        size: '195/55 R15',
        unitPrice: 94000,
        addedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = reconcileCartWithInventory(cart, SAMPLE_PRODUCTS);
    expect(result.hasBlockingOutOfStock).toBe(true);
    expect(result.totalUnits).toBe(2);
    expect(result.grandTotal).toBe(170000);
    expect(result.issues.some((i) => i.type === 'out_of_stock')).toBe(true);
  });

  it('detects unit price changes before WhatsApp checkout and refreshes subtotal', () => {
    const cart: StoredCartItem[] = [
      {
        productId: 'pir-195',
        quantity: 2,
        brand: 'Pirelli',
        model: 'Cinturato P1',
        size: '195/55 R16',
        unitPrice: 110000, // old price; live inventory is now 115000
        addedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = reconcileCartWithInventory(cart, SAMPLE_PRODUCTS);
    expect(result.hasBlockingOutOfStock).toBe(false);
    expect(result.grandTotal).toBe(230000);
    expect(result.nextItems[0].unitPrice).toBe(115000);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].type).toBe('price_changed');
  });
});
