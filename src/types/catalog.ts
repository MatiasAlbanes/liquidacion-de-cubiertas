export interface TireProduct {
  id: string;
  brand: string;
  model: string;
  size: string;
  rim: string;
  loadSpeed?: string;
  category: string;
  price: number;
  listPrice?: number;
  stock: number;
  sku?: string;
  notes?: string;
  active?: boolean;
  updatedAt?: string;
}

export interface StoredCartItem {
  productId: string;
  quantity: number;
  /** Snapshot kept so we can detect price/product changes if stock or price updates */
  brand: string;
  model: string;
  size: string;
  unitPrice: number;
  addedAt: string;
}

export interface ResolvedCartItem extends StoredCartItem {
  product: TireProduct | null;
  availableStock: number;
  currentPrice: number;
  isOutOfStock: boolean;
  isRemoved: boolean;
  priceChanged: boolean;
  subtotal: number;
}

export type ValidationIssueType =
  | 'out_of_stock'
  | 'removed'
  | 'stock_adjusted'
  | 'price_changed';

export interface CartValidationIssue {
  type: ValidationIssueType;
  productId: string;
  label: string;
  availableStock?: number;
  requestedQuantity?: number;
  previousPrice?: number;
  currentPrice?: number;
  message: string;
}

export interface CartReconciliationResult {
  nextItems: StoredCartItem[];
  resolvedItems: ResolvedCartItem[];
  issues: CartValidationIssue[];
  hasBlockingOutOfStock: boolean;
  totalUnits: number;
  grandTotal: number;
}

export interface CustomerCheckoutInfo {
  name: string;
  notes: string;
}

export interface SaleItemRecord {
  productId: string;
  brand: string;
  model: string;
  size: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface SaleRecord {
  id: string;
  createdAt: string;
  customerName: string;
  notes: string;
  items: SaleItemRecord[];
  total: number;
}

export type AppView = 'catalog' | 'summary' | 'admin';
