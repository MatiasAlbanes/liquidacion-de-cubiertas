import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { TireProduct } from '../types/catalog';
import {
  inventoryApi,
  subscribeInventoryBroadcast,
} from '../services/inventoryApi';

interface InventoryContextValue {
  products: TireProduct[];
  loading: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  source: 'api' | 'local';
  refreshInventory: () => Promise<TireProduct[]>;
  applyProductsSnapshot: (products: TireProduct[], updatedAt?: string) => void;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<TireProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [source, setSource] = useState<'api' | 'local'>('api');

  const refreshInventory = useCallback(async (): Promise<TireProduct[]> => {
    try {
      const data = await inventoryApi.fetchProducts();
      setProducts(data.products);
      setLastSyncedAt(data.updatedAt);
      setSource(data.source);
      setError(null);
      return data.products;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo sincronizar el inventario.';
      setError(msg);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const applyProductsSnapshot = useCallback((nextProducts: TireProduct[], updatedAt?: string) => {
    setProducts(nextProducts.filter((p) => p.active !== false));
    setLastSyncedAt(updatedAt ?? new Date().toISOString());
    setLoading(false);
    setError(null);
  }, []);

  useEffect(() => {
    void refreshInventory();

    // Keep inventory fresh on window focus, visibility change, cross-tab admin updates, and periodic polling
    const handleFocus = () => void refreshInventory();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshInventory();
      }
    };
    const unsubscribe = subscribeInventoryBroadcast(() => {
      void refreshInventory();
    });
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshInventory();
      }
    }, 25000);

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshInventory]);

  return (
    <InventoryContext.Provider
      value={{
        products,
        loading,
        error,
        lastSyncedAt,
        source,
        refreshInventory,
        applyProductsSnapshot,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
};

export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within InventoryProvider');
  }
  return ctx;
}
