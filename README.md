# Liquidación de Cubiertas

Catálogo web de neumáticos en liquidación con carrito persistente, ficha técnica por medida, validación de stock y cierre de pedido por WhatsApp.

## Sitio publicado

- **Web:** https://matiasalbanes.github.io/liquidacion-de-cubiertas/

## Funcionalidades

- Catálogo filtrable por medida, marca, rodado y disponibilidad, con logos reales de cada marca (Fate, Dunlop, Kumho, Triangle y Firemax).
- Ficha desplegable al hacer clic en cada cubierta con especificaciones, dimensiones en mm y vehículos compatibles.
- Carrito de compras persistente en `localStorage` con control de cantidades contra stock disponible.
- Resumen del pedido y envío directo por WhatsApp con vista previa y botón de copiado (sin pagos online; enviar el mensaje no descuenta stock).
- Panel privado de administración (`#admin`, clave inicial `admin1234`) para editar stock, precios y registrar ventas confirmadas.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre la tienda en `http://localhost:5173` y la API Express en `http://localhost:3001`.

## Scripts

- `npm run dev` — inicia frontend (Vite) y backend (Express) en paralelo.
- `npm run typecheck` — verificación de tipos TypeScript.
- `npm test` — pruebas unitarias (Vitest).
- `npm run build` — genera el bundle de producción en `dist/`.
- `npm start` — sirve la aplicación compilada + API desde Express.
