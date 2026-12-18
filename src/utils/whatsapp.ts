import type { CustomerCheckoutInfo, ResolvedCartItem } from '../types/catalog';
import { formatARS } from './format';

export const SELLER_WHATSAPP_DISPLAY = '+54 9 263 484 8795';
export const SELLER_WHATSAPP_BASE_URL = 'https://wa.me/5492634848795';

/**
 * Generates the exact WhatsApp order inquiry message from verified, in-stock cart items.
 * Does NOT deduct stock or confirm a sale.
 */
export function buildWhatsAppOrderMessage(
  items: ResolvedCartItem[],
  customer: CustomerCheckoutInfo
): string {
  const validItems = items.filter(
    (item) => !item.isOutOfStock && !item.isRemoved && item.quantity > 0
  );

  const lines: string[] = [
    'Hola, quisiera consultar por el siguiente pedido:',
    '',
    '*MI PEDIDO*',
    '',
  ];

  let total = 0;

  for (const item of validItems) {
    const unitPrice = item.currentPrice;
    const subtotal = unitPrice * item.quantity;
    total += subtotal;

    const brandLabel = item.model ? `${item.brand} ${item.model}` : item.brand;
    lines.push(`- ${brandLabel} | ${item.size}`);
    lines.push(`  Cantidad: ${item.quantity}`);
    lines.push(`  Precio unitario: ${formatARS(unitPrice)}`);
    lines.push(`  Subtotal: ${formatARS(subtotal)}`);
    lines.push('');
  }

  lines.push(`*TOTAL: ${formatARS(total)}*`);

  const cleanName = customer.name.trim();
  const cleanNotes = customer.notes.trim();

  if (cleanName || cleanNotes) {
    lines.push('');
    if (cleanName) {
      lines.push(`Nombre: ${cleanName}`);
    }
    if (cleanNotes) {
      lines.push(`Observaciones: ${cleanNotes}`);
    }
  }

  lines.push('');
  lines.push('Quisiera confirmar disponibilidad y coordinar la compra. ¡Gracias!');

  return lines.join('\n');
}

export function buildWhatsAppUrl(message: string): string {
  return `${SELLER_WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}
