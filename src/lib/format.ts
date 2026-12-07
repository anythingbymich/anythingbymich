/**
 * Indonesian localization & financial precision utilities
 * Currency: Indonesian Rupiah (Rp)
 * Number format: 1.000.000
 * Date format: DD/MM/YYYY
 * Time zone: Asia/Jakarta
 */

const JAKARTA_TZ = 'Asia/Jakarta';

/**
 * Consistent financial rounding to prevent IEEE-754 floating-point drift.
 */
export function roundDecimal(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Round IDR currency to nearest whole Rupiah.
 */
export function roundIDR(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value + Number.EPSILON);
}

/**
 * Format number with Indonesian dot thousands separator (e.g. 1.000.000).
 */
export function formatNumber(value: number, maxFractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(safe);
}

/**
 * Format currency in Indonesian Rupiah: "Rp 1.000.000"
 */
export function formatIDR(value: number, includeDecimals = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absFormatted = formatNumber(Math.abs(includeDecimals ? roundDecimal(safe, 2) : roundIDR(safe)), includeDecimals ? 2 : 0);
  return safe < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

/**
 * Return today's date in YYYY-MM-DD format strictly in Asia/Jakarta timezone.
 */
export function todayJakartaISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Add days to a YYYY-MM-DD string safely.
 */
export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return todayJakartaISO();
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Format a YYYY-MM-DD date string or epoch ms into DD/MM/YYYY in Asia/Jakarta.
 */
export function formatDateDDMMYYYY(input?: string | number | Date): string {
  if (!input) return '-';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-');
    return `${d}/${m}/${y}`;
  }
  const dateObj = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dateObj.getTime())) return String(input);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dateObj);
}

/**
 * Format YYYY-MM-DD into localized uppercase weekday & date (e.g. "JUMAT, 4 DESEMBER 2026")
 */
export function formatInvoiceLongDate(isoDate: string, lang: 'en' | 'id'): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return formatDateDDMMYYYY(isoDate);
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
  const formatted = new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    timeZone: JAKARTA_TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
  return formatted.toUpperCase();
}

/**
 * Format timestamp into DD/MM/YYYY HH:mm WIB (Asia/Jakarta).
 */
export function formatDateTimeJakarta(ms?: number): string {
  if (!ms) return '-';
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return '-';
  const datePart = formatDateDDMMYYYY(dt);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt);
  return `${datePart} ${timePart} WIB`;
}

/**
 * Generate a deterministic Firestore-safe ID (`^[a-zA-Z0-9_\-]+$`)
 */
export function generateRecordId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}
