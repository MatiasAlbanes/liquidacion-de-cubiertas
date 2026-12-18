import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatARS } from '../utils/format';
import { BrandLogo } from './BrandLogo';
import { TireVisual } from './TireVisual';

interface CartDrawerProps {
  onGoToSummary: () => void;
  showMobileBar: boolean;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  onGoToSummary,
  showMobileBar,
}) => {
  const {
    items,
    totalUnits,
    grandTotal,
    hasBlockingOutOfStock,
    notices,
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    incrementItem,
    decrementItem,
    removeItem,
    removeOutOfStockItems,
    dismissNotices,
  } = useCart();

  useEffect(() => {
    if (!isDrawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isDrawerOpen, closeDrawer]);

  const handleProceed = () => {
    closeDrawer();
    onGoToSummary();
  };

  return (
    <>
      {showMobileBar && items.length > 0 && !isDrawerOpen && (
        <div className="mobile-cart-bar" role="region" aria-label="Resumen rápido del carrito">
          <div>
            <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>
              {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'}
            </div>
            <div className="num" style={{ fontSize: '1.12rem', fontWeight: 800 }}>
              {formatARS(grandTotal)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 40, padding: '8px 12px' }}
              onClick={openDrawer}
            >
              Ver carrito
            </button>
            <button
              type="button"
              className="btn-accent"
              style={{ minHeight: 40, padding: '8px 14px', fontSize: '0.86rem' }}
              onClick={onGoToSummary}
            >
              Finalizar
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {isDrawerOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <div className="cart-drawer">
            <div className="drawer-header">
              <div>
                <h2 id="cart-drawer-title" className="drawer-title">
                  Tu carrito
                </h2>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  <span className="num">{totalUnits}</span>{' '}
                  {totalUnits === 1 ? 'unidad seleccionada' : 'unidades seleccionadas'}
                </div>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={closeDrawer}
                aria-label="Cerrar carrito"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>

            <div className="drawer-body">
              {notices.length > 0 && (
                <div
                  className={`alert-box ${hasBlockingOutOfStock ? 'error' : 'warn'}`}
                  role="alert"
                >
                  <div className="alert-header">
                    <span className="alert-title-row">
                      <AlertTriangle size={16} aria-hidden="true" />
                      Cambios detectados en el inventario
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
                        Quitar agotados
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-alert-action"
                        onClick={dismissNotices}
                      >
                        Entendido
                      </button>
                    )}
                  </div>
                </div>
              )}

              {items.length === 0 ? (
                <div className="empty-state" style={{ border: 0, paddingBlock: 40 }}>
                  <ShoppingBag
                    size={36}
                    style={{ color: 'var(--ink-muted)' }}
                    aria-hidden="true"
                  />
                  <h3 className="empty-title">Tu carrito está vacío</h3>
                  <p className="empty-copy">
                    Agregá neumáticos desde el catálogo para armar tu pedido y enviarlo por
                    WhatsApp.
                  </p>
                  <button type="button" className="btn-secondary" onClick={closeDrawer}>
                    Seguir viendo el catálogo
                  </button>
                </div>
              ) : (
                <div className="cart-list">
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
                        className={`cart-item-card ${out ? 'is-out' : ''}`}
                      >
                        <div className="cart-item-top">
                          <TireVisual
                            rim={rim}
                            category={item.product?.category}
                            outOfStock={out}
                            size="thumb"
                          />
                          <div className="cart-item-info">
                            <div className="cart-item-brand-row">
                              <BrandLogo brand={item.brand} size="sm" />
                              {item.model && <span className="cart-item-model">{item.model}</span>}
                            </div>
                            <div className="cart-item-size">{item.size}</div>
                            <div className="cart-item-unit">
                              Unitario:{' '}
                              <strong className="num">{formatARS(item.currentPrice)}</strong>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="remove-item-btn"
                            onClick={() => removeItem(item.productId)}
                            aria-label={`Eliminar ${brandLabel} ${item.size} del carrito`}
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        </div>

                        {out ? (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              fontSize: '0.82rem',
                              color: 'var(--err-text)',
                              fontWeight: 700,
                            }}
                          >
                            <span>Producto agotado — no se incluirá en el pedido.</span>
                            <button
                              type="button"
                              className="btn-alert-action"
                              onClick={() => removeItem(item.productId)}
                            >
                              Quitar
                            </button>
                          </div>
                        ) : (
                          <div className="cart-item-bottom">
                            <div>
                              <div className="qty-stepper">
                                <button
                                  type="button"
                                  className="qty-btn"
                                  onClick={() => decrementItem(item.productId)}
                                  aria-label={`Disminuir cantidad de ${brandLabel} ${item.size}`}
                                >
                                  <Minus size={15} aria-hidden="true" />
                                </button>
                                <span className="qty-value">{item.quantity}</span>
                                <button
                                  type="button"
                                  className="qty-btn"
                                  disabled={atMax}
                                  onClick={() => incrementItem(item.productId)}
                                  aria-label={`Aumentar cantidad de ${brandLabel} ${item.size}`}
                                >
                                  <Plus size={15} aria-hidden="true" />
                                </button>
                              </div>
                              {atMax && (
                                <div className="stock-limit-note" style={{ marginTop: 4 }}>
                                  Máx. disponible: {item.availableStock} u.
                                </div>
                              )}
                            </div>

                            <div className="cart-item-subtotal">
                              <span className="subtotal-label">Subtotal</span>
                              <span className="subtotal-amount">
                                {formatARS(item.subtotal)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="drawer-footer">
                <div className="total-row">
                  <span className="total-label">Total del pedido</span>
                  <span className="total-value">{formatARS(grandTotal)}</span>
                </div>

                <div className="drawer-actions">
                  <button type="button" className="btn-accent" onClick={handleProceed}>
                    Revisar pedido y finalizar por WhatsApp
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn-secondary" onClick={closeDrawer}>
                    Seguir navegando el catálogo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
