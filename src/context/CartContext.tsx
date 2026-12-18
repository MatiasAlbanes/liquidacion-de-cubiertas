import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  CartValidationIssue,
  CustomerCheckoutInfo,
  ResolvedCartItem,
  StoredCartItem,
  TireProduct,
} from '../types/catalog';
import { reconcileCartWithInventory } from '../utils/cartValidation';
import { inventoryApi } from '../services/inventoryApi';
import { useInventory } from './InventoryContext';

const CART_STORAGE_KEY = 'lc_cart_items_v1';
const DRAFT_STORAGE_KEY = 'lc_checkout_draft_v1';

interface AddToCartOutcome {
  ok: boolean;
  addedQuantity: number;
  message: string;
}

interface PreWhatsAppVerification {
  canProceed: boolean;
  issues: CartValidationIssue[];
  resolvedItems: ResolvedCartItem[];
  grandTotal: number;
}

interface CartContextValue {
  items: ResolvedCartItem[];
  totalUnits: number;
  grandTotal: number;
  hasBlockingOutOfStock: boolean;
  notices: CartValidationIssue[];
  customerInfo: CustomerCheckoutInfo;
  isDrawerOpen: boolean;
  verifying: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  setCustomerInfo: (patch: Partial<CustomerCheckoutInfo>) => void;
  addToCart: (product: TireProduct, quantity?: number) => AddToCartOutcome;
  setItemQuantity: (productId: string, nextQuantity: number) => void;
  incrementItem: (productId: string) => void;
  decrementItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  removeOutOfStockItems: () => void;
  clearCart: () => void;
  dismissNotices: () => void;
  getQuantityInCart: (productId: string) => number;
  verifyBeforeWhatsApp: () => Promise<PreWhatsAppVerification>;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadStoredCart(): StoredCartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredCartItem =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function loadDraft(): CustomerCheckoutInfo {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { name: '', notes: '' };
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' ? parsed.name : '',
      notes: typeof parsed?.notes === 'string' ? parsed.notes : '',
    };
  } catch {
    return { name: '', notes: '' };
  }
}

function itemsAreEqual(a: StoredCartItem[], b: StoredCartItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].productId !== b[i].productId ||
      a[i].quantity !== b[i].quantity ||
      a[i].unitPrice !== b[i].unitPrice ||
      a[i].brand !== b[i].brand ||
      a[i].size !== b[i].size
    ) {
      return false;
    }
  }
  return true;
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { products, loading: inventoryLoading, applyProductsSnapshot } = useInventory();
  const [storedItems, setStoredItems] = useState<StoredCartItem[]>(loadStoredCart);
  const [customerInfo, setCustomerInfoState] = useState<CustomerCheckoutInfo>(loadDraft);
  const [notices, setNotices] = useState<CartValidationIssue[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const storedItemsRef = useRef(storedItems);
  storedItemsRef.current = storedItems;

  // Persist cart to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(storedItems));
    } catch {
      // ignore storage quota errors
    }
  }, [storedItems]);

  // Persist customer checkout fields (optional name & notes) to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(customerInfo));
    } catch {
      // ignore
    }
  }, [customerInfo]);

  // Sync cart across browser tabs via LocalStorage 'storage' event
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) {
        setStoredItems(loadStoredCart());
      }
      if (event.key === DRAFT_STORAGE_KEY) {
        setCustomerInfoState(loadDraft());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Reconcile cart whenever live inventory updates
  const reconciliation = useMemo(() => {
    if (inventoryLoading && products.length === 0) {
      const pendingResolved: ResolvedCartItem[] = storedItems.map((item) => ({
        ...item,
        product: null,
        availableStock: item.quantity,
        currentPrice: item.unitPrice,
        isOutOfStock: false,
        isRemoved: false,
        priceChanged: false,
        subtotal: item.unitPrice * item.quantity,
      }));
      return {
        nextItems: storedItems,
        resolvedItems: pendingResolved,
        issues: [] as CartValidationIssue[],
        hasBlockingOutOfStock: false,
        totalUnits: storedItems.reduce((sum, i) => sum + i.quantity, 0),
        grandTotal: pendingResolved.reduce((sum, i) => sum + i.subtotal, 0),
      };
    }
    return reconcileCartWithInventory(storedItems, products);
  }, [storedItems, products, inventoryLoading]);

  // Auto-apply live stock clamps and price refreshes while surfacing alerts to the customer
  useEffect(() => {
    if (inventoryLoading && products.length === 0) return;

    const changed = !itemsAreEqual(storedItems, reconciliation.nextItems);
    if (changed) {
      setStoredItems(reconciliation.nextItems);
    }

    if (reconciliation.issues.length > 0) {
      setNotices((prev) => {
        const merged = new Map<string, CartValidationIssue>();
        for (const existing of prev) {
          // Keep previous non-out-of-stock notices until dismissed unless replaced
          if (existing.type === 'stock_adjusted' || existing.type === 'price_changed') {
            merged.set(`${existing.type}:${existing.productId}`, existing);
          }
        }
        for (const issue of reconciliation.issues) {
          merged.set(`${issue.type}:${issue.productId}`, issue);
        }
        return Array.from(merged.values());
      });
    } else {
      // Clear out-of-stock notices once all blocking items are gone
      setNotices((prev) =>
        prev.filter((n) => n.type !== 'out_of_stock' && n.type !== 'removed')
      );
    }
  }, [reconciliation, storedItems, inventoryLoading, products.length]);

  const setCustomerInfo = useCallback((patch: Partial<CustomerCheckoutInfo>) => {
    setCustomerInfoState((prev) => ({ ...prev, ...patch }));
  }, []);

  const addToCart = useCallback(
    (product: TireProduct, quantity = 1): AddToCartOutcome => {
      if (product.stock <= 0) {
        return {
          ok: false,
          addedQuantity: 0,
          message: `${product.brand} ${product.size} está agotado en este momento.`,
        };
      }

      const safeQty = Math.max(1, Math.floor(quantity));
      const existing = storedItemsRef.current.find((i) => i.productId === product.id);
      const currentQty = existing?.quantity ?? 0;

      if (currentQty >= product.stock) {
        return {
          ok: false,
          addedQuantity: 0,
          message: `Ya tenés el máximo disponible (${product.stock} u.) de ${product.brand} ${product.size} en tu carrito.`,
        };
      }

      const nextQty = Math.min(product.stock, currentQty + safeQty);
      const actuallyAdded = nextQty - currentQty;

      setStoredItems((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id);
        if (idx === -1) {
          return [
            ...prev,
            {
              productId: product.id,
              quantity: nextQty,
              brand: product.brand,
              model: product.model,
              size: product.size,
              unitPrice: product.price,
              addedAt: new Date().toISOString(),
            },
          ];
        }
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: nextQty,
          brand: product.brand,
          model: product.model,
          size: product.size,
          unitPrice: product.price,
        };
        return copy;
      });

      const clamped = currentQty + safeQty > product.stock;
      return {
        ok: true,
        addedQuantity: actuallyAdded,
        message: clamped
          ? `Agregamos ${actuallyAdded} u. de ${product.brand} ${product.size} (límite de stock: ${product.stock}).`
          : `Agregaste ${actuallyAdded} u. de ${product.brand} ${product.size} al carrito.`,
      };
    },
    []
  );

  const setItemQuantity = useCallback(
    (productId: string, nextQuantity: number) => {
      const product = products.find((p) => p.id === productId);
      if (nextQuantity <= 0) {
        setStoredItems((prev) => prev.filter((i) => i.productId !== productId));
        setNotices((prev) => prev.filter((n) => n.productId !== productId));
        return;
      }

      const maxStock = product ? product.stock : nextQuantity;
      if (maxStock <= 0) return;

      const clamped = Math.min(maxStock, Math.floor(nextQuantity));
      setStoredItems((prev) =>
        prev.map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity: clamped,
                unitPrice: product ? product.price : item.unitPrice,
              }
            : item
        )
      );
    },
    [products]
  );

  const incrementItem = useCallback(
    (productId: string) => {
      const existing = storedItemsRef.current.find((i) => i.productId === productId);
      if (!existing) return;
      setItemQuantity(productId, existing.quantity + 1);
    },
    [setItemQuantity]
  );

  const decrementItem = useCallback(
    (productId: string) => {
      const existing = storedItemsRef.current.find((i) => i.productId === productId);
      if (!existing) return;
      if (existing.quantity <= 1) {
        setStoredItems((prev) => prev.filter((i) => i.productId !== productId));
        setNotices((prev) => prev.filter((n) => n.productId !== productId));
      } else {
        setItemQuantity(productId, existing.quantity - 1);
      }
    },
    [setItemQuantity]
  );

  const removeItem = useCallback((productId: string) => {
    setStoredItems((prev) => prev.filter((i) => i.productId !== productId));
    setNotices((prev) => prev.filter((n) => n.productId !== productId));
  }, []);

  const removeOutOfStockItems = useCallback(() => {
    const outIds = new Set(
      reconciliation.resolvedItems
        .filter((i) => i.isOutOfStock || i.isRemoved)
        .map((i) => i.productId)
    );
    setStoredItems((prev) => prev.filter((i) => !outIds.has(i.productId)));
    setNotices((prev) => prev.filter((n) => !outIds.has(n.productId)));
  }, [reconciliation.resolvedItems]);

  const clearCart = useCallback(() => {
    setStoredItems([]);
    setNotices([]);
  }, []);

  const dismissNotices = useCallback(() => {
    // Keep blocking out-of-stock notices until those items are actually removed
    setNotices((prev) =>
      prev.filter((n) => n.type === 'out_of_stock' || n.type === 'removed')
    );
  }, []);

  const getQuantityInCart = useCallback(
    (productId: string) => {
      const found = reconciliation.resolvedItems.find((i) => i.productId === productId);
      if (!found || found.isOutOfStock || found.isRemoved) return 0;
      return found.quantity;
    },
    [reconciliation.resolvedItems]
  );

  /**
   * Mandatory pre-WhatsApp live check of stock and prices.
   * NEVER deducts stock. If any product went out of stock, dropped below requested qty,
   * or changed price, updates the cart and pauses so the customer reviews before sending.
   */
  const verifyBeforeWhatsApp = useCallback(async (): Promise<PreWhatsAppVerification> => {
    setVerifying(true);
    try {
      const currentSnapshot = storedItemsRef.current;
      const response = await inventoryApi.validateCart(currentSnapshot);
      applyProductsSnapshot(response.products, response.updatedAt);

      const freshReconciliation = reconcileCartWithInventory(
        currentSnapshot,
        response.products
      );

      if (!itemsAreEqual(currentSnapshot, freshReconciliation.nextItems)) {
        setStoredItems(freshReconciliation.nextItems);
      }

      const detectedIssues =
        response.issues.length > 0 ? response.issues : freshReconciliation.issues;

      if (detectedIssues.length > 0) {
        setNotices(detectedIssues);
        return {
          canProceed: false,
          issues: detectedIssues,
          resolvedItems: freshReconciliation.resolvedItems,
          grandTotal: freshReconciliation.grandTotal,
        };
      }

      const validItems = freshReconciliation.resolvedItems.filter(
        (i) => !i.isOutOfStock && !i.isRemoved && i.quantity > 0
      );

      setNotices([]);
      return {
        canProceed: validItems.length > 0 && !freshReconciliation.hasBlockingOutOfStock,
        issues: [],
        resolvedItems: freshReconciliation.resolvedItems,
        grandTotal: freshReconciliation.grandTotal,
      };
    } finally {
      setVerifying(false);
    }
  }, [applyProductsSnapshot]);

  return (
    <CartContext.Provider
      value={{
        items: reconciliation.resolvedItems,
        totalUnits: reconciliation.totalUnits,
        grandTotal: reconciliation.grandTotal,
        hasBlockingOutOfStock: reconciliation.hasBlockingOutOfStock,
        notices,
        customerInfo,
        isDrawerOpen,
        verifying,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        setCustomerInfo,
        addToCart,
        setItemQuantity,
        incrementItem,
        decrementItem,
        removeItem,
        removeOutOfStockItems,
        clearCart,
        dismissNotices,
        getQuantityInCart,
        verifyBeforeWhatsApp,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
