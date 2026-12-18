import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  LogOut,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { SaleRecord, TireProduct } from '../types/catalog';
import { inventoryApi } from '../services/inventoryApi';
import { useInventory } from '../context/InventoryContext';
import { formatARS, formatDateTime } from '../utils/format';

interface AdminPanelProps {
  onNotify: (message: string) => void;
}

type AdminTab = 'inventory' | 'register-sale' | 'sales-history';

const ADMIN_SESSION_KEY = 'lc_admin_pin_session';

export const AdminPanel: React.FC<AdminPanelProps> = ({ onNotify }) => {
  const { applyProductsSnapshot, refreshInventory } = useInventory();

  const [pin, setPin] = useState<string>(() => sessionStorage.getItem(ADMIN_SESSION_KEY) || '');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(Boolean(pin));

  const [activeTab, setActiveTab] = useState<AdminTab>('inventory');
  const [products, setProducts] = useState<TireProduct[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Draft edits per product row: { [id]: { stock: string, price: string } }
  const [edits, setEdits] = useState<Record<string, { stock: string; price: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  // Add new tire form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTire, setNewTire] = useState({
    brand: '',
    model: '',
    size: '',
    loadSpeed: '',
    category: 'Auto',
    price: '',
    listPrice: '',
    stock: '4',
    notes: '',
  });

  // Register sale builder
  const [saleCustomer, setSaleCustomer] = useState('');
  const [saleNotes, setSaleNotes] = useState('');
  const [saleLines, setSaleLines] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [selectedSaleProductId, setSelectedSaleProductId] = useState('');
  const [selectedSaleQty, setSelectedSaleQty] = useState(1);
  const [submittingSale, setSubmittingSale] = useState(false);

  const loadOverview = useCallback(
    async (adminPin: string) => {
      setLoading(true);
      try {
        const data = await inventoryApi.fetchAdminOverview(adminPin);
        setProducts(data.products);
        setSales(data.sales);
        applyProductsSnapshot(data.products, data.updatedAt);

        const nextEdits: Record<string, { stock: string; price: string }> = {};
        for (const p of data.products) {
          nextEdits[p.id] = { stock: String(p.stock), price: String(p.price) };
        }
        setEdits(nextEdits);
        setAuthenticated(true);
      } catch (err) {
        setAuthenticated(false);
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
        setAuthError(err instanceof Error ? err.message : 'Sesión expirada.');
      } finally {
        setLoading(false);
      }
    },
    [applyProductsSnapshot]
  );

  useEffect(() => {
    if (pin) {
      void loadOverview(pin);
    }
  }, [pin, loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      await inventoryApi.authenticateAdmin(pinInput.trim());
      sessionStorage.setItem(ADMIN_SESSION_KEY, pinInput.trim());
      setPin(pinInput.trim());
      setPinInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Clave incorrecta.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setPin('');
    setAuthenticated(false);
  };

  const handleSaveRow = async (product: TireProduct) => {
    const draft = edits[product.id];
    if (!draft) return;
    const nextStock = Math.max(0, Math.floor(Number(draft.stock)));
    const nextPrice = Math.round(Number(draft.price));
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      onNotify('Ingresá un precio mayor a 0.');
      return;
    }

    setSavingId(product.id);
    try {
      await inventoryApi.updateProduct(pin, product.id, {
        stock: nextStock,
        price: nextPrice,
      });
      await loadOverview(pin);
      onNotify(`Actualizado: ${product.brand} ${product.size} (stock: ${nextStock}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al guardar cambios.');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await inventoryApi.createProduct(pin, {
        brand: newTire.brand,
        model: newTire.model,
        size: newTire.size,
        loadSpeed: newTire.loadSpeed,
        category: newTire.category,
        price: Number(newTire.price),
        listPrice: newTire.listPrice ? Number(newTire.listPrice) : undefined,
        stock: Number(newTire.stock),
        notes: newTire.notes,
      });
      setNewTire({
        brand: '',
        model: '',
        size: '',
        loadSpeed: '',
        category: 'Auto',
        price: '',
        listPrice: '',
        stock: '4',
        notes: '',
      });
      setShowAddForm(false);
      await loadOverview(pin);
      onNotify('Neumático agregado al inventario.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo agregar el producto.');
    }
  };

  const availableForSale = products.filter((p) => p.active !== false && p.stock > 0);

  const handleAddSaleLine = () => {
    const product = products.find((p) => p.id === selectedSaleProductId);
    if (!product) return;
    const qty = Math.max(1, Math.floor(selectedSaleQty));
    setSaleLines((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id
            ? { ...l, quantity: Math.min(product.stock, l.quantity + qty) }
            : l
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, qty) }];
    });
    setSelectedSaleQty(1);
  };

  const saleTotal = saleLines.reduce((sum, line) => {
    const p = products.find((prod) => prod.id === line.productId);
    return sum + (p ? p.price * line.quantity : 0);
  }, 0);

  const handleRegisterSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleLines.length === 0) {
      onNotify('Agregá al menos un neumático a la venta.');
      return;
    }
    setSubmittingSale(true);
    try {
      const result = await inventoryApi.registerSale(pin, {
        customerName: saleCustomer,
        notes: saleNotes,
        items: saleLines,
      });
      setSaleCustomer('');
      setSaleNotes('');
      setSaleLines([]);
      await loadOverview(pin);
      await refreshInventory();
      onNotify(`Venta ${result.sale.id} registrada. El stock fue descontado del inventario.`);
      setActiveTab('sales-history');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo registrar la venta.');
    } finally {
      setSubmittingSale(false);
    }
  };

  const handleResetInventory = async () => {
    if (!window.confirm('¿Restablecer el inventario y las ventas a los valores iniciales de la planilla?')) {
      return;
    }
    try {
      await inventoryApi.resetDemoCatalog(pin);
      await loadOverview(pin);
      onNotify('Inventario restablecido a los valores iniciales.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al restablecer.');
    }
  };

  const totalStockUnits = products.reduce((sum, p) => sum + Math.max(0, p.stock), 0);
  const inStockModels = products.filter((p) => p.stock > 0).length;
  const outOfStockModels = products.length - inStockModels;
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Math.max(0, p.stock) * p.price,
    0
  );
  const totalSoldUnits = sales.reduce(
    (sum, sale) => sum + sale.items.reduce((acc, item) => acc + item.quantity, 0),
    0
  );
  const totalSoldValue = sales.reduce((sum, sale) => sum + sale.total, 0);

  if (!authenticated) {
    return (
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Lock size={22} aria-hidden="true" />
          <h1 id="admin-login-title" className="panel-heading" style={{ margin: 0 }}>
            Panel Privado de Administración
          </h1>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
          Desde este panel el vendedor administra precios, actualiza existencias y registra ventas
          confirmadas (único punto que descuenta stock del catálogo público).
        </p>

        {authError && (
          <div className="alert-box error" role="alert">
            {authError}
          </div>
        )}

        <form
          onSubmit={handleLogin}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}
        >
          <div className="field-group">
            <label htmlFor="admin-pin" className="field-label">
              Clave de acceso
            </label>
            <input
              id="admin-pin"
              type="password"
              className="text-input"
              placeholder="Ingresá la clave de administrador"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-primary">
            Ingresar al panel
          </button>
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="admin-heading">
      <div className="page-header-row">
        <div>
          <h1 id="admin-heading" className="page-title">
            Panel de Administración
          </h1>
          <p className="page-subtitle">
            Modificá stock o precios en vivo y registrá ventas confirmadas por WhatsApp o mostrador.
            Los cambios se reflejan automáticamente en los carritos activos de los clientes.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn-ghost-sm" onClick={handleResetInventory}>
            <RotateCcw size={14} aria-hidden="true" />
            Restablecer inventario
          </button>
          <button type="button" className="btn-ghost-sm" onClick={handleLogout}>
            <LogOut size={14} aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      </div>

      <div className="admin-summary-strip" aria-label="Resumen del inventario">
        <div className="admin-summary-cell">
          <span className="admin-summary-label">Cubiertas en stock</span>
          <strong className="admin-summary-value mono">{totalStockUnits} u.</strong>
          <span className="admin-summary-meta">
            {inStockModels} modelos con stock · {outOfStockModels} sin stock ({products.length} en
            lista)
          </span>
        </div>
        <div className="admin-summary-cell">
          <span className="admin-summary-label">Valor del stock</span>
          <strong className="admin-summary-value mono">{formatARS(totalInventoryValue)}</strong>
          <span className="admin-summary-meta">Valuación a precio de liquidación</span>
        </div>
        <div className="admin-summary-cell">
          <span className="admin-summary-label">Vendidas registradas</span>
          <strong className="admin-summary-value mono">{totalSoldUnits} u.</strong>
          <span className="admin-summary-meta">
            {formatARS(totalSoldValue)} en {sales.length}{' '}
            {sales.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>
      </div>

      <div className="admin-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inventory'}
          className={`admin-tab-btn ${activeTab === 'inventory' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Package size={16} aria-hidden="true" />
          Inventario ({totalStockUnits} u.)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'register-sale'}
          className={`admin-tab-btn ${activeTab === 'register-sale' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('register-sale')}
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          Registrar venta
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sales-history'}
          className={`admin-tab-btn ${activeTab === 'sales-history' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('sales-history')}
        >
          <Receipt size={16} aria-hidden="true" />
          Ventas ({totalSoldUnits} u.)
        </button>
      </div>

      {activeTab === 'inventory' && (
        <div className="admin-grid">
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowAddForm((v) => !v)}
            >
              <Plus size={16} aria-hidden="true" />
              {showAddForm ? 'Cancelar alta' : 'Agregar nuevo neumático'}
            </button>
          </div>

          {showAddForm && (
            <form className="panel-card" onSubmit={handleCreateProduct}>
              <h2 className="panel-heading">Nuevo neumático en catálogo</h2>
              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="new-brand">
                    Marca *
                  </label>
                  <input
                    id="new-brand"
                    className="text-input"
                    required
                    placeholder="Ej: Michelin"
                    value={newTire.brand}
                    onChange={(e) => setNewTire({ ...newTire, brand: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="new-model">
                    Modelo
                  </label>
                  <input
                    id="new-model"
                    className="text-input"
                    placeholder="Ej: Primacy 4"
                    value={newTire.model}
                    onChange={(e) => setNewTire({ ...newTire, model: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="new-size">
                    Medida *
                  </label>
                  <input
                    id="new-size"
                    className="text-input"
                    required
                    placeholder="Ej: 185/65 R15"
                    value={newTire.size}
                    onChange={(e) => setNewTire({ ...newTire, size: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="new-category">
                    Categoría
                  </label>
                  <select
                    id="new-category"
                    className="select-input"
                    value={newTire.category}
                    onChange={(e) => setNewTire({ ...newTire, category: e.target.value })}
                  >
                    <option value="Auto">Auto</option>
                    <option value="SUV / Camioneta">SUV / Camioneta</option>
                    <option value="Utilitario">Utilitario</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="new-price">
                    Precio unitario ARS *
                  </label>
                  <input
                    id="new-price"
                    type="number"
                    min="1"
                    className="text-input"
                    required
                    placeholder="85000"
                    value={newTire.price}
                    onChange={(e) => setNewTire({ ...newTire, price: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="new-stock">
                    Stock inicial *
                  </label>
                  <input
                    id="new-stock"
                    type="number"
                    min="0"
                    className="text-input"
                    required
                    value={newTire.stock}
                    onChange={(e) => setNewTire({ ...newTire, stock: e.target.value })}
                  />
                </div>
              </div>
              <div className="field-group" style={{ marginTop: 'var(--sp-3)' }}>
                <label className="field-label" htmlFor="new-notes">
                  Observaciones / aplicaciones
                </label>
                <input
                  id="new-notes"
                  className="text-input"
                  placeholder="Ej: Apto Gol, Onix, Cronos"
                  value={newTire.notes}
                  onChange={(e) => setNewTire({ ...newTire, notes: e.target.value })}
                />
              </div>
              <div style={{ marginTop: 'var(--sp-4)' }}>
                <button type="submit" className="btn-accent">
                  Guardar neumático
                </button>
              </div>
            </form>
          )}

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Marca y Modelo</th>
                  <th>Medida</th>
                  <th>Precio unitario ($)</th>
                  <th>Stock</th>
                  <th className="num-col">Subtotal</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const draft = edits[product.id] ?? {
                    stock: String(product.stock),
                    price: String(product.price),
                  };
                  const dirty =
                    Number(draft.stock) !== product.stock ||
                    Number(draft.price) !== product.price;
                  const rowSubtotal = Math.max(0, product.stock) * product.price;

                  return (
                    <tr key={product.id}>
                      <td>
                        <strong>{product.brand}</strong>
                        {product.model && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            {product.model}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong className="mono">{product.size}</strong>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          step="500"
                          aria-label={`Precio de ${product.brand} ${product.size}`}
                          className="inline-num-input"
                          value={draft.price}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [product.id]: { ...draft, price: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          aria-label={`Stock de ${product.brand} ${product.size}`}
                          className="inline-num-input inline-stock-input"
                          value={draft.stock}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [product.id]: { ...draft, stock: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="mono num-col">
                        <strong>{formatARS(rowSubtotal)}</strong>
                      </td>
                      <td>
                        <span
                          className={`stock-chip ${
                            product.stock <= 0 ? 'out' : product.stock <= 3 ? 'low' : 'ok'
                          }`}
                        >
                          {product.stock <= 0 ? 'Agotado' : `${product.stock} u.`}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          disabled={!dirty || savingId === product.id}
                          onClick={() => handleSaveRow(product)}
                        >
                          <Save size={14} aria-hidden="true" />
                          {savingId === product.id ? 'Guardando...' : 'Guardar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>
                    <strong>
                      Total inventario ({products.length} modelos · {inStockModels} con stock)
                    </strong>
                  </td>
                  <td className="mono">
                    <strong>{totalStockUnits} u.</strong>
                  </td>
                  <td className="mono num-col">
                    <strong>{formatARS(totalInventoryValue)}</strong>
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
          {loading && <p style={{ fontSize: '0.84rem' }}>Sincronizando inventario...</p>}
        </div>
      )}

      {activeTab === 'register-sale' && (
        <div className="sale-builder-grid">
          <div className="panel-card">
            <h2 className="panel-heading">Agregar neumáticos a la venta</h2>
            <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              Al confirmar la venta se descontarán automáticamente las unidades vendidas del
              inventario público.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              <div className="field-group">
                <label className="field-label" htmlFor="sale-product">
                  Neumático con stock
                </label>
                <select
                  id="sale-product"
                  className="select-input"
                  value={selectedSaleProductId}
                  onChange={(e) => setSelectedSaleProductId(e.target.value)}
                >
                  <option value="">Seleccioná un neumático...</option>
                  {availableForSale.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.model ? `${p.brand} ${p.model}` : p.brand} | {p.size} —{' '}
                      {formatARS(p.price)} (Stock: {p.stock})
                    </option>
                  ))}
                </select>
              </div>

              <div className="add-row">
                <div className="field-group" style={{ width: 120 }}>
                  <label className="field-label" htmlFor="sale-qty">
                    Cantidad
                  </label>
                  <input
                    id="sale-qty"
                    type="number"
                    min="1"
                    className="text-input mono"
                    value={selectedSaleQty}
                    onChange={(e) => setSelectedSaleQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ alignSelf: 'flex-end', flex: 1 }}
                  disabled={!selectedSaleProductId}
                  onClick={handleAddSaleLine}
                >
                  <Plus size={16} aria-hidden="true" />
                  Sumar a la venta
                </button>
              </div>
            </div>

            {saleLines.length > 0 && (
              <div style={{ marginTop: 'var(--sp-5)' }}>
                <div className="field-label" style={{ marginBottom: 8 }}>
                  Ítems a descontar de stock
                </div>
                <div className="cart-list">
                  {saleLines.map((line) => {
                    const p = products.find((prod) => prod.id === line.productId);
                    if (!p) return null;
                    return (
                      <div
                        key={line.productId}
                        className="cart-item-card"
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div>
                          <strong>
                            {p.brand} | {p.size}
                          </strong>
                          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                            {line.quantity} u. × {formatARS(p.price)} ={' '}
                            <strong className="mono">{formatARS(p.price * line.quantity)}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="remove-item-btn"
                          onClick={() =>
                            setSaleLines((prev) =>
                              prev.filter((l) => l.productId !== line.productId)
                            )
                          }
                          aria-label="Quitar ítem"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <form className="panel-card" onSubmit={handleRegisterSale}>
            <h2 className="panel-heading">Confirmar venta</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
              <div className="field-group">
                <label className="field-label" htmlFor="sale-customer">
                  Cliente
                </label>
                <input
                  id="sale-customer"
                  className="text-input"
                  placeholder="Ej: Juan Pérez (pedido WhatsApp)"
                  value={saleCustomer}
                  onChange={(e) => setSaleCustomer(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="sale-notes">
                  Notas internas
                </label>
                <textarea
                  id="sale-notes"
                  className="textarea-input"
                  placeholder="Ej: Retirado en local, pago transferencia..."
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                />
              </div>

              <div className="summary-grand-total" style={{ marginTop: 0 }}>
                <span className="total-label">Total venta</span>
                <span className="total-value">{formatARS(saleTotal)}</span>
              </div>

              <button
                type="submit"
                className="btn-accent"
                disabled={submittingSale || saleLines.length === 0}
              >
                <CheckCircle2 size={18} aria-hidden="true" />
                {submittingSale ? 'Registrando...' : 'Confirmar venta y descontar stock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'sales-history' && (
        <div className="panel-card">
          <h2 className="panel-heading">Historial de ventas confirmadas</h2>
          {sales.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
              Todavía no se registraron ventas desde el panel privado.
            </p>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Comprobante</th>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Detalle</th>
                    <th className="num-col">Unidades</th>
                    <th className="num-col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => {
                    const saleUnits = sale.items.reduce((acc, item) => acc + item.quantity, 0);
                    return (
                      <tr key={sale.id}>
                        <td className="mono">
                          <strong>{sale.id}</strong>
                        </td>
                        <td>{formatDateTime(sale.createdAt)}</td>
                        <td>
                          <strong>{sale.customerName}</strong>
                          {sale.notes && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                              {sale.notes}
                            </div>
                          )}
                        </td>
                        <td>
                          {sale.items.map((item, idx) => (
                            <div key={`${sale.id}-${idx}`}>
                              <span className="mono">{item.quantity}×</span> {item.brand}{' '}
                              {item.size} ({formatARS(item.unitPrice)})
                            </div>
                          ))}
                        </td>
                        <td className="mono num-col">
                          <strong>{saleUnits} u.</strong>
                        </td>
                        <td className="mono num-col">
                          <strong>{formatARS(sale.total)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>
                      <strong>
                        Total vendido ({sales.length}{' '}
                        {sales.length === 1 ? 'registro' : 'registros'})
                      </strong>
                    </td>
                    <td className="mono num-col">
                      <strong>{totalSoldUnits} u.</strong>
                    </td>
                    <td className="mono num-col">
                      <strong>{formatARS(totalSoldValue)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
