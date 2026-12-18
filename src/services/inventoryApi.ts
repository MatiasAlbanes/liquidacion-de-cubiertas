import type {
  CartValidationIssue,
  SaleRecord,
  StoredCartItem,
  TireProduct,
} from '../types/catalog';
import { reconcileCartWithInventory } from '../utils/cartValidation';
import {
  calculateAdjustedPrice,
  isValidAdjustmentPercentage,
  type PriceRoundStep,
} from '../utils/priceAdjustment';
import { FALLBACK_PRODUCTS, FALLBACK_SALES } from '../data/fallbackSeed';

const LOCAL_PRODUCTS_KEY = 'lc_fallback_products_v2';
const LOCAL_SALES_KEY = 'lc_fallback_sales_v1';
const CHANNEL_NAME = 'lc_inventory_sync';

export interface ProductsResponse {
  updatedAt: string;
  products: TireProduct[];
  source: 'api' | 'local';
}

export interface ValidateCartResponse {
  ok: boolean;
  hasBlockingOutOfStock: boolean;
  issues: CartValidationIssue[];
  products: TireProduct[];
  updatedAt: string;
}

export interface AdminOverviewResponse {
  updatedAt: string;
  products: TireProduct[];
  sales: SaleRecord[];
}

function getLocalProducts(): TireProduct[] {
  try {
    const raw = localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const seeded = FALLBACK_PRODUCTS.map((p) => ({ ...p }));
  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(seeded));
  } catch {
    // ignore
  }
  return seeded;
}

function saveLocalProducts(products: TireProduct[]): void {
  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(products));
  } catch {
    // ignore
  }
}

function getLocalSales(): SaleRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SALES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return FALLBACK_SALES.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) }));
}

function saveLocalSales(sales: SaleRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SALES_KEY, JSON.stringify(sales));
  } catch {
    // ignore
  }
}

export function broadcastInventoryChange(): void {
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'INVENTORY_UPDATED', at: Date.now() });
      ch.close();
    } catch {
      // ignore
    }
  }
}

export function subscribeInventoryBroadcast(onChange: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (event) => {
      if (event.data?.type === 'INVENTORY_UPDATED') {
        onChange();
      }
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

const ADMIN_PIN_SHA256 =
  '325a5d1c7b26344cd7cf7a134bf36e16ec56cd35d0f007dca0c146e95003b6fc';

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function assertLocalAdminPin(pin: string): Promise<void> {
  const hash = await sha256Hex(pin);
  if (hash !== ADMIN_PIN_SHA256) {
    throw new Error('Clave incorrecta.');
  }
}

class ApiUnavailableError extends Error {
  constructor() {
    super('API_UNAVAILABLE');
  }
}

function isApiOfflineError(err: unknown): boolean {
  return err instanceof TypeError || err instanceof ApiUnavailableError;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiUnavailableError();
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Error ${response.status}`);
  }
  return data as T;
}

export const inventoryApi = {
  async fetchProducts(): Promise<ProductsResponse> {
    try {
      const data = await fetchJson<{ updatedAt: string; products: TireProduct[] }>(
        '/api/products',
        { cache: 'no-store' }
      );
      return { ...data, source: 'api' };
    } catch {
      return {
        updatedAt: new Date().toISOString(),
        products: getLocalProducts().filter((p) => p.active !== false),
        source: 'local',
      };
    }
  },

  async validateCart(items: StoredCartItem[]): Promise<ValidateCartResponse> {
    try {
      const data = await fetchJson<ValidateCartResponse>('/api/cart/validate', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            brand: i.brand,
            size: i.size,
          })),
        }),
      });
      return data;
    } catch {
      const products = getLocalProducts().filter((p) => p.active !== false);
      const result = reconcileCartWithInventory(items, products);
      return {
        ok: result.issues.length === 0,
        hasBlockingOutOfStock: result.hasBlockingOutOfStock,
        issues: result.issues,
        products,
        updatedAt: new Date().toISOString(),
      };
    }
  },

  async authenticateAdmin(pin: string): Promise<boolean> {
    try {
      await fetchJson<{ authenticated: boolean }>('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
      return true;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        return true;
      }
      throw err;
    }
  },

  async fetchAdminOverview(pin: string): Promise<AdminOverviewResponse> {
    try {
      return await fetchJson<AdminOverviewResponse>('/api/admin/overview', {
        headers: { 'x-admin-pin': pin },
        cache: 'no-store',
      });
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        return {
          updatedAt: new Date().toISOString(),
          products: getLocalProducts(),
          sales: getLocalSales(),
        };
      }
      throw err;
    }
  },

  async updateProduct(
    pin: string,
    id: string,
    patch: Partial<Pick<TireProduct, 'stock' | 'price' | 'brand' | 'model' | 'size' | 'notes' | 'active'>>
  ): Promise<TireProduct> {
    try {
      const data = await fetchJson<{ product: TireProduct }>(`/api/admin/products/${id}`, {
        method: 'PATCH',
        headers: { 'x-admin-pin': pin },
        body: JSON.stringify(patch),
      });
      broadcastInventoryChange();
      return data.product;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        const products = getLocalProducts();
        const target = products.find((p) => p.id === id);
        if (!target) throw new Error('Neumático no encontrado.');
        Object.assign(target, patch, { updatedAt: new Date().toISOString() });
        saveLocalProducts(products);
        broadcastInventoryChange();
        return target;
      }
      throw err;
    }
  },

  async adjustPricesByPercentage(
    pin: string,
    payload: {
      percentage: number;
      brand?: string;
      roundTo?: PriceRoundStep;
    }
  ): Promise<{ updatedCount: number; products: TireProduct[] }> {
    const roundTo: PriceRoundStep = payload.roundTo ?? 1000;
    try {
      const data = await fetchJson<{ updatedCount: number; products: TireProduct[] }>(
        '/api/admin/prices/adjust',
        {
          method: 'POST',
          headers: { 'x-admin-pin': pin },
          body: JSON.stringify({
            percentage: payload.percentage,
            brand: payload.brand ?? 'ALL',
            roundTo,
          }),
        }
      );
      broadcastInventoryChange();
      return data;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        if (!isValidAdjustmentPercentage(payload.percentage)) {
          throw new Error('Ingresá un porcentaje válido distinto de 0 (entre -89% y +500%).');
        }
        const products = getLocalProducts();
        const now = new Date().toISOString();
        const targetBrand =
          payload.brand && payload.brand.toUpperCase() !== 'ALL'
            ? payload.brand.trim().toLowerCase()
            : null;
        let updatedCount = 0;

        for (const product of products) {
          if (targetBrand && product.brand.toLowerCase() !== targetBrand) {
            continue;
          }
          product.price = calculateAdjustedPrice(product.price, payload.percentage, roundTo);
          product.updatedAt = now;
          updatedCount += 1;
        }

        saveLocalProducts(products);
        broadcastInventoryChange();
        return { updatedCount, products };
      }
      throw err;
    }
  },

  async createProduct(
    pin: string,
    payload: {
      brand: string;
      model: string;
      size: string;
      loadSpeed?: string;
      category: string;
      price: number;
      listPrice?: number;
      stock: number;
      notes?: string;
    }
  ): Promise<TireProduct> {
    try {
      const data = await fetchJson<{ product: TireProduct }>('/api/admin/products', {
        method: 'POST',
        headers: { 'x-admin-pin': pin },
        body: JSON.stringify(payload),
      });
      broadcastInventoryChange();
      return data.product;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        const products = getLocalProducts();
        const rim = payload.size.match(/R\d+/i)?.[0]?.toUpperCase() ?? 'R15';
        const created: TireProduct = {
          id: `${payload.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
          brand: payload.brand.trim(),
          model: payload.model.trim() || 'Estándar',
          size: payload.size.trim().toUpperCase(),
          rim,
          loadSpeed: payload.loadSpeed?.trim().toUpperCase(),
          category: payload.category,
          price: Math.round(payload.price),
          listPrice: payload.listPrice,
          stock: Math.max(0, Math.floor(payload.stock)),
          notes: payload.notes?.trim(),
          active: true,
          updatedAt: new Date().toISOString(),
        };
        products.unshift(created);
        saveLocalProducts(products);
        broadcastInventoryChange();
        return created;
      }
      throw err;
    }
  },

  async registerSale(
    pin: string,
    payload: {
      customerName: string;
      notes: string;
      items: Array<{ productId: string; quantity: number }>;
    }
  ): Promise<{ sale: SaleRecord; products: TireProduct[] }> {
    try {
      const data = await fetchJson<{ sale: SaleRecord; products: TireProduct[] }>(
        '/api/admin/sales',
        {
          method: 'POST',
          headers: { 'x-admin-pin': pin },
          body: JSON.stringify(payload),
        }
      );
      broadcastInventoryChange();
      return data;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        const products = getLocalProducts();
        const byId = new Map(products.map((p) => [p.id, p]));
        for (const item of payload.items) {
          const p = byId.get(item.productId);
          if (!p || item.quantity > p.stock) {
            throw new Error(`Stock insuficiente para ${p?.brand ?? 'producto'}.`);
          }
        }
        let total = 0;
        const saleItems = payload.items.map((item) => {
          const p = byId.get(item.productId)!;
          p.stock -= item.quantity;
          const subtotal = p.price * item.quantity;
          total += subtotal;
          return {
            productId: p.id,
            brand: p.brand,
            model: p.model,
            size: p.size,
            quantity: item.quantity,
            unitPrice: p.price,
            subtotal,
          };
        });
        const sale: SaleRecord = {
          id: `VTA-${Date.now().toString(36).toUpperCase()}`,
          createdAt: new Date().toISOString(),
          customerName: payload.customerName.trim() || 'Cliente mostrador / WhatsApp',
          notes: payload.notes.trim(),
          items: saleItems,
          total,
        };
        saveLocalProducts(products);
        const sales = getLocalSales();
        sales.unshift(sale);
        saveLocalSales(sales);
        broadcastInventoryChange();
        return { sale, products };
      }
      throw err;
    }
  },

  async resetDemoCatalog(pin: string): Promise<{ products: TireProduct[]; sales: SaleRecord[] }> {
    try {
      const data = await fetchJson<{ products: TireProduct[]; sales: SaleRecord[] }>(
        '/api/admin/reset',
        {
          method: 'POST',
          headers: { 'x-admin-pin': pin },
        }
      );
      broadcastInventoryChange();
      return data;
    } catch (err) {
      if (isApiOfflineError(err)) {
        await assertLocalAdminPin(pin);
        const seeded = FALLBACK_PRODUCTS.map((p) => ({ ...p }));
        const seededSales = FALLBACK_SALES.map((s) => ({
          ...s,
          items: s.items.map((i) => ({ ...i })),
        }));
        saveLocalProducts(seeded);
        saveLocalSales(seededSales);
        broadcastInventoryChange();
        return { products: seeded, sales: seededSales };
      }
      throw err;
    }
  },
};
