import React from 'react';
import { ShoppingCart } from 'lucide-react';
import type { AppView } from '../types/catalog';
import { useCart } from '../context/CartContext';
import { formatARS } from '../utils/format';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeView, onNavigate }) => {
  const { totalUnits, grandTotal, openDrawer } = useCart();

  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => onNavigate('catalog')}
          aria-label="Ir al catálogo"
        >
          <span className="brand-title">Liquidación de Cubiertas</span>
        </button>

        <div className="header-nav">
          <nav className="nav-tabs" aria-label="Navegación principal">
            <button
              type="button"
              className={`nav-tab ${activeView === 'catalog' ? 'is-active' : ''}`}
              onClick={() => onNavigate('catalog')}
            >
              Catálogo
            </button>
            <button
              type="button"
              className={`nav-tab ${activeView === 'summary' ? 'is-active' : ''}`}
              onClick={() => onNavigate('summary')}
            >
              Mi pedido
              {totalUnits > 0 && <span className="nav-tab-badge">{totalUnits}</span>}
            </button>
          </nav>

          <button
            type="button"
            className={`header-cart-btn ${totalUnits > 0 ? 'has-items' : ''}`}
            onClick={openDrawer}
            aria-label={`Abrir carrito, ${totalUnits} unidades`}
          >
            <ShoppingCart size={17} aria-hidden="true" />
            <span className="cart-btn-meta">
              <span>Carrito</span>
              {totalUnits > 0 && (
                <span className="cart-btn-total">· {formatARS(grandTotal)}</span>
              )}
            </span>
            <span className="cart-count-badge" data-testid="cart-badge">
              {totalUnits}
            </span>
          </button>
        </div>
      </div>

      <nav className="mobile-nav-strip" aria-label="Navegación móvil">
        <button
          type="button"
          className={`mobile-nav-item ${activeView === 'catalog' ? 'is-active' : ''}`}
          onClick={() => onNavigate('catalog')}
        >
          Catálogo
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${activeView === 'summary' ? 'is-active' : ''}`}
          onClick={() => onNavigate('summary')}
        >
          Mi pedido ({totalUnits})
        </button>
      </nav>
    </header>
  );
};
