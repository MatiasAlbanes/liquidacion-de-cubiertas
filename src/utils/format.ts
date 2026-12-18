/**
 * Formats an integer ARS price deterministically as "$85.000"
 * matching Argentine commercial convention and the WhatsApp spec.
 */
export function formatARS(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${digits}`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function discountPercent(price: number, listPrice?: number): number | null {
  if (!listPrice || listPrice <= price || price <= 0) return null;
  const pct = Math.round(((listPrice - price) / listPrice) * 100);
  return pct >= 3 ? pct : null;
}
