import type { Frequency } from "./types";

/** Works in non-secure contexts (e.g. http://192.168.x.x on a phone) where crypto.randomUUID is missing. */
export function uid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD (never UTC, so it doesn't shift a day in other timezones). */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Parse YYYY-MM-DD as a local date. */
export function parseDate(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  if (!m) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? new Date() : d;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function addDays(iso: string, days: number): string {
  const d = parseDate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Add months, clamping to the end of shorter months (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(iso: string, months: number): string {
  const d = parseDate(iso);
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return toISODate(target);
}

/**
 * Next occurrence after `iso`. `anchorDay` is the intended day of the month, so something due on
 * the 31st goes Jan 31 → Feb 28 → Mar 31 instead of getting stuck on the 28th.
 */
export function advanceByFrequency(iso: string, f: Frequency, anchorDay?: number): string {
  const next = stepByFrequency(iso, f);
  if (!anchorDay || f === "weekly" || f === "once") return next;
  const d = parseDate(next);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(anchorDay, last));
  return toISODate(d);
}

export const dayOfMonth = (iso: string) => parseDate(iso).getDate();

function stepByFrequency(iso: string, f: Frequency): string {
  switch (f) {
    case "weekly":
      return addDays(iso, 7);
    case "monthly":
      return addMonths(iso, 1);
    case "quarterly":
      return addMonths(iso, 3);
    case "yearly":
      return addMonths(iso, 12);
    default:
      return iso;
  }
}

/** Whole days from today to the date (negative = past). */
export function daysUntil(iso: string): number {
  const a = parseDate(todayISO()).getTime();
  const b = parseDate(iso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthKeyOf(year: number, month0: number): string {
  return `${year}-${pad(month0 + 1)}`;
}

export function shiftMonthKey(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKeyOf(d.getFullYear(), d.getMonth());
}

export function monthLabel(key: string, style: "long" | "short" = "long"): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: style, year: "numeric" }).format(new Date(y, m - 1, 1));
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(undefined, opts).format(parseDate(iso));
}

/** relativeDay for the middle of a sentence: "today", "in 3 days", but still "Jan 24". */
export const relativeDayInline = (iso: string) => relativeDay(iso).replace(/^(Today|Tomorrow|Yesterday|In)\b/, (w) => w.toLowerCase());

export function relativeDay(iso: string): string {
  const n = daysUntil(iso);
  if (n === 0) return "Today";
  if (n === -1) return "Yesterday";
  if (n === 1) return "Tomorrow";
  if (n < 0 && n > -7) return `${-n} days ago`;
  if (n > 0 && n < 7) return `In ${n} days`;
  return formatDate(iso, { day: "numeric", month: "short", year: parseDate(iso).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

/** Currencies without a minor unit. */
const NO_DECIMALS = new Set(["JPY"]);

const fmtCache = new Map<string, Intl.NumberFormat>();
/** Android's JS engine ignores `notation: "compact"`, which would print $26,973.92 as "$26,973.9". */
const shortens = (f: Intl.NumberFormat) => (f.format(1234567).match(/[0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g) ?? []).length < 6;
function moneyFormatter(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}|${compact}`;
  let f = fmtCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        notation: compact ? "compact" : "standard",
        maximumFractionDigits: compact ? 1 : NO_DECIMALS.has(currency) ? 0 : 2,
        minimumFractionDigits: compact || NO_DECIMALS.has(currency) ? 0 : 2,
      });
      if (compact && !shortens(f)) f = moneyFormatter(currency, false);
    } catch {
      f = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
    }
    fmtCache.set(key, f);
  }
  return f;
}

export function formatMoney(amount: number, currency = "USD", opts: { compact?: boolean; sign?: boolean } = {}): string {
  const n = Number(amount) || 0;
  const s = moneyFormatter(currency, !!opts.compact).format(Math.abs(n) < 0.005 ? 0 : n);
  if (opts.sign && n > 0.004) return "+" + s;
  return s;
}

/** Reads "1,234.50", "1.234,50" and "12,50" alike: the last separator is the decimal one, unless it only groups thousands ("1,234") or lakhs ("1,23,456"). */
export function parseAmount(v: string | number): number {
  if (typeof v === "number") return v;
  let s = String(v).replace(/[\s\u00a0']/g, "");
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma > dot && (dot >= 0 || !/^[-+]?(\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})+,\d{3})$/.test(s))) s = s.replace(/\./g, "").replace(/,(?=.*,)/g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return parseFloat(s);
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  once: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export const REPEATS = ["weekly", "monthly", "quarterly", "yearly"] as const;

export const CURRENCIES = [
  { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British Pound" },
  { code: "INR", name: "Indian Rupee" },
  { code: "AED", name: "UAE Dirham" },
  { code: "SAR", name: "Saudi Riyal" },
  { code: "QAR", name: "Qatari Riyal" },
  { code: "KWD", name: "Kuwaiti Dinar" },
  { code: "JPY", name: "Japanese Yen" },
  { code: "CNY", name: "Chinese Yuan" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "CHF", name: "Swiss Franc" },
  { code: "SGD", name: "Singapore Dollar" },
  { code: "MYR", name: "Malaysian Ringgit" },
  { code: "PKR", name: "Pakistani Rupee" },
  { code: "BDT", name: "Bangladeshi Taka" },
  { code: "ZAR", name: "South African Rand" },
  { code: "BRL", name: "Brazilian Real" },
  { code: "MXN", name: "Mexican Peso" },
];

export const PALETTE = ["#a855f7", "#6366f1", "#06b6d4", "#10b981", "#84cc16", "#f59e0b", "#f97316", "#ef4444", "#ec4899", "#64748b"];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
