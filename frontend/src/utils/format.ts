import { format, isToday, isYesterday, parseISO } from 'date-fns';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatINR(amount: number | null | undefined, { signed = false, compact = false } = {}): string {
  const num = Number(amount ?? 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : signed && num > 0 ? '+' : '';

  if (compact) {
    if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
    if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }

  const formatted = Number.isInteger(abs) ? inrWholeFormatter.format(abs) : inrFormatter.format(abs);
  return `${sign}₹${formatted}`;
}

export function formatDateHeading(dateKey: string): string {
  try {
    const dt = parseISO(dateKey);
    if (isToday(dt)) return `Today · ${format(dt, 'dd MMM yyyy')}`;
    if (isYesterday(dt)) return `Yesterday · ${format(dt, 'dd MMM yyyy')}`;
    return format(dt, 'EEE, dd MMM yyyy');
  } catch {
    return dateKey;
  }
}

export function formatShortDate(isoOrKey: string | null | undefined): string {
  if (!isoOrKey) return '—';
  try {
    return format(parseISO(isoOrKey), 'dd MMM yyyy');
  } catch {
    return isoOrKey;
  }
}

export function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getInitials(name?: string | null): string {
  if (!name) return 'ES';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function isValidDateKey(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return false;
  const parsed = new Date(`${val.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val.trim();
}
