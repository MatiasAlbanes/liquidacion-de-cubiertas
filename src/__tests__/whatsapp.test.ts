import { describe, expect, it } from 'vitest';
import {
  SELLER_WHATSAPP_BASE_URL,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import type { ResolvedCartItem } from '../types/catalog';

function makeResolvedItem(overrides: Partial<ResolvedCartItem>): ResolvedCartItem {
  return {
    productId: 'p-1',
    quantity: 2,
    brand: 'Michelin',
    model: 'Energy XM2+',
    size: '185/65 R15',
    unitPrice: 85000,
    addedAt: '2026-01-01T00:00:00.000Z',
    product: null,
    availableStock: 6,
    currentPrice: 85000,
    isOutOfStock: false,
    isRemoved: false,
    priceChanged: false,
    subtotal: 170000,
    ...overrides,
  };
}

describe('WhatsApp order message formatting', () => {
  it('generates the exact professional order message with name and notes', () => {
    const items: ResolvedCartItem[] = [
      makeResolvedItem({
        productId: 'firemax-195',
        brand: 'Firemax',
        model: '',
        size: '195/60 R15',
        quantity: 2,
        currentPrice: 87000,
        subtotal: 174000,
      }),
      makeResolvedItem({
        productId: 'fate-ar35-205',
        brand: 'Fate',
        model: 'AR35',
        size: '205/60 R15',
        quantity: 1,
        currentPrice: 216000,
        subtotal: 216000,
      }),
    ];

    const message = buildWhatsAppOrderMessage(items, {
      name: 'Juan Pérez',
      notes: 'Retiro hoy a las 17hs',
    });

    expect(message).toBe(
      [
        'Hola, quisiera consultar por el siguiente pedido:',
        '',
        '*MI PEDIDO*',
        '',
        '- Firemax | 195/60 R15',
        '  Cantidad: 2',
        '  Precio unitario: $87.000',
        '  Subtotal: $174.000',
        '',
        '- Fate AR35 | 205/60 R15',
        '  Cantidad: 1',
        '  Precio unitario: $216.000',
        '  Subtotal: $216.000',
        '',
        '*TOTAL: $390.000*',
        '',
        'Nombre: Juan Pérez',
        'Observaciones: Retiro hoy a las 17hs',
        '',
        'Quisiera confirmar disponibilidad y coordinar la compra. ¡Gracias!',
      ].join('\n')
    );

    const url = buildWhatsAppUrl(message);
    expect(url.startsWith(`${SELLER_WHATSAPP_BASE_URL}?text=`)).toBe(true);
    expect(url).toContain('https://wa.me/5492634848795?text=');
  });

  it('excludes out-of-stock products and omits blank optional customer fields', () => {
    const items: ResolvedCartItem[] = [
      makeResolvedItem({
        productId: 'mich-185',
        brand: 'Michelin',
        size: '185/65 R15',
        quantity: 2,
        currentPrice: 85000,
        subtotal: 170000,
      }),
      makeResolvedItem({
        productId: 'cont-out',
        brand: 'Continental',
        size: '195/55 R15',
        quantity: 2,
        currentPrice: 94000,
        isOutOfStock: true,
        subtotal: 0,
      }),
    ];

    const message = buildWhatsAppOrderMessage(items, { name: '   ', notes: '' });
    expect(message).not.toContain('Continental');
    expect(message).not.toContain('Nombre:');
    expect(message).not.toContain('Observaciones:');
    expect(message).toContain('*TOTAL: $170.000*');
  });
});
