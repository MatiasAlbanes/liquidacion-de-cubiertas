import type {
  CartReconciliationResult,
  CartValidationIssue,
  ResolvedCartItem,
  StoredCartItem,
  TireProduct,
} from '../types/catalog';
import { formatARS } from './format';

/**
 * Reconciles persisted cart items against the latest live inventory.
 * - Never allows quantity > product.stock (clamps automatically & reports adjustment).
 * - Flags out-of-stock / removed products so they are excluded from totals & WhatsApp
 *   and forces the customer to review them before finishing.
 * - Detects price updates and refreshes the snapshot price while notifying the customer.
 */
export function reconcileCartWithInventory(
  cartItems: StoredCartItem[],
  products: TireProduct[]
): CartReconciliationResult {
  const byId = new Map(products.map((p) => [p.id, p]));
  const issues: CartValidationIssue[] = [];
  const nextItems: StoredCartItem[] = [];
  const resolvedItems: ResolvedCartItem[] = [];

  let totalUnits = 0;
  let grandTotal = 0;

  for (const item of cartItems) {
    const product = byId.get(item.productId) ?? null;
    const requestedQty = Math.max(1, Math.floor(item.quantity || 1));

    if (!product || product.active === false) {
      issues.push({
        type: 'removed',
        productId: item.productId,
        label: `${item.brand} | ${item.size}`,
        requestedQuantity: requestedQty,
        message: `${item.brand} ${item.size} ya no está disponible en el catálogo. Retiralo para continuar.`,
      });
      nextItems.push(item);
      resolvedItems.push({
        ...item,
        product: null,
        availableStock: 0,
        currentPrice: item.unitPrice,
        isOutOfStock: true,
        isRemoved: true,
        priceChanged: false,
        subtotal: 0,
      });
      continue;
    }

    if (product.stock <= 0) {
      issues.push({
        type: 'out_of_stock',
        productId: product.id,
        label: `${product.brand} | ${product.size}`,
        availableStock: 0,
        requestedQuantity: requestedQty,
        message: `${product.brand} ${product.size} quedó agotado. Quitalo del pedido para poder enviarlo por WhatsApp.`,
      });
      const updatedItem: StoredCartItem = {
        ...item,
        brand: product.brand,
        model: product.model,
        size: product.size,
        unitPrice: product.price,
      };
      nextItems.push(updatedItem);
      resolvedItems.push({
        ...updatedItem,
        product,
        availableStock: 0,
        currentPrice: product.price,
        isOutOfStock: true,
        isRemoved: false,
        priceChanged: item.unitPrice !== product.price,
        subtotal: 0,
      });
      continue;
    }

    let finalQty = requestedQty;
    if (requestedQty > product.stock) {
      finalQty = product.stock;
      issues.push({
        type: 'stock_adjusted',
        productId: product.id,
        label: `${product.brand} | ${product.size}`,
        availableStock: product.stock,
        requestedQuantity: requestedQty,
        message: `El stock de ${product.brand} ${product.size} bajó a ${product.stock} unidad(es). Ajustamos tu cantidad de ${requestedQty} a ${finalQty}.`,
      });
    }

    const priceChanged = item.unitPrice !== product.price;
    if (priceChanged) {
      issues.push({
        type: 'price_changed',
        productId: product.id,
        label: `${product.brand} | ${product.size}`,
        previousPrice: item.unitPrice,
        currentPrice: product.price,
        message: `El precio de ${product.brand} ${product.size} cambió de ${formatARS(item.unitPrice)} a ${formatARS(product.price)}.`,
      });
    }

    const updatedItem: StoredCartItem = {
      ...item,
      brand: product.brand,
      model: product.model,
      size: product.size,
      quantity: finalQty,
      unitPrice: product.price,
    };
    const subtotal = product.price * finalQty;
    totalUnits += finalQty;
    grandTotal += subtotal;

    nextItems.push(updatedItem);
    resolvedItems.push({
      ...updatedItem,
      product,
      availableStock: product.stock,
      currentPrice: product.price,
      isOutOfStock: false,
      isRemoved: false,
      priceChanged,
      subtotal,
    });
  }

  const hasBlockingOutOfStock = resolvedItems.some(
    (item) => item.isOutOfStock || item.isRemoved
  );

  return {
    nextItems,
    resolvedItems,
    issues,
    hasBlockingOutOfStock,
    totalUnits,
    grandTotal,
  };
}
