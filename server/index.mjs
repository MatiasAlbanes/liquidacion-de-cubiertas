import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readStore, mutateStore } from './store.mjs';
import { INITIAL_PRODUCTS, INITIAL_SALES } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const DEFAULT_ADMIN_PIN_SHA256 =
  '325a5d1c7b26344cd7cf7a134bf36e16ec56cd35d0f007dca0c146e95003b6fc';

function isValidAdminPin(candidate) {
  if (typeof candidate !== 'string' || !candidate) return false;
  if (process.env.ADMIN_PIN) {
    const a = Buffer.from(candidate, 'utf8');
    const b = Buffer.from(process.env.ADMIN_PIN, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const digest = crypto.createHash('sha256').update(candidate, 'utf8').digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(digest, 'hex'),
    Buffer.from(DEFAULT_ADMIN_PIN_SHA256, 'hex')
  );
}

const app = express();
app.use(express.json());

function requireAdmin(req, res, next) {
  const pin = req.header('x-admin-pin');
  if (!isValidAdminPin(pin)) {
    return res.status(401).json({ error: 'PIN de administrador inválido.' });
  }
  return next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Public catalog endpoint: returns active products with live stock & prices
app.get('/api/products', async (_req, res) => {
  try {
    const db = await readStore();
    const activeProducts = db.products.filter((p) => p.active !== false);
    res.json({
      updatedAt: db.updatedAt,
      products: activeProducts,
    });
  } catch (error) {
    console.error('GET /api/products error:', error);
    res.status(500).json({ error: 'No se pudo cargar el inventario.' });
  }
});

// Pre-WhatsApp validation endpoint: verifies stock and prices WITHOUT deducting inventory
app.post('/api/cart/validate', async (req, res) => {
  try {
    const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const db = await readStore();
    const byId = new Map(db.products.map((p) => [p.id, p]));

    const issues = [];
    const verifiedItems = [];

    for (const item of requestedItems) {
      const product = byId.get(item.productId);
      const requestedQty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const clientPrice = Number(item.unitPrice);

      if (!product || product.active === false) {
        issues.push({
          type: 'removed',
          productId: item.productId,
          label: `${item.brand || 'Producto'} | ${item.size || ''}`.trim(),
          message: 'Este neumático ya no se encuentra disponible en el catálogo.',
        });
        continue;
      }

      if (product.stock <= 0) {
        issues.push({
          type: 'out_of_stock',
          productId: product.id,
          label: `${product.brand} | ${product.size}`,
          availableStock: 0,
          requestedQuantity: requestedQty,
          message: `${product.brand} ${product.size} se quedó sin stock. Retiralo del pedido para continuar.`,
        });
        verifiedItems.push({
          productId: product.id,
          product,
          quantity: 0,
          outOfStock: true,
        });
        continue;
      }

      let finalQty = requestedQty;
      if (requestedQty > product.stock) {
        finalQty = product.stock;
        issues.push({
          type: 'stock_adjusted',
          productId: product.id,
          label: `${product.brand} | ${product.size}`,
          availableStock: product.stock,
          requestedQuantity: requestedQty,
          message: `El stock de ${product.brand} ${product.size} cambió: ajustamos tu cantidad de ${requestedQty} a ${product.stock} disponible(s).`,
        });
      }

      if (Number.isFinite(clientPrice) && clientPrice !== product.price) {
        issues.push({
          type: 'price_changed',
          productId: product.id,
          label: `${product.brand} | ${product.size}`,
          previousPrice: clientPrice,
          currentPrice: product.price,
          message: `El precio unitario de ${product.brand} ${product.size} se actualizó de $${clientPrice.toLocaleString('es-AR')} a $${product.price.toLocaleString('es-AR')}.`,
        });
      }

      verifiedItems.push({
        productId: product.id,
        product,
        quantity: finalQty,
        outOfStock: false,
      });
    }

    const hasBlockingOutOfStock = issues.some(
      (i) => i.type === 'out_of_stock' || i.type === 'removed'
    );

    res.json({
      ok: issues.length === 0,
      hasBlockingOutOfStock,
      issues,
      verifiedItems,
      products: db.products.filter((p) => p.active !== false),
      updatedAt: db.updatedAt,
    });
  } catch (error) {
    console.error('POST /api/cart/validate error:', error);
    res.status(500).json({ error: 'No se pudo verificar el stock en este momento.' });
  }
});

// Admin auth verification
app.post('/api/admin/auth', (req, res) => {
  const { pin } = req.body || {};
  if (!isValidAdminPin(pin)) {
    return res.status(401).json({ error: 'Clave incorrecta.' });
  }
  return res.json({ authenticated: true });
});

// Admin full inventory + sales
app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const db = await readStore();
    res.json({
      updatedAt: db.updatedAt,
      products: db.products,
      sales: db.sales,
    });
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    res.status(500).json({ error: 'No se pudo cargar el panel de administración.' });
  }
});

// Admin create product
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const { brand, model, size, rim, loadSpeed, category, price, listPrice, stock, notes } =
      req.body || {};
    if (!brand || !size || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      return res.status(400).json({ error: 'Completá marca, medida y precio válido.' });
    }
    const cleanRim =
      rim || (String(size).match(/R\d+/i)?.[0]?.toUpperCase() ?? 'R15');
    const id = `${String(brand).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(size)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;

    const created = await mutateStore((db) => {
      const product = {
        id,
        brand: String(brand).trim(),
        model: String(model || 'Estándar').trim(),
        size: String(size).trim().toUpperCase(),
        rim: cleanRim,
        loadSpeed: String(loadSpeed || '').trim().toUpperCase(),
        category: String(category || 'Auto').trim(),
        price: Math.round(Number(price)),
        listPrice: Number(listPrice) > Number(price) ? Math.round(Number(listPrice)) : undefined,
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        sku: `LC-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        notes: String(notes || '').trim(),
        active: true,
        updatedAt: new Date().toISOString(),
      };
      db.products.unshift(product);
      return product;
    });

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('POST /api/admin/products error:', error);
    res.status(500).json({ error: 'No se pudo crear el neumático.' });
  }
});

// Admin update product stock, price, or status
app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const patch = req.body || {};

    const updated = await mutateStore((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) return null;

      if (patch.stock !== undefined) {
        const nextStock = Math.floor(Number(patch.stock));
        if (!Number.isFinite(nextStock) || nextStock < 0) {
          throw new Error('INVALID_STOCK');
        }
        product.stock = nextStock;
      }
      if (patch.price !== undefined) {
        const nextPrice = Math.round(Number(patch.price));
        if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
          throw new Error('INVALID_PRICE');
        }
        product.price = nextPrice;
      }
      if (patch.brand !== undefined) product.brand = String(patch.brand).trim();
      if (patch.model !== undefined) product.model = String(patch.model).trim();
      if (patch.size !== undefined) product.size = String(patch.size).trim().toUpperCase();
      if (patch.notes !== undefined) product.notes = String(patch.notes).trim();
      if (patch.active !== undefined) product.active = Boolean(patch.active);
      product.updatedAt = new Date().toISOString();
      return product;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Neumático no encontrado.' });
    }
    res.json({ product: updated });
  } catch (error) {
    if (error.message === 'INVALID_STOCK') {
      return res.status(400).json({ error: 'El stock debe ser un número entero mayor o igual a 0.' });
    }
    if (error.message === 'INVALID_PRICE') {
      return res.status(400).json({ error: 'El precio debe ser mayor a 0.' });
    }
    console.error('PATCH /api/admin/products/:id error:', error);
    res.status(500).json({ error: 'No se pudo actualizar el producto.' });
  }
});

// Admin bulk price adjustment by percentage (all catalog or by brand)
app.post('/api/admin/prices/adjust', requireAdmin, async (req, res) => {
  try {
    const percentage = Number(req.body?.percentage);
    const brand = typeof req.body?.brand === 'string' ? req.body.brand.trim() : '';
    const requestedRound = Number(req.body?.roundTo ?? 1000);
    const roundTo = [1, 100, 500, 1000].includes(requestedRound) ? requestedRound : 1000;

    if (!Number.isFinite(percentage) || percentage === 0 || percentage <= -90 || percentage > 500) {
      return res.status(400).json({
        error: 'Ingresá un porcentaje válido distinto de 0 (entre -89% y +500%).',
      });
    }

    const result = await mutateStore((db) => {
      const now = new Date().toISOString();
      const targetBrand = brand && brand.toUpperCase() !== 'ALL' ? brand.toLowerCase() : null;
      let updatedCount = 0;

      for (const product of db.products) {
        if (targetBrand && String(product.brand || '').toLowerCase() !== targetBrand) {
          continue;
        }
        const raw = product.price * (1 + percentage / 100);
        const rounded = roundTo > 1 ? Math.round(raw / roundTo) * roundTo : Math.round(raw);
        product.price = Math.max(roundTo > 1 ? roundTo : 1, rounded);
        product.updatedAt = now;
        updatedCount += 1;
      }

      return { updatedCount, products: db.products, updatedAt: now };
    });

    res.json(result);
  } catch (error) {
    console.error('POST /api/admin/prices/adjust error:', error);
    res.status(500).json({ error: 'No se pudieron actualizar los precios.' });
  }
});

// Admin register a confirmed sale -> ONLY place that deducts stock!
app.post('/api/admin/sales', requireAdmin, async (req, res) => {
  try {
    const { customerName, notes, items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Agregá al menos un neumático a la venta.' });
    }

    const result = await mutateStore((db) => {
      const byId = new Map(db.products.map((p) => [p.id, p]));
      const normalized = [];

      // Validate all items before mutating any stock
      for (const row of items) {
        const product = byId.get(row.productId);
        const qty = Math.floor(Number(row.quantity));
        if (!product) {
          throw new Error(`PRODUCT_NOT_FOUND:${row.productId}`);
        }
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`INVALID_QTY:${product.brand} ${product.size}`);
        }
        if (qty > product.stock) {
          throw new Error(
            `INSUFFICIENT_STOCK:${product.brand} ${product.size} (stock actual: ${product.stock})`
          );
        }
        normalized.push({ product, qty });
      }

      const now = new Date().toISOString();
      let total = 0;
      const saleItems = normalized.map(({ product, qty }) => {
        product.stock -= qty;
        product.updatedAt = now;
        const subtotal = product.price * qty;
        total += subtotal;
        return {
          productId: product.id,
          brand: product.brand,
          model: product.model,
          size: product.size,
          quantity: qty,
          unitPrice: product.price,
          subtotal,
        };
      });

      const sale = {
        id: `VTA-${Date.now().toString(36).toUpperCase()}`,
        createdAt: now,
        customerName: String(customerName || 'Cliente mostrador / WhatsApp').trim(),
        notes: String(notes || '').trim(),
        items: saleItems,
        total,
      };
      db.sales.unshift(sale);
      return { sale, products: db.products };
    });

    res.status(201).json(result);
  } catch (error) {
    if (String(error.message).startsWith('INSUFFICIENT_STOCK:')) {
      return res
        .status(409)
        .json({ error: `Stock insuficiente para ${error.message.replace('INSUFFICIENT_STOCK:', '')}.` });
    }
    if (String(error.message).startsWith('INVALID_QTY:')) {
      return res
        .status(400)
        .json({ error: `Cantidad inválida para ${error.message.replace('INVALID_QTY:', '')}.` });
    }
    if (String(error.message).startsWith('PRODUCT_NOT_FOUND:')) {
      return res.status(404).json({ error: 'Uno de los neumáticos seleccionados no existe.' });
    }
    console.error('POST /api/admin/sales error:', error);
    res.status(500).json({ error: 'No se pudo registrar la venta.' });
  }
});

// Admin reset demo catalog
app.post('/api/admin/reset', requireAdmin, async (_req, res) => {
  try {
    const db = await mutateStore((store) => {
      const now = new Date().toISOString();
      store.products = INITIAL_PRODUCTS.map((p) => ({ ...p, updatedAt: now }));
      store.sales = INITIAL_SALES.map((s) => ({
        ...s,
        items: s.items.map((i) => ({ ...i })),
      }));
      return store;
    });
    res.json({ products: db.products, sales: db.sales });
  } catch (error) {
    console.error('POST /api/admin/reset error:', error);
    res.status(500).json({ error: 'No se pudo restablecer el inventario.' });
  }
});

// Serve built frontend in production
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[Liquidación de Cubiertas] API escuchando en http://localhost:${PORT}`);
});
