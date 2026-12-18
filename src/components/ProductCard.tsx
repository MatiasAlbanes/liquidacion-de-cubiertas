import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import type { TireProduct } from '../types/catalog';
import { formatARS } from '../utils/format';
import { useCart } from '../context/CartContext';
import { BrandLogo } from './BrandLogo';
import { TireVisual } from './TireVisual';

interface ProductCardProps {
  product: TireProduct;
  onNotify: (message: string) => void;
  onSelectProduct: (product: TireProduct) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onNotify,
  onSelectProduct,
}) => {
  const { addToCart, getQuantityInCart, openDrawer } = useCart();
  const inCartQty = getQuantityInCart(product.id);
  const remainingAddable = Math.max(0, product.stock - inCartQty);

  const [selectedQty, setSelectedQty] = useState(1);

  useEffect(() => {
    if (remainingAddable <= 0) {
      setSelectedQty(1);
    } else if (selectedQty > remainingAddable) {
      setSelectedQty(remainingAddable);
    }
  }, [remainingAddable, selectedQty]);

  const isOutOfStock = product.stock <= 0;
  const isMaxedInCart = !isOutOfStock && remainingAddable <= 0;

  const stockLabel = isOutOfStock
    ? 'Sin stock'
    : product.stock === 1
      ? 'Última unidad'
      : product.stock <= 3
        ? `Últimas ${product.stock}`
        : `${product.stock} disponibles`;

  const stockTone = isOutOfStock ? 'out' : product.stock <= 3 ? 'low' : 'ok';
  const brandTitle = product.model ? `${product.brand} ${product.model}` : product.brand;

  const handleAdd = () => {
    const outcome = addToCart(product, selectedQty);
    onNotify(outcome.message);
    if (outcome.ok) {
      setSelectedQty(1);
    }
  };

  const handleOpenDetail = () => {
    onSelectProduct(product);
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleOpenDetail();
    }
  };

  return (
    <article className={`product-card ${isOutOfStock ? 'is-out' : ''}`}>
      <div
        className="product-card-clickable"
        role="button"
        tabIndex={0}
        onClick={handleOpenDetail}
        onKeyDown={handleCardKeyDown}
        aria-label={`Ver detalles de ${brandTitle} ${product.size}`}
      >
        <div className="product-top-band">
          <div className="product-id-col">
            <div className="product-logo-slot">
              <BrandLogo brand={product.brand} size="md" />
            </div>
            <h3 className="product-size-title">{product.size}</h3>
            {product.model && <span className="product-model-sub">{product.model}</span>}
          </div>
          <TireVisual
            rim={product.rim}
            category={product.category}
            outOfStock={isOutOfStock}
            size="card"
          />
        </div>

        <div className="product-info-body">
          <div className="product-status-row">
            <span className={`stock-text ${stockTone}`}>{stockLabel}</span>
            <span className="card-more-link">Ver ficha</span>
          </div>

          <div className="product-pricing-block">
            <div className="price-row">
              <span className="price-current">{formatARS(product.price)}</span>
              <span className="price-unit-label">c/u</span>
            </div>
          </div>
        </div>
      </div>

      <div className="product-actions-wrap">
        <div className="product-actions">
          <div className="add-row">
            <div
              className="qty-stepper"
              aria-label={`Cantidad de ${brandTitle} ${product.size}`}
            >
              <button
                type="button"
                className="qty-btn"
                disabled={isOutOfStock || isMaxedInCart || selectedQty <= 1}
                onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                aria-label="Disminuir cantidad"
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <span className="qty-value">{selectedQty}</span>
              <button
                type="button"
                className="qty-btn"
                disabled={isOutOfStock || isMaxedInCart || selectedQty >= remainingAddable}
                onClick={() => setSelectedQty((q) => Math.min(remainingAddable, q + 1))}
                aria-label="Aumentar cantidad"
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={isOutOfStock || isMaxedInCart}
              onClick={handleAdd}
            >
              {isOutOfStock
                ? 'Sin stock'
                : isMaxedInCart
                  ? 'En carrito'
                  : 'Agregar'}
            </button>
          </div>

          {inCartQty > 0 && (
            <div className="in-cart-bar">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Check size={13} aria-hidden="true" />
                En carrito: <strong className="num">{inCartQty}</strong> u.
              </span>
              <button type="button" className="in-cart-link" onClick={openDrawer}>
                Ver
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
