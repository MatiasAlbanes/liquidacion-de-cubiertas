import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import type { AppView } from './types/catalog';
import { InventoryProvider } from './context/InventoryContext';
import { CartProvider } from './context/CartContext';
import { Header } from './components/Header';
import { CatalogView } from './components/CatalogView';
import { CartDrawer } from './components/CartDrawer';
import { OrderSummaryView } from './components/OrderSummaryView';
import { AdminPanel } from './components/AdminPanel';
import { SELLER_WHATSAPP_DISPLAY } from './utils/whatsapp';

function readHashView(): AppView {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'resumen') return 'summary';
  if (hash === 'admin') return 'admin';
  return 'catalog';
}

function viewToHash(view: AppView): string {
  if (view === 'summary') return '#resumen';
  if (view === 'admin') return '#admin';
  return '#catalogo';
}

const AppShell: React.FC = () => {
  const [activeView, setActiveView] = useState<AppView>(readHashView);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const navigate = useCallback((next: AppView) => {
    setActiveView(next);
    const targetHash = viewToHash(next);
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveView(readHashView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Header activeView={activeView} onNavigate={navigate} />

      <main className="container main-shell" style={{ flex: 1 }}>
        {activeView === 'catalog' && (
          <CatalogView
            onNotify={showToast}
            onGoToSummary={() => navigate('summary')}
          />
        )}
        {activeView === 'summary' && (
          <OrderSummaryView
            onBackToCatalog={() => navigate('catalog')}
            onNotify={showToast}
          />
        )}
        {activeView === 'admin' && <AdminPanel onNotify={showToast} />}
      </main>

      <CartDrawer
        onGoToSummary={() => navigate('summary')}
        showMobileBar={activeView === 'catalog'}
      />

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            WhatsApp: <span className="mono">{SELLER_WHATSAPP_DISPLAY}</span>
          </div>
          <button
            type="button"
            className="footer-admin-btn"
            onClick={() => navigate(activeView === 'admin' ? 'catalog' : 'admin')}
          >
            <Lock size={13} aria-hidden="true" />
            {activeView === 'admin' ? 'Volver al catálogo' : 'Administración'}
          </button>
        </div>
      </footer>

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <InventoryProvider>
      <CartProvider>
        <AppShell />
      </CartProvider>
    </InventoryProvider>
  );
};

export default App;
