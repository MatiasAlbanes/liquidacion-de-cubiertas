import React, { useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw, Search } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useCart } from '../context/CartContext';
import type { TireProduct } from '../types/catalog';
import { ProductCard } from './ProductCard';
import { ProductDetailModal } from './ProductDetailModal';

interface CatalogViewProps {
  onNotify: (message: string) => void;
  onGoToSummary: () => void;
}

type SortOption = 'size' | 'price-asc' | 'price-desc' | 'stock-desc';

export const CatalogView: React.FC<CatalogViewProps> = ({ onNotify, onGoToSummary }) => {
  const { products, loading, error, refreshInventory } = useInventory();
  const { notices, hasBlockingOutOfStock, dismissNotices, removeOutOfStockItems } = useCart();

  const [query, setQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [rimFilter, setRimFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('size');
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const selectedProduct: TireProduct | null = useMemo(() => {
    if (!selectedProductId) return null;
    return products.find((p) => p.id === selectedProductId) ?? null;
  }, [products, selectedProductId]);

  const brands = useMemo(() => {
    const set = new Set(products.map((p) => p.brand));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const rims = useMemo(() => {
    const set = new Set(products.map((p) => p.rim));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (brandFilter !== 'ALL' && p.brand !== brandFilter) return false;
      if (rimFilter !== 'ALL' && p.rim !== rimFilter) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (!q) return true;
      const brandAlias = p.brand.toLowerCase() === 'kumo' ? 'kumho' : '';
      const haystack =
        `${p.brand} ${brandAlias} ${p.model} ${p.size} ${p.rim} ${p.category} ${p.notes ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'stock-desc') {
      sorted.sort((a, b) => b.stock - a.stock);
    } else {
      sorted.sort(
        (a, b) =>
          (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0) ||
          a.size.localeCompare(b.size, 'es', { numeric: true })
      );
    }
    return sorted;
  }, [products, query, brandFilter, rimFilter, onlyInStock, sortBy]);

  const totalAvailableUnits = useMemo(
    () => products.reduce((sum, p) => sum + Math.max(0, p.stock), 0),
    [products]
  );

  const handleManualRefresh = async () => {
    setSyncing(true);
    await refreshInventory();
    setSyncing(false);
    onNotify('Stock actualizado.');
  };

  const resetFilters = () => {
    setQuery('');
    setBrandFilter('ALL');
    setRimFilter('ALL');
    setSortBy('size');
    setOnlyInStock(false);
  };

  const hasActiveFilters =
    Boolean(query) || brandFilter !== 'ALL' || rimFilter !== 'ALL' || !onlyInStock;

  return (
    <section aria-labelledby="catalog-heading">
      <div className="catalog-top-row">
        <div className="catalog-title-group">
          <h1 id="catalog-heading" className="page-title">
            Catálogo
          </h1>
          <span className="catalog-unit-count num">{totalAvailableUnits} cubiertas en stock</span>
        </div>

        <button
          type="button"
          className="btn-ghost-sm"
          onClick={handleManualRefresh}
          disabled={syncing}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {syncing ? 'Actualizando...' : 'Actualizar stock'}
        </button>
      </div>

      {notices.length > 0 && (
        <div className={`alert-box ${hasBlockingOutOfStock ? 'error' : 'warn'}`} role="alert">
          <div className="alert-header">
            <span className="alert-title-row">
              <AlertTriangle size={17} aria-hidden="true" />
              Actualizamos tu carrito según el stock vigente
            </span>
          </div>
          <ul className="alert-list">
            {notices.map((notice) => (
              <li key={`${notice.type}-${notice.productId}`}>{notice.message}</li>
            ))}
          </ul>
          <div className="alert-actions">
            {hasBlockingOutOfStock && (
              <button
                type="button"
                className="btn-alert-action"
                onClick={removeOutOfStockItems}
              >
                Quitar agotados
              </button>
            )}
            <button type="button" className="btn-alert-action" onClick={onGoToSummary}>
              Revisar mi pedido
            </button>
            {!hasBlockingOutOfStock && (
              <button type="button" className="btn-alert-action" onClick={dismissNotices}>
                Entendido
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="alert-box error" role="alert">
          <div className="alert-header">
            <span>{error}</span>
          </div>
        </div>
      )}

      <div className="catalog-controls">
        <div className="filters-strip" role="search" aria-label="Buscar neumáticos">
          <div className="input-wrap search-grow">
            <Search size={16} className="input-icon" aria-hidden="true" />
            <input
              id="search-tire"
              type="search"
              className="text-input has-icon"
              aria-label="Buscar medida o marca"
              placeholder="Buscar medida o marca (ej. 195/60 R15, Fate, Dunlop...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            id="filter-brand"
            className="select-input filter-select"
            aria-label="Filtrar por marca"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="ALL">Todas las marcas</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand.toLowerCase() === 'kumo' ? 'Kumho' : brand}
              </option>
            ))}
          </select>

          <select
            id="sort-tires"
            className="select-input filter-select"
            aria-label="Ordenar por"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
          >
            <option value="size">Ordenar: Medida</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
            <option value="stock-desc">Mayor stock</option>
          </select>

          <label className="stock-checkbox-label">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
            />
            <span>Solo con stock</span>
          </label>
        </div>

        <div className="rim-and-meta-row">
          <div className="rim-pills-bar" role="group" aria-label="Filtrar por rodado">
            <button
              type="button"
              className={`rim-pill ${rimFilter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setRimFilter('ALL')}
            >
              Todos
            </button>
            {rims.map((rim) => (
              <button
                key={rim}
                type="button"
                className={`rim-pill ${rimFilter === rim ? 'is-active' : ''}`}
                onClick={() => setRimFilter(rim)}
              >
                {rim}
              </button>
            ))}
          </div>

          <div className="results-inline-meta">
            <span>
              <strong className="num">{filteredProducts.length}</strong>{' '}
              {filteredProducts.length === 1 ? 'modelo' : 'modelos'}
            </span>
            {hasActiveFilters && (
              <button type="button" className="in-cart-link" onClick={resetFilters}>
                Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {loading && products.length === 0 ? (
        <div className="empty-state">
          <p className="empty-copy">Cargando catálogo...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-title">No encontramos esa medida</h2>
          <p className="empty-copy">Probá con otra medida o limpiá los filtros.</p>
          <button type="button" className="btn-secondary" onClick={resetFilters}>
            Ver todas
          </button>
        </div>
      ) : (
        <div className="catalog-grid">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onNotify={onNotify}
              onSelectProduct={(p) => setSelectedProductId(p.id)}
            />
          ))}
        </div>
      )}

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProductId(null)}
        onNotify={onNotify}
      />
    </section>
  );
};
