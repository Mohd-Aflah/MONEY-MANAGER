import type { Data, Settings, Category, Frequency } from "./types";
import { uid, todayISO, addDays, addMonths, dayOfMonth, PALETTE } from "./format";
import { ME } from "./constants";

export const DEFAULT_SETTINGS: Settings = {
  userName: "You",
  currency: "USD",
  notifications: true,
  reminderDays: 3,
  dismissedNotifications: [],
  isDemo: false,
};

export function defaultCategories(): Category[] {
  const c = (id: string, name: string, type: "income" | "expense", color: string, icon: string): Category => ({ id, name, type, color, icon });
  return [
    c("cat_salary", "Salary", "income", "#10b981", "briefcase"),
    c("cat_freelance", "Freelance", "income", "#06b6d4", "laptop"),
    c("cat_gifts_in", "Gifts", "income", "#ec4899", "gift"),
    c("cat_other_in", "Other income", "income", "#64748b", "plus-circle"),
    c("cat_food", "Food & Dining", "expense", "#f97316", "utensils"),
    c("cat_groceries", "Groceries", "expense", "#84cc16", "shopping-cart"),
    c("cat_transport", "Transport", "expense", "#06b6d4", "car"),
    c("cat_shopping", "Shopping", "expense", "#ec4899", "shopping-bag"),
    c("cat_rent", "Rent & Housing", "expense", "#6366f1", "home"),
    c("cat_utilities", "Utilities", "expense", "#f59e0b", "zap"),
    c("cat_health", "Health", "expense", "#ef4444", "heart-pulse"),
    c("cat_entertainment", "Entertainment", "expense", "#a855f7", "film"),
    c("cat_subscriptions", "Subscriptions", "expense", "#8b5cf6", "repeat"),
    c("cat_education", "Education", "expense", "#0ea5e9", "graduation-cap"),
    c("cat_travel", "Travel", "expense", "#14b8a6", "plane"),
    c("cat_other_out", "Other", "expense", "#64748b", "circle"),
  ];
}

export function emptyData(settings: Partial<Settings> = {}): Data {
  return {
    version: 3,
    accounts: [
      { id: uid(), name: "Cash", kind: "cash", openingBalance: 0, color: "#10b981", createdAt: new Date().toISOString() },
    ],
    categories: defaultCategories(),
    transactions: [],
    recurring: [],
    budgets: [],
    bills: [],
    goals: [],
    people: [],
    groups: [],
    splitExpenses: [],
    settlements: [],
    settings: { ...DEFAULT_SETTINGS, ...settings },
  };
}

export function demoData(settings: Partial<Settings> = {}): Data {
  const now = new Date().toISOString();
  const today = todayISO();
  const ago = (n: number) => addDays(today, -n);
  const d = emptyData({ ...settings, isDemo: true });
  d.accounts = [
    { id: "acc_checking", name: "Main Checking", kind: "bank", openingBalance: 2400, color: "#a855f7", last4: "4821", createdAt: now },
    { id: "acc_savings", name: "Savings", kind: "savings", openingBalance: 12500, color: "#06b6d4", last4: "9930", createdAt: now },
    { id: "acc_cash", name: "Cash", kind: "cash", openingBalance: 180, color: "#10b981", createdAt: now },
    { id: "acc_visa", name: "Visa Credit Card", kind: "card", openingBalance: -320, creditLimit: 5000, color: "#f59e0b", last4: "1187", createdAt: now },
  ];
  type T = [number, "income" | "expense", number, string, string, string];
  const rows: T[] = [
    [1, "income", 4500, "cat_salary", "acc_checking", "Monthly salary"],
    [2, "expense", 1200, "cat_rent", "acc_checking", "Rent"],
    [3, "expense", 86.4, "cat_groceries", "acc_checking", "Weekly groceries"],
    [4, "expense", 24.5, "cat_transport", "acc_visa", "Uber"],
    [5, "expense", 129.99, "cat_shopping", "acc_visa", "New headphones"],
    [6, "expense", 64.2, "cat_utilities", "acc_checking", "Electricity"],
    [7, "income", 800, "cat_freelance", "acc_checking", "Logo design project"],
    [8, "expense", 15.99, "cat_subscriptions", "acc_visa", "Netflix"],
    [9, "expense", 42, "cat_food", "acc_cash", "Dinner out"],
    [10, "expense", 55, "cat_health", "acc_checking", "Pharmacy"],
    [12, "expense", 18.5, "cat_food", "acc_cash", "Coffee & snacks"],
    // Entered twice on purpose, so the sample shows what Insights picks up.
    [12, "expense", 18.5, "cat_food", "acc_cash", "Coffee & snacks"],
    [14, "expense", 72.3, "cat_groceries", "acc_checking", "Groceries"],
    [16, "expense", 38, "cat_entertainment", "acc_visa", "Cinema"],
    [20, "expense", 45, "cat_transport", "acc_checking", "Fuel"],
    [33, "income", 4500, "cat_salary", "acc_checking", "Monthly salary"],
    [34, "expense", 1200, "cat_rent", "acc_checking", "Rent"],
    [37, "expense", 210.5, "cat_groceries", "acc_checking", "Groceries"],
    [40, "expense", 160, "cat_food", "acc_visa", "Restaurants"],
    [44, "expense", 89, "cat_shopping", "acc_visa", "Clothes"],
    [48, "expense", 61.7, "cat_utilities", "acc_checking", "Electricity"],
    [52, "expense", 120, "cat_transport", "acc_checking", "Transit pass"],
    [63, "income", 4500, "cat_salary", "acc_checking", "Monthly salary"],
    [64, "expense", 1200, "cat_rent", "acc_checking", "Rent"],
    [68, "expense", 240, "cat_groceries", "acc_checking", "Groceries"],
    [72, "expense", 340, "cat_travel", "acc_visa", "Weekend trip"],
    [75, "income", 450, "cat_freelance", "acc_checking", "Website fixes"],
    [80, "expense", 95, "cat_entertainment", "acc_visa", "Concert"],
    [93, "income", 4500, "cat_salary", "acc_checking", "Monthly salary"],
    [94, "expense", 1200, "cat_rent", "acc_checking", "Rent"],
    [99, "expense", 198, "cat_groceries", "acc_checking", "Groceries"],
    [105, "expense", 130, "cat_food", "acc_visa", "Restaurants"],
  ];
  d.transactions = rows.map(([n, type, amount, categoryId, accountId, note]) => ({
    id: uid(), type, amount, categoryId, accountId, note, date: ago(n), createdAt: now,
  }));
  d.transactions.push(
    { id: uid(), type: "transfer", amount: 500, accountId: "acc_checking", toAccountId: "acc_savings", note: "Monthly savings", date: ago(1), createdAt: now },
    { id: uid(), type: "transfer", amount: 300, accountId: "acc_checking", toAccountId: "acc_visa", note: "Card payment", date: ago(6), createdAt: now },
  );
  d.budgets = [
    { id: uid(), categoryId: null, amount: 2500 },
    { id: uid(), categoryId: "cat_food", amount: 250 },
    { id: uid(), categoryId: "cat_groceries", amount: 400 },
    { id: uid(), categoryId: "cat_transport", amount: 150 },
    { id: uid(), categoryId: "cat_shopping", amount: 150 },
    { id: uid(), categoryId: "cat_entertainment", amount: 100 },
  ];
  d.bills = [
    { id: uid(), name: "Rent", amount: 1200, categoryId: "cat_rent", accountId: "acc_checking", dueDate: addMonths(ago(2), 1), frequency: "monthly", active: true, history: [], createdAt: now },
    { id: uid(), name: "Internet", amount: 49.99, categoryId: "cat_utilities", accountId: "acc_checking", dueDate: addDays(today, 2), frequency: "monthly", active: true, history: [], createdAt: now },
    { id: uid(), name: "Phone plan", amount: 30, categoryId: "cat_utilities", accountId: "acc_visa", dueDate: addDays(today, -1), frequency: "monthly", active: true, history: [], createdAt: now },
    { id: uid(), name: "Spotify", amount: 10.99, categoryId: "cat_subscriptions", accountId: "acc_visa", dueDate: addDays(today, 9), frequency: "monthly", active: true, history: [], createdAt: now },
    { id: uid(), name: "Car insurance", amount: 540, categoryId: "cat_transport", accountId: "acc_checking", dueDate: addDays(today, 40), frequency: "yearly", active: true, history: [], createdAt: now },
  ];
  d.recurring = [
    { id: "rec_salary", type: "income", amount: 4500, accountId: "acc_checking", categoryId: "cat_salary", note: "Monthly salary", frequency: "monthly", nextDate: addMonths(ago(1), 1), anchorDay: dayOfMonth(ago(1)), createdAt: now },
    { id: "rec_savings", type: "transfer", amount: 500, accountId: "acc_checking", toAccountId: "acc_savings", note: "Monthly savings", frequency: "monthly", nextDate: addMonths(ago(1), 1), anchorDay: dayOfMonth(ago(1)), createdAt: now },
  ];
  d.goals = [
    { id: uid(), name: "Vacation", target: 3000, color: "#a855f7", targetDate: addMonths(today, 6), createdAt: now, entries: [
      { id: uid(), date: ago(60), amount: 500 }, { id: uid(), date: ago(30), amount: 400 }, { id: uid(), date: ago(2), amount: 350 },
    ] },
    { id: uid(), name: "Emergency fund", target: 10000, color: "#06b6d4", createdAt: now, entries: [{ id: uid(), date: ago(90), amount: 4200 }] },
    { id: uid(), name: "New laptop", target: 1500, color: "#f59e0b", targetDate: addMonths(today, 3), createdAt: now, entries: [{ id: uid(), date: ago(20), amount: 800 }] },
  ];
  d.people = [
    { id: "p_alex", name: "Alex", createdAt: now },
    { id: "p_sam", name: "Sam", createdAt: now },
    { id: "p_jordan", name: "Jordan", createdAt: now },
  ];
  d.groups = [
    { id: "g_flat", name: "Flatmates", emoji: "🏠", memberIds: [ME, "p_alex", "p_sam"], createdAt: now },
    { id: "g_trip", name: "Goa trip", emoji: "🏖️", memberIds: [ME, "p_alex", "p_jordan"], createdAt: now },
  ];
  d.splitExpenses = [
    { id: uid(), groupId: "g_flat", description: "Groceries", amount: 96, paidBy: ME, method: "equal", shares: { [ME]: 1, p_alex: 1, p_sam: 1 }, date: ago(3), createdAt: now },
    { id: uid(), groupId: "g_flat", description: "Internet bill", amount: 60, paidBy: "p_alex", method: "equal", shares: { [ME]: 1, p_alex: 1, p_sam: 1 }, date: ago(8), createdAt: now },
    { id: uid(), groupId: "g_trip", description: "Hotel", amount: 450, paidBy: "p_jordan", method: "equal", shares: { [ME]: 1, p_alex: 1, p_jordan: 1 }, date: ago(15), createdAt: now },
    { id: uid(), groupId: "g_trip", description: "Scooter rental", amount: 90, paidBy: ME, method: "shares", shares: { [ME]: 1, p_alex: 2, p_jordan: 0 }, date: ago(14), createdAt: now },
    { id: uid(), groupId: null, description: "Concert tickets", amount: 120, paidBy: ME, method: "equal", shares: { [ME]: 1, p_sam: 1 }, date: ago(5), createdAt: now },
  ];
  d.settlements = [
    { id: uid(), groupId: "g_flat", from: "p_sam", to: ME, amount: 12, date: ago(2), createdAt: now },
  ];
  return d;
}

/* ───────────────────────── Legacy (v2) migration ───────────────────────── */

export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function readJSON<T>(storage: KeyValueStorage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** A bill's interval as the old app wrote it: `frequency` in its sample data, `recurringInterval` ("3_months") from its own form. */
const legacyFrequency = (v: unknown): Frequency | undefined => (v === "3_months" ? "quarterly" : (["weekly", "monthly", "quarterly", "yearly"] as const).find((f) => f === v));

/** Old versions stored each profile's tables under `<key>` (default profile) or `<key>_<profileId>`. */
export function migrateLegacy(storage: KeyValueStorage, profileId = "default", currency?: string): Data | null {
  const k = (key: string) => (profileId === "default" ? key : `${key}_${profileId}`);
  const accounts = readJSON<any[]>(storage, k("mm_accounts"), []);
  const cards = readJSON<any[]>(storage, k("mm_cards"), []);
  const txs = readJSON<any[]>(storage, k("mm_local_transactions"), []);
  if (!accounts.length && !cards.length && !txs.length) return null;

  const user = readJSON<any>(storage, "mm_user", {});
  const d = emptyData({ currency: currency || (typeof user?.currency === "string" ? user.currency : "USD"), userName: user?.name || "You" });
  const now = new Date().toISOString();

  const legacyCats = readJSON<any[]>(storage, k("mm_local_categories"), []);
  const catMap = new Map<string, string>();
  for (const c of legacyCats) {
    const existing = d.categories.find((x) => x.name.toLowerCase() === String(c.name).toLowerCase() && x.type === c.type);
    if (existing) catMap.set(String(c.id), existing.id);
    else {
      const id = "cat_" + uid();
      d.categories.push({ id, name: String(c.name), type: c.type === "income" ? "income" : "expense", color: PALETTE[d.categories.length % PALETTE.length], icon: "circle" });
      catMap.set(String(c.id), id);
    }
  }

  const legacyAccounts = [
    ...accounts.map((a) => ({ ...a, _kind: a.type === "savings" ? "savings" : "bank" })),
    ...cards.map((c) => ({ ...c, _kind: "card" })),
  ];
  d.accounts = legacyAccounts.map((a, i) => ({
    id: String(a.id ?? uid()),
    name: String(a.name || "Account"),
    kind: a._kind,
    // Old card balances were usually entered as a positive "amount owed".
    openingBalance: a._kind === "card" ? -Math.abs(Number(a.balance) || 0) : Number(a.balance) || 0,
    creditLimit: a._kind === "card" ? Number(a.limit) || undefined : undefined,
    color: a.color || PALETTE[i % PALETTE.length],
    last4: a.mask ? String(a.mask).slice(-4) : undefined,
    createdAt: now,
  }));
  if (!d.accounts.length) d.accounts = emptyData().accounts;
  const fallbackAcc = d.accounts[0].id;
  // The old forms saved an entry without its account and kept the link in a list of its own.
  const txAccounts = readJSON<Record<string, unknown>>(storage, k("mm_transaction_accounts"), {});
  const known = (id: unknown) => d.accounts.some((a) => a.id === String(id));
  const accountOf = (t: any) => (known(t.accountId) ? String(t.accountId) : known(txAccounts?.[t.id]) ? String(txAccounts[t.id]) : fallbackAcc);

  d.transactions = txs
    .filter((t) => Number(t.amount) > 0)
    .map((t) => ({
      id: String(t.id ?? uid()),
      type: t.type === "income" ? "income" : "expense",
      amount: Number(t.amount),
      accountId: accountOf(t),
      categoryId: t.categoryId != null ? catMap.get(String(t.categoryId)) : undefined,
      note: String(t.description || t.note || ""),
      date: String(t.date || "").slice(0, 10) || todayISO(),
      createdAt: now,
    }));
  // Old app stored balances separately from transactions: keep the shown balance by
  // treating the stored balance as current and back-computing an opening balance.
  for (const a of d.accounts) {
    const net = d.transactions.filter((t) => t.accountId === a.id).reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
    a.openingBalance = Math.round((a.openingBalance - net) * 100) / 100;
  }

  d.budgets = readJSON<any[]>(storage, k("mm_local_budgets"), []).map((b) => ({
    id: String(b.id ?? uid()),
    categoryId: b.categoryId != null ? catMap.get(String(b.categoryId)) ?? null : null,
    amount: Number(b.amount) || 0,
  }));

  d.bills = readJSON<any[]>(storage, k("mm_local_bills"), []).map((b) => ({
    id: String(b.id ?? uid()),
    name: String(b.name || "Bill"),
    amount: Number(b.amount) || 0,
    dueDate: String(b.dueDate || todayISO()).slice(0, 10),
    frequency: legacyFrequency(b.frequency) ?? (b.isRecurring ? legacyFrequency(b.recurringInterval) ?? "monthly" : "once"),
    active: b.status !== "paid" || !!b.isRecurring,
    history: [],
    createdAt: now,
  }));

  d.goals = readJSON<any[]>(storage, k("mm_piggy_bank"), []).map((g, i) => ({
    id: String(g.id ?? uid()),
    name: String(g.name || "Goal"),
    target: Number(g.targetAmount ?? g.target) || 0,
    color: g.color || PALETTE[i % PALETTE.length],
    targetDate: g.targetDate || g.deadline ? String(g.targetDate || g.deadline).slice(0, 10) : undefined,
    entries: Number(g.currentAmount) > 0 ? [{ id: uid(), date: todayISO(), amount: Number(g.currentAmount), note: "Imported balance" }] : [],
    createdAt: now,
  }));
  d.settings.isDemo = !!storage.getItem("mm_demo_seeded_v2");
  return d;
}

/* ───────────────────────── Persistence ───────────────────────── */

const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDate = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isId = (x: unknown): x is string => typeof x === "string" && x !== "";
const isName = (x: unknown): x is string => typeof x === "string";

/** What a record needs so that no screen or calculation breaks on it. */
const VALID: Record<string, (x: Record<string, any>) => boolean> = {
  accounts: (x) => isName(x.name) && isNum(x.openingBalance) && ["bank", "savings", "cash", "wallet", "card"].includes(x.kind),
  categories: (x) => isName(x.name) && (x.type === "income" || x.type === "expense"),
  transactions: (x) => ["income", "expense", "transfer"].includes(x.type) && isNum(x.amount) && isId(x.accountId) && isDate(x.date),
  recurring: (x) => ["income", "expense", "transfer"].includes(x.type) && isNum(x.amount) && isId(x.accountId) && isDate(x.nextDate) && ["weekly", "monthly", "quarterly", "yearly"].includes(x.frequency),
  budgets: (x) => isNum(x.amount),
  bills: (x) => isName(x.name) && isNum(x.amount) && isDate(x.dueDate) && ["once", "weekly", "monthly", "quarterly", "yearly"].includes(x.frequency) && Array.isArray(x.history),
  goals: (x) => isName(x.name) && isNum(x.target) && Array.isArray(x.entries),
  people: (x) => isName(x.name),
  groups: (x) => isName(x.name) && Array.isArray(x.memberIds),
  splitExpenses: (x) => isNum(x.amount) && isId(x.paidBy) && isObj(x.shares) && isDate(x.date) && ["equal", "exact", "percent", "shares"].includes(x.method),
  settlements: (x) => isNum(x.amount) && isId(x.from) && isId(x.to) && isDate(x.date),
};

/** Fill in anything missing (older versions, hand-edited backups) and drop records too broken to use. */
export function normalize(raw: any): Data {
  const base = emptyData();
  const d: any = { ...base, ...(isObj(raw) ? raw : {}), version: 3, settings: { ...DEFAULT_SETTINGS, ...(isObj(raw?.settings) ? raw.settings : {}) } };
  for (const k of Object.keys(VALID)) {
    d[k] = Array.isArray(d[k]) ? d[k].filter((x: unknown) => isObj(x) && isId(x.id) && VALID[k](x)) : (base as any)[k];
  }
  for (const t of [...d.transactions, ...d.recurring]) if (!isName(t.note)) t.note = "";
  for (const t of d.transactions) if (!isName(t.createdAt)) t.createdAt = "";
  for (const r of d.recurring) if (!isNum(r.anchorDay)) r.anchorDay = dayOfMonth(r.nextDate);
  if (!Array.isArray(d.settings.dismissedNotifications)) d.settings.dismissedNotifications = [];
  return d as Data;
}
