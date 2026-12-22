import type { Data, Transaction, Bill, Goal, SplitExpense, ID, Account } from "./types";
import { round2, monthKey, daysUntil, todayISO, shiftMonthKey, advanceByFrequency, uid, formatMoney } from "./format";
import { ME } from "./constants";

/* ───────────────────────── Accounts ───────────────────────── */

export function accountBalances(d: Data): Record<ID, number> {
  const bal: Record<ID, number> = {};
  for (const a of d.accounts) bal[a.id] = a.openingBalance;
  for (const t of d.transactions) {
    if (t.type === "income") bal[t.accountId] = (bal[t.accountId] ?? 0) + t.amount;
    else if (t.type === "expense") bal[t.accountId] = (bal[t.accountId] ?? 0) - t.amount;
    else {
      bal[t.accountId] = (bal[t.accountId] ?? 0) - t.amount;
      if (t.toAccountId) bal[t.toAccountId] = (bal[t.toAccountId] ?? 0) + t.amount;
    }
  }
  for (const k of Object.keys(bal)) bal[k] = round2(bal[k]);
  return bal;
}

export function netWorth(d: Data, balances = accountBalances(d)) {
  let assets = 0;
  let liabilities = 0;
  for (const a of d.accounts) {
    if (a.archived) continue;
    const b = balances[a.id] ?? 0;
    if (b >= 0) assets += b;
    else liabilities += -b;
  }
  return { assets: round2(assets), liabilities: round2(liabilities), net: round2(assets - liabilities) };
}

export const ACCOUNT_KIND_LABEL: Record<Account["kind"], string> = {
  bank: "Bank account",
  savings: "Savings",
  cash: "Cash",
  wallet: "E-wallet",
  card: "Credit card",
};

/* ───────────────────────── Months & categories ───────────────────────── */

export function monthTransactions(d: Data, key: string): Transaction[] {
  return d.transactions.filter((t) => monthKey(t.date) === key);
}

export function monthTotals(d: Data, key: string) {
  let income = 0;
  let expense = 0;
  for (const t of d.transactions) {
    if (monthKey(t.date) !== key) continue;
    if (t.type === "income") income += t.amount;
    else if (t.type === "expense") expense += t.amount;
  }
  return { income: round2(income), expense: round2(expense), net: round2(income - expense) };
}

export function categorySpending(d: Data, key: string, type: "expense" | "income" = "expense") {
  const map = new Map<string, number>();
  for (const t of d.transactions) {
    if (t.type !== type || monthKey(t.date) !== key) continue;
    const k = t.categoryId ?? "__none";
    map.set(k, (map.get(k) ?? 0) + t.amount);
  }
  const total = [...map.values()].reduce((s, v) => s + v, 0);
  return [...map.entries()]
    .map(([id, amount]) => {
      const c = d.categories.find((x) => x.id === id);
      return { id, name: c?.name ?? "Uncategorized", color: c?.color ?? "#64748b", icon: c?.icon ?? "circle", amount: round2(amount), pct: total ? (amount / total) * 100 : 0 };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function trend(d: Data, months = 6, endKey = monthKey(todayISO())) {
  const out: { key: string; income: number; expense: number; net: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = shiftMonthKey(endKey, -i);
    out.push({ key, ...monthTotals(d, key) });
  }
  return out;
}

/* ───────────────────────── Budgets ───────────────────────── */

export function budgetProgress(d: Data, key: string) {
  const spentBy = new Map<string, number>();
  let total = 0;
  for (const t of d.transactions) {
    if (t.type !== "expense" || monthKey(t.date) !== key) continue;
    total += t.amount;
    if (t.categoryId) spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);
  }
  return d.budgets.map((b) => {
    const spent = round2(b.categoryId ? spentBy.get(b.categoryId) ?? 0 : total);
    const cat = b.categoryId ? d.categories.find((c) => c.id === b.categoryId) : undefined;
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
    return {
      ...b,
      name: b.categoryId ? cat?.name ?? "Deleted category" : "Overall spending",
      color: cat?.color ?? "#a855f7",
      icon: cat?.icon ?? "wallet",
      spent,
      remaining: round2(b.amount - spent),
      pct,
      status: pct >= 100 ? ("over" as const) : pct >= 80 ? ("warn" as const) : ("ok" as const),
    };
  });
}

/* ───────────────────────── Bills ───────────────────────── */

export type BillStatus = "overdue" | "due-soon" | "upcoming" | "paid";

export function billStatus(b: Bill, reminderDays: number): BillStatus {
  if (!b.active) return "paid";
  const n = daysUntil(b.dueDate);
  if (n < 0) return "overdue";
  if (n <= reminderDays) return "due-soon";
  return "upcoming";
}

/** Records a bill payment on a mutable draft: optional expense transaction, history entry, next due date. */
export function applyBillPayment(d: Data, billId: ID, opts: { accountId?: ID; amount: number; date: string }) {
  const b = d.bills.find((x) => x.id === billId);
  if (!b) return;
  let txId: string | undefined;
  if (opts.accountId) {
    txId = uid();
    d.transactions.push({
      id: txId, type: "expense", amount: round2(opts.amount), accountId: opts.accountId, categoryId: b.categoryId,
      note: b.name, date: opts.date, createdAt: new Date().toISOString(), billId: b.id,
    });
  }
  b.history.unshift({ id: uid(), date: opts.date, dueDate: b.dueDate, amount: round2(opts.amount), txId });
  if (b.frequency === "once") b.active = false;
  else b.dueDate = advanceByFrequency(b.dueDate, b.frequency);
}

/** Reverses the most recent payment of a bill (on a mutable draft). */
export function undoLastBillPayment(d: Data, billId: ID) {
  const b = d.bills.find((x) => x.id === billId);
  const last = b?.history[0];
  if (!b || !last) return;
  b.history.shift();
  b.dueDate = last.dueDate;
  b.active = true;
  if (last.txId) d.transactions = d.transactions.filter((t) => t.id !== last.txId);
}

/* ───────────────────────── Goals ───────────────────────── */

export function goalSaved(g: Goal) {
  return round2(g.entries.reduce((s, e) => s + e.amount, 0));
}

export function goalMonthlyNeeded(g: Goal) {
  if (!g.targetDate) return null;
  const left = g.target - goalSaved(g);
  if (left <= 0) return 0;
  const months = Math.max(1, daysUntil(g.targetDate) / 30.44);
  return round2(left / months);
}

/* ───────────────────────── Splitting ───────────────────────── */

/** Each participant's share of an expense in currency, rounded to cents and summing exactly to the total. */
export function computeShares(e: Pick<SplitExpense, "amount" | "method" | "shares">): Record<ID, number> {
  // Equal splits include everyone listed; other methods drop people with a zero value.
  const ids = Object.keys(e.shares).filter((id) => e.method === "equal" || (e.shares[id] || 0) > 0);
  const out: Record<ID, number> = {};
  if (!ids.length) return out;
  if (e.method === "exact") {
    for (const id of ids) out[id] = round2(e.shares[id]);
    return out;
  }
  const weights = ids.map((id) => (e.method === "equal" ? 1 : e.shares[id]));
  const wsum = weights.reduce((s, w) => s + w, 0) || 1;
  const cents = Math.round(e.amount * 100);
  // Percentages are taken literally (so 50% of 60 previews as 30 even before they add up to 100).
  const denom = e.method === "percent" ? 100 : wsum;
  const target = e.method === "percent" ? Math.round((cents * wsum) / 100) : cents;
  const raw = weights.map((w) => (cents * w) / denom);
  const floor = raw.map(Math.floor);
  let rem = target - floor.reduce((s, v) => s + v, 0);
  const order = raw.map((v, i) => [v - floor[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < order.length && rem > 0; k++, rem--) floor[order[k][1]]++;
  ids.forEach((id, i) => (out[id] = floor[i] / 100));
  return out;
}

export function validateSplit(e: Pick<SplitExpense, "amount" | "method" | "shares">): string | null {
  const vals = Object.values(e.shares);
  if (!(e.amount > 0)) return "Enter an amount";
  if (Object.keys(e.shares).length === 0) return "Pick who's sharing this";
  if (e.method === "exact") {
    const sum = round2(vals.reduce((s, v) => s + (v || 0), 0));
    if (Math.abs(sum - e.amount) > 0.009) return `Amounts add up to ${sum.toFixed(2)}, not ${e.amount.toFixed(2)}`;
  }
  if (e.method === "percent") {
    const sum = round2(vals.reduce((s, v) => s + (v || 0), 0));
    if (Math.abs(sum - 100) > 0.009) return `Percentages add up to ${sum}%, not 100%`;
  }
  if (e.method === "shares" && !vals.some((v) => v > 0)) return "Give at least one person a share";
  return null;
}

/** Net balance per person within a scope (positive = is owed money). */
export function netBalances(d: Data, groupId?: ID | null): Record<ID, number> {
  const net: Record<ID, number> = {};
  const inScope = (g: ID | null) => groupId === undefined || g === groupId;
  for (const e of d.splitExpenses) {
    if (!inScope(e.groupId)) continue;
    net[e.paidBy] = (net[e.paidBy] ?? 0) + e.amount;
    for (const [id, amt] of Object.entries(computeShares(e))) net[id] = (net[id] ?? 0) - amt;
  }
  for (const s of d.settlements) {
    if (!inScope(s.groupId)) continue;
    net[s.from] = (net[s.from] ?? 0) + s.amount;
    net[s.to] = (net[s.to] ?? 0) - s.amount;
  }
  for (const k of Object.keys(net)) net[k] = round2(net[k]);
  return net;
}

/** How much each friend owes me (positive) or I owe them (negative), across everything. */
export function friendBalances(d: Data, groupId?: ID | null): Record<ID, number> {
  const bal: Record<ID, number> = {};
  const inScope = (g: ID | null) => groupId === undefined || g === groupId;
  for (const e of d.splitExpenses) {
    if (!inScope(e.groupId)) continue;
    const shares = computeShares(e);
    if (e.paidBy === ME) {
      for (const [id, amt] of Object.entries(shares)) if (id !== ME) bal[id] = (bal[id] ?? 0) + amt;
    } else if (shares[ME]) {
      bal[e.paidBy] = (bal[e.paidBy] ?? 0) - shares[ME];
    }
  }
  for (const s of d.settlements) {
    if (!inScope(s.groupId)) continue;
    if (s.from === ME) bal[s.to] = (bal[s.to] ?? 0) + s.amount;
    else if (s.to === ME) bal[s.from] = (bal[s.from] ?? 0) - s.amount;
  }
  for (const k of Object.keys(bal)) bal[k] = round2(bal[k]);
  return bal;
}

/** Fewest payments that settle a set of net balances. */
export function simplifyDebts(net: Record<ID, number>) {
  const debtors = Object.entries(net).filter(([, v]) => v < -0.004).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const creditors = Object.entries(net).filter(([, v]) => v > 0.004).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const out: { from: ID; to: ID; amount: number }[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].v, creditors[j].v);
    if (amt > 0.004) out.push({ from: debtors[i].id, to: creditors[j].id, amount: round2(amt) });
    debtors[i].v -= amt;
    creditors[j].v -= amt;
    if (debtors[i].v < 0.005) i++;
    if (creditors[j].v < 0.005) j++;
  }
  return out;
}

export function personName(d: Data, id: ID, you = "You"): string {
  if (id === ME) return you;
  return d.people.find((p) => p.id === id)?.name ?? "Removed friend";
}

/* ───────────────────────── Notifications ───────────────────────── */

export interface AppNotification {
  id: string;
  severity: "danger" | "warning" | "info" | "success";
  title: string;
  message: string;
  href: string;
}

export function computeNotifications(d: Data, includeDismissed = false): AppNotification[] {
  if (!d.settings.notifications) return [];
  const out: AppNotification[] = [];
  const cur = d.settings.currency;
  const fmt = (n: number) => formatMoney(n, cur);
  for (const b of d.bills) {
    const st = billStatus(b, d.settings.reminderDays);
    const n = daysUntil(b.dueDate);
    if (st === "overdue")
      out.push({ id: `bill-overdue:${b.id}:${b.dueDate}`, severity: "danger", title: `${b.name} is overdue`, message: `${fmt(b.amount)} was due ${-n === 1 ? "yesterday" : `${-n} days ago`}.`, href: "/bills" });
    else if (st === "due-soon")
      out.push({ id: `bill-soon:${b.id}:${b.dueDate}`, severity: "warning", title: `${b.name} due ${n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}`, message: `${fmt(b.amount)} — mark it paid once you've paid it.`, href: "/bills" });
  }
  const key = monthKey(todayISO());
  for (const b of budgetProgress(d, key)) {
    if (b.status === "over")
      out.push({ id: `budget-over:${b.id}:${key}`, severity: "danger", title: `Over budget: ${b.name}`, message: `Spent ${fmt(b.spent)} of ${fmt(b.amount)} this month.`, href: "/budgets" });
    else if (b.status === "warn")
      out.push({ id: `budget-warn:${b.id}:${key}`, severity: "warning", title: `${Math.round(b.pct)}% of ${b.name} budget used`, message: `${fmt(b.remaining)} left for this month.`, href: "/budgets" });
  }
  for (const g of d.goals) {
    if (g.target > 0 && goalSaved(g) >= g.target)
      out.push({ id: `goal-done:${g.id}`, severity: "success", title: `Goal reached: ${g.name}`, message: `You've saved ${fmt(goalSaved(g))}. Nice work!`, href: "/goals" });
  }
  const fb = friendBalances(d);
  for (const [id, v] of Object.entries(fb)) {
    if (v < -0.004)
      out.push({ id: `split-owe:${id}:${v.toFixed(2)}`, severity: "info", title: `You owe ${personName(d, id)} ${fmt(-v)}`, message: "Settle up when you can.", href: "/split" });
  }
  const rank = { danger: 0, warning: 1, info: 2, success: 3 };
  out.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return includeDismissed ? out : out.filter((n) => !d.settings.dismissedNotifications.includes(n.id));
}
