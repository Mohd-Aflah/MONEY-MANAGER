import type { Data, ID, Transaction } from "../types";
import { budgetProgress, categorySpending } from "../finance";
import { addDays, formatDate, monthKey, parseDate, round2, shiftMonthKey, todayISO } from "../format";
import { monthPeriod } from "./text";

/* Forecasts and warnings from plain statistics on the person's own entries. */

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export type Forecast = { spent: number; expected: number; total: number; months: number };

/**
 * Spending by the end of the month: what is spent so far plus what the same days usually add,
 * taken as the median of up to 6 earlier months. Rent on the 28th is therefore counted before it
 * happens. Null until there is an earlier month to learn from.
 */
export function forecastMonth(d: Data, today = todayISO(), categoryId?: ID | null): Forecast | null {
  const key = monthKey(today);
  const day = parseDate(today).getDate();
  let first = "9999";
  const rest = new Map<string, number>();
  let spent = 0;
  for (const t of d.transactions) {
    if (t.date < first) first = t.date;
    if (t.type !== "expense" || (categoryId && t.categoryId !== categoryId)) continue;
    const k = monthKey(t.date);
    if (k === key && t.date <= today) spent += t.amount;
    else if (k < key && parseDate(t.date).getDate() > day) rest.set(k, (rest.get(k) ?? 0) + t.amount);
  }
  const past: number[] = [];
  for (let i = 1; i <= 6; i++) {
    const k = shiftMonthKey(key, -i);
    // Leave out a month the person only started recording part-way through.
    if (first > `${k}-${String(Math.min(day + 1, 28)).padStart(2, "0")}`) break;
    past.push(rest.get(k) ?? 0);
  }
  if (!past.length) return null;
  const expected = day >= parseDate(monthPeriod(key).to).getDate() ? 0 : median(past);
  return { spent: round2(spent), expected: round2(expected), total: round2(spent + expected), months: past.length };
}

/** Recent expenses far above what the same category usually costs (robust z-score on log amounts). */
export function unusualExpenses(d: Data, today = todayISO(), days = 30): { tx: Transaction; usual: number }[] {
  const since = addDays(today, -days);
  const byCat = new Map<ID, Transaction[]>();
  for (const t of d.transactions) if (t.type === "expense" && t.categoryId) byCat.set(t.categoryId, [...(byCat.get(t.categoryId) ?? []), t]);
  const out: { tx: Transaction; usual: number }[] = [];
  for (const list of byCat.values()) {
    for (const tx of list) {
      if (tx.date < since || tx.date > today) continue;
      const others = list.filter((x) => x !== tx && x.date <= tx.date).map((x) => Math.log(x.amount));
      if (others.length < 4) continue;
      const mid = median(others);
      const spread = Math.max(0.25, 1.4826 * median(others.map((x) => Math.abs(x - mid))));
      const usual = Math.exp(mid);
      if ((Math.log(tx.amount) - mid) / spread > 3 && tx.amount > usual * 2) out.push({ tx, usual: round2(usual) });
    }
  }
  return out.sort((a, b) => b.tx.amount / b.usual - a.tx.amount / a.usual);
}

/** The same expense entered twice on one day. Repeating and bill entries can't be typed twice, so they are left out. */
export function doubleEntries(d: Data, today = todayISO(), days = 14): Transaction[] {
  const since = addDays(today, -days);
  const seen = new Set<string>();
  return d.transactions.filter((t) => {
    if (t.type !== "expense" || t.date < since || t.date > today || !t.note || t.recurringId || t.billId) return false;
    const k = [t.date, t.amount, t.accountId, t.note.toLowerCase()].join("|");
    return seen.has(k) || !seen.add(k);
  });
}

export type Insight = { id: string; tone: "info" | "good" | "warning"; title: string; message: string; href: "/budgets" | "/transactions" | "/reports" };

export function computeInsights(d: Data, fmt: (n: number) => string, today = todayISO()): Insight[] {
  const out: Insight[] = [];
  const key = monthKey(today);
  for (const t of doubleEntries(d, today).slice(0, 1))
    out.push({ id: `double:${t.id}`, tone: "warning", title: "Entered twice?", message: `${t.note} for ${fmt(t.amount)} appears twice on ${formatDate(t.date, { day: "numeric", month: "short" })}.`, href: "/transactions" });
  for (const b of budgetProgress(d, key)) {
    if (b.status === "over") continue; // Already a notification.
    const f = forecastMonth(d, today, b.categoryId);
    if (f && b.amount > 0 && f.total > b.amount * 1.02)
      out.push({ id: `pace:${b.id}`, tone: "warning", title: `${b.name} may go over budget`, message: `Heading for about ${fmt(f.total)} of ${fmt(b.amount)} this month.`, href: "/budgets" });
  }
  for (const { tx, usual } of unusualExpenses(d, today).slice(0, 2)) {
    const cat = d.categories.find((c) => c.id === tx.categoryId)?.name ?? "this category";
    out.push({ id: `unusual:${tx.id}`, tone: "info", title: `Higher than usual: ${tx.note || cat}`, message: `${fmt(tx.amount)}, while ${cat} is usually about ${fmt(usual)}.`, href: "/transactions" });
  }
  const f = forecastMonth(d, today);
  if (f && f.expected > 0)
    out.push({ id: `forecast:${key}`, tone: "info", title: `About ${fmt(f.total)} by month end`, message: `${fmt(f.spent)} spent so far, plus what the rest of a month usually costs you.`, href: "/reports" });
  const now = categorySpending(d, key);
  const before = [1, 2, 3].map((i) => categorySpending(d, shiftMonthKey(key, -i)));
  if (before.every((m) => m.length)) {
    for (const c of now) {
      const avg = before.reduce((s, m) => s + (m.find((x) => x.id === c.id)?.amount ?? 0), 0) / 3;
      if (avg > 0 && c.amount > avg * 1.4 && c.pct >= 8) {
        out.push({ id: `rise:${c.id}:${key}`, tone: "info", title: `${c.name} is up`, message: `${fmt(c.amount)} this month, against ${fmt(round2(avg))} in an average month.`, href: "/reports" });
        break;
      }
    }
  }
  return out.slice(0, 4);
}
