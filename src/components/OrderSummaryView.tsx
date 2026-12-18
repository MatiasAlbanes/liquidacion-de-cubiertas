import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatARS } from '../utils/format';
import {
  SELLER_WHATSAPP_DISPLAY,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { BrandLogo } from './BrandLogo';
import { TireVisual } from './TireVisual';

interface OrderSummaryViewProps {
  onBackToCatalog: () => void;
  onNotify: (message: string) => void;
}

export const OrderSummaryView: React.FC<OrderSummaryViewProps> = ({
  onBackToCatalog,
  onNotify,
}) => {
  const {
    items,
    totalUnits,
    grandTotal,
    hasBlockingOutOfStock,
    notices,
    customerInfo,
    verifying,
    setCustomerInfo,
    incrementItem,
    decrementItem,
    removeItem,
    removeOutOfStockItems,
    clearCart,
    dismissNotices,
    verifyBeforeWhatsApp,
  } = useCart();

  const [copied, setCopied] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);

  const validItems = useMemo(
    () => items.filter((item) => !item.isOutOfStock && !item.isRemoved && item.quantity > 0),
    [items]
  );

  const previewMessage = useMemo(
    () => buildWhatsAppOrderMessage(validItems, customerInfo),
    [validItems, customerInfo]
  );

  const handleFinalizeWhatsApp = async () => {
    setSentNotice(false);
    const result = await verifyBeforeWhatsApp();

    if (!result.canProceed) {
      if (result.issues.length > 0) {
        onNotify(
          'Detectamos cambios de stock o precio. Revisá el detalle antes de enviar por WhatsApp.'
        );
      } else {
        onNotify('No hay productos disponibles en tu pedido para enviar.');
      }
      return;
    }

    const finalMessage = buildWhatsAppOrderMessage(result.resolvedItems, customerInfo);
    const url = buildWhatsAppUrl(finalMessage);

    const popup = window.open(url, '_blank', 'noopener,noreferrer');
    if (!popup) {
      window.location.href = url;
    }

    setSentNotice(true);
    onNotify('Abrimos WhatsApp con tu pedido listo para enviar.');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopied(true);
      onNotify('Mensaje copiado al portapapeles.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('No se pudo copiar automáticamente. Podés seleccionarlo desde la vista previa.');
    }
  };

  if (items.length === 0) {
    return (
      <section aria-labelledby="summary-empty-title">
        <div className="empty-state">
          <ShoppingBag size={40} style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
          <h1 id="summary-empty-title" className="empty-title">
            Todavía no agregaste neumáticos
          </h1>
          <p className="empty-copy">
            Volvé al catálogo, elegí las medidas que buscás y regresá acá para revisar tu pedido y
            enviarlo por WhatsApp.
          </p>
          <button type="button" className="btn-accent" onClick={onBackToCatalog}>
            <ArrowLeft size={16} aria-hidden="true" />
            Ir al catálogo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="summary-heading">
      <div className="catalog-top-row">
        <h1 id="summary-heading" className="page-title">
          Tu pedido
        </h1>
        <button type="button" className="btn-ghost-sm" onClick={onBackToCatalog}>
          <ArrowLeft size={15} aria-hidden="true" />
          Volver al catálogo
        </button>
      </div>

      {notices.length > 0 && (
        <div
          className={`alert-box ${hasBlockingOutOfStock ? 'error' : 'warn'}`}
          role="alert"
        >
          <div className="alert-header">
            <span className="alert-title-row">
              <AlertTriangle size={18} aria-hidden="true" />
              {hasBlockingOutOfStock
                ? 'Hay productos agotados que debés revisar antes de enviar'
                : 'Se actualizaron precios o cantidades según el inventario vigente'}
            </span>
          </div>
          <ul className="alert-list">
            {notices.map((notice) => (
              <li key={`${notice.type}-${notice.productId}`}>{notice.message}</li>
            ))}
          </ul>
          <div className="alert-actions">
            {hasBlockingOutOfStock ? (
              <button
                type="button"
                className="btn-alert-action"
                onClick={removeOutOfStockItems}
              >
                Quitar productos agotados y continuar
              </button>
            ) : (
              <button type="button" className="btn-alert-action" onClick={dismissNotices}>
                Revisado, continuar
              </button>
            )}
          </div>
        </div>
      )}

      {sentNotice && (
        <div className="alert-box ok" role="status">
          <div className="alert-header">
            <span className="alert-title-row">
              <Check size={18} aria-hidden="true" />
              WhatsApp listo para enviar tu consulta al {SELLER_WHATSAPP_DISPLAY}
            </span>
          </div>
          <div>
            Conservamos tu carrito por si querés ajustar algo o volver a enviarlo. El envío por
            WhatsApp no descuenta stock ni confirma la venta hasta que el vendedor te confirme.
          </div>
          <div className="alert-actions">
            <button type="button" className="btn-alert-action" onClick={clearCart}>
              Vaciar carrito (ya envié mi pedido)
            </button>
          </div>
        </div>
      )}

      <div className="summary-layout">
        <div className="panel-card">
          <h2 className="panel-heading">
            <span>Detalle de neumáticos</span>
            <span className="num" style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'}
            </span>
          </h2>

          <div className="summary-list">
            {items.map((item) => {
              const out = item.isOutOfStock || item.isRemoved;
              const atMax = !out && item.quantity >= item.availableStock;
              const brandLabel = item.model ? `${item.brand} · ${item.model}` : item.brand;
              const rim =
                item.product?.rim ??
                (item.size.match(/R\d+/i)?.[0]?.toUpperCase() || 'R15');

              return (
                <div
                  key={item.productId}
                  className={`summary-item-row ${out ? 'is-out' : ''}`}
                >
                  <div className="summary-item-main">
                    <TireVisual
                      rim={rim}
                      category={item.product?.category}
                      outOfStock={out}
                      size="thumb"
                    />
                    <div>
                      <div className="cart-item-brand-row">
                        <BrandLogo brand={item.brand} size="sm" />
                        {item.model && <span className="cart-item-model">{item.model}</span>}
                      </div>
                      <div className="cart-item-size">{item.size}</div>
                      <div className="cart-item-unit">
                        Unitario:{' '}
                        <strong className="num">{formatARS(item.currentPrice)}</strong>
                        {!out && (
                          <span>
                            {' '}
                            · Stock: <strong className="num">{item.availableStock}</strong> u.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {out ? (
                    <div
                      style={{
                        gridColumn: 'span 2',
                        color: 'var(--err-text)',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                      }}
                    >
                      Agotado — excluido del pedido hasta retirarlo
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="qty-stepper">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => decrementItem(item.productId)}
                            aria-label={`Restar unidad de ${brandLabel} ${item.size}`}
                          >
                            <Minus size={15} aria-hidden="true" />
                          </button>
                          <span className="qty-value">{item.quantity}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            disabled={atMax}
                            onClick={() => incrementItem(item.productId)}
                            aria-label={`Sumar unidad de ${brandLabel} ${item.size}`}
                          >
                            <Plus size={15} aria-hidden="true" />
                          </button>
                        </div>
                        {atMax && (
                          <div className="stock-limit-note" style={{ marginTop: 4 }}>
                            Tope de stock
                          </div>
                        )}
                      </div>

                      <div className="cart-item-subtotal">
                        <span className="subtotal-label">Subtotal</span>
                        <span className="subtotal-amount">{formatARS(item.subtotal)}</span>
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    className="remove-item-btn"
                    onClick={() => removeItem(item.productId)}
                    aria-label={`Eliminar ${brandLabel} ${item.size}`}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="summary-grand-total">
            <div>
              <div className="total-label">Total general</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                Sin cobros online · Coordinás directo por WhatsApp
              </div>
            </div>
            <div className="total-value">{formatARS(grandTotal)}</div>
          </div>
        </div>

        <div className="panel-card">
          <h2 className="panel-heading">Enviar por WhatsApp</h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
            <div className="field-group">
              <label htmlFor="customer-name" className="field-label">
                Nombre (opcional)
              </label>
              <input
                id="customer-name"
                type="text"
                className="text-input"
                placeholder="Ej: Martín González"
                maxLength={80}
                value={customerInfo.name}
                onChange={(e) => setCustomerInfo({ name: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="customer-notes" className="field-label">
                Observaciones (opcional)
              </label>
              <textarea
                id="customer-notes"
                className="textarea-input"
                placeholder="Ej: Retiro por la tarde, modelo de auto, consulta de horario..."
                maxLength={320}
                value={customerInfo.notes}
                onChange={(e) => setCustomerInfo({ notes: e.target.value })}
              />
            </div>

            <button
              type="button"
              className="btn-whatsapp"
              disabled={verifying || hasBlockingOutOfStock || validItems.length === 0}
              onClick={handleFinalizeWhatsApp}
            >
              {verifying ? (
                <>
                  <RefreshCw size={18} aria-hidden="true" />
                  Verificando stock y precios...
                </>
              ) : (
                <>
                  <MessageCircle size={19} aria-hidden="true" />
                  Enviar pedido por WhatsApp
                </>
              )}
            </button>

            {hasBlockingOutOfStock && (
              <div
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--err-text)',
                  fontWeight: 600,
                }}
              >
                Quitá el producto agotado arriba para habilitar el envío por WhatsApp.
              </div>
            )}

            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              WhatsApp del vendedor: <strong className="num">{SELLER_WHATSAPP_DISPLAY}</strong>
            </div>

            {validItems.length > 0 && (
              <div className="wa-chat-surface">
                <div className="wa-preview-label">
                  <span>Mensaje que se enviará</span>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    style={{ minHeight: 30, padding: '3px 10px', fontSize: '0.75rem' }}
                    onClick={handleCopyMessage}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <div className="wa-bubble">
                  <pre className="wa-preview-pre">{previewMessage}</pre>
                </div>
              </div>
            )}

            <div className="policy-note">
              <div>• No se solicitan tarjetas ni se realizan pagos online.</div>
              <div>
                • Enviar el mensaje no descuenta stock ni confirma la venta hasta que el vendedor
                verifique disponibilidad.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
