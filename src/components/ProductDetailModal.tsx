import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { TireProduct } from '../types/catalog';
import { getTireDetailInfo } from '../data/tireSpecs';
import { formatARS } from '../utils/format';
import { useCart } from '../context/CartContext';
import { BrandLogo } from './BrandLogo';
import { TireVisual } from './TireVisual';

interface ProductDetailModalProps {
  product: TireProduct | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onNotify,
}) => {
  const { addToCart, getQuantityInCart, openDrawer } = useCart();
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const info = getTireDetailInfo(product);
  const inCartQty = getQuantityInCart(product.id);
  const remainingAddable = Math.max(0, product.stock - inCartQty);
  const isOutOfStock = product.stock <= 0;
  const isMaxedInCart = !isOutOfStock && remainingAddable <= 0;
  const safeQty = remainingAddable > 0 ? Math.min(qty, remainingAddable) : 1;

  const stockTone = isOutOfStock ? 'out' : product.stock <= 3 ? 'low' : 'ok';
  const stockLabel = isOutOfStock
    ? 'Sin stock'
    : product.stock === 1
      ? 'Última unidad'
      : `${product.stock} disponibles`;

  const handleAdd = () => {
    const outcome = addToCart(product, safeQty);
    onNotify(outcome.message);
    if (outcome.ok) {
      setQty(1);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="detail-modal">
        <div className="detail-modal-header">
          <div className="detail-header-left">
            <div className="detail-brand-row">
              <BrandLogo brand={product.brand} size="lg" />
              {product.model && <span className="detail-model-tag">{product.model}</span>}
            </div>
            <h2 id="detail-modal-title" className="detail-size-heading">
              {product.size}
            </h2>
            <div className="detail-status-line">
              <span className={`stock-text ${stockTone}`}>{stockLabel}</span>
              <span className="detail-sep">·</span>
              <span>{product.category}</span>
            </div>
          </div>

          <div className="detail-header-right">
            <TireVisual
              rim={product.rim}
              category={product.category}
              outOfStock={isOutOfStock}
              size="card"
            />
            <button
              type="button"
              className="icon-close-btn"
              onClick={onClose}
              aria-label="Cerrar"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="detail-modal-body">
          <p className="detail-summary-text">{info.summary}</p>

          <dl className="spec-list">
            <div className="spec-row">
              <dt>Origen</dt>
              <dd>{info.origin}</dd>
            </div>
            <div className="spec-row">
              <dt>Uso</dt>
              <dd>{info.usage}</dd>
            </div>
            <div className="spec-row">
              <dt>Velocidad</dt>
              <dd>{info.speedRating}</dd>
            </div>
            <div className="spec-row">
              <dt>Construcción</dt>
              <dd>{info.construction}</dd>
            </div>
            {info.parsedSize && (
              <div className="spec-row">
                <dt>Medida real</dt>
                <dd className="num">
                  Ancho {info.parsedSize.widthMm} mm · Talón {info.parsedSize.sidewallMm} mm (
                  {info.parsedSize.aspectRatio}%) · Diámetro aprox.{' '}
                  {info.parsedSize.overallDiameterMm} mm
                </dd>
              </div>
            )}
            <div className="spec-row">
              <dt>Homologación</dt>
              <dd>{info.certifications}</dd>
            </div>
          </dl>

          <div className="detail-vehicles-block">
            <div className="detail-vehicles-label">Vehículos frecuentes con {product.size}</div>
            <p className="detail-vehicles-list">{info.compatibleVehicles.join(' · ')}</p>
            <p className="detail-footnote">
              Referencia orientativa. Revisá siempre la medida en el lateral de tu cubierta actual.
            </p>
          </div>
        </div>

        <div className="detail-modal-footer">
          <div>
            <div className="price-row">
              <span className="price-current">{formatARS(product.price)}</span>
              <span className="price-unit-label">c/u</span>
            </div>
            {!isOutOfStock && product.stock >= 2 && (
              <div className="bundle-line">
                Par (×2): <strong>{formatARS(product.price * 2)}</strong>
                {product.stock >= 4 && (
                  <>
                    {' '}
                    · Juego (×4): <strong>{formatARS(product.price * 4)}</strong>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="detail-footer-controls">
            <div className="qty-stepper" aria-label="Cantidad">
              <button
                type="button"
                className="qty-btn"
                disabled={isOutOfStock || isMaxedInCart || safeQty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Disminuir cantidad"
              >
                <Minus size={15} aria-hidden="true" />
              </button>
              <span className="qty-value">{safeQty}</span>
              <button
                type="button"
                className="qty-btn"
                disabled={isOutOfStock || isMaxedInCart || safeQty >= remainingAddable}
                onClick={() => setQty((q) => Math.min(remainingAddable, q + 1))}
                aria-label="Aumentar cantidad"
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="btn-primary detail-add-btn"
              disabled={isOutOfStock || isMaxedInCart}
              onClick={handleAdd}
            >
              {isOutOfStock
                ? 'Sin stock'
                : isMaxedInCart
                  ? 'En carrito'
                  : 'Agregar'}
            </button>

            {inCartQty > 0 && (
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 40, padding: '6px 12px' }}
                onClick={() => {
                  onClose();
                  openDrawer();
                }}
              >
                <Check size={14} aria-hidden="true" />
                Ver ({inCartQty})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
