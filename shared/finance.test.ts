import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { ME } from "./constants";
import { demoData, emptyData, migrateLegacy } from "./data";
import { createStore } from "./store-core";
import { backupJson, parseBackup, transactionsCsv } from "./backup";
import {
  accountBalances, netWorth, monthTotals, budgetProgress, billStatus, applyBillPayment, undoLastBillPayment,
  computeShares, validateSplit, netBalances, friendBalances, simplifyDebts, goalSaved, goalMonthlyNeeded, computeNotifications,
} from "./finance";
import { addMonths, addDays, parseDate, toISODate, advanceByFrequency, daysUntil, shiftMonthKey, round2 } from "./format";
import type { Data } from "./types";

function memoryStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), map: m };
}

function base(): Data {
  const d = emptyData();
  d.accounts = [
    { id: "bank", name: "Bank", kind: "bank", openingBalance: 1000, color: "#000", createdAt: "" },
    { id: "card", name: "Card", kind: "card", openingBalance: -200, creditLimit: 1000, color: "#000", createdAt: "" },
  ];
  return d;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12)); // 10 Dec 2026, local time
});
afterEach(() => vi.useRealTimers());

describe("dates", () => {
  it("parses and formats local dates without timezone drift", () => {
    expect(toISODate(parseDate("2026-03-01"))).toBe("2026-03-01");
  });
  it("clamps month ends", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });
  it("advances by frequency", () => {
    expect(advanceByFrequency("2026-12-10", "weekly")).toBe("2026-12-17");
    expect(advanceByFrequency("2026-12-10", "quarterly")).toBe("2027-03-10");
    expect(advanceByFrequency("2026-12-10", "yearly")).toBe("2027-12-10");
    expect(advanceByFrequency("2026-12-10", "once")).toBe("2026-12-10");
  });
  it("counts days and shifts months", () => {
    expect(daysUntil("2026-12-10")).toBe(0);
    expect(daysUntil(addDays("2026-12-10", -3))).toBe(-3);
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");
  });
});

describe("accounts", () => {
  it("applies income, expense and transfers", () => {
    const d = base();
    d.transactions = [
      { id: "1", type: "income", amount: 500, accountId: "bank", note: "", date: "2026-12-01", createdAt: "" },
      { id: "2", type: "expense", amount: 120.5, accountId: "card", note: "", date: "2026-12-02", createdAt: "" },
      { id: "3", type: "transfer", amount: 300, accountId: "bank", toAccountId: "card", note: "", date: "2026-12-03", createdAt: "" },
    ];
    const b = accountBalances(d);
    expect(b.bank).toBe(1200);
    expect(b.card).toBe(-20.5);
    expect(netWorth(d, b)).toEqual({ assets: 1200, liabilities: 20.5, net: 1179.5 });
    expect(monthTotals(d, "2026-12")).toEqual({ income: 500, expense: 120.5, net: 379.5 });
  });
  it("ignores archived accounts in net worth", () => {
    const d = base();
    d.accounts[1].archived = true;
    expect(netWorth(d).net).toBe(1000);
  });
});

describe("budgets", () => {
  it("tracks spend per category and overall for the month only", () => {
    const d = base();
    d.budgets = [{ id: "b1", categoryId: "cat_food", amount: 100 }, { id: "b2", categoryId: null, amount: 200 }];
    d.transactions = [
      { id: "1", type: "expense", amount: 85, accountId: "bank", categoryId: "cat_food", note: "", date: "2026-12-05", createdAt: "" },
      { id: "2", type: "expense", amount: 50, accountId: "bank", categoryId: "cat_food", note: "", date: "2026-11-30", createdAt: "" },
      { id: "3", type: "expense", amount: 40, accountId: "bank", categoryId: "cat_transport", note: "", date: "2026-12-06", createdAt: "" },
    ];
    const [food, all] = budgetProgress(d, "2026-12");
    expect(food).toMatchObject({ spent: 85, remaining: 15, status: "warn" });
    expect(all).toMatchObject({ spent: 125, remaining: 75, status: "ok" });
  });
});

describe("bills", () => {
  it("pays a recurring bill, records the expense, and undo restores it", () => {
    const d = base();
    d.bills = [{ id: "rent", name: "Rent", amount: 900, categoryId: "cat_rent", dueDate: "2026-12-01", frequency: "monthly", active: true, history: [], createdAt: "" }];
    expect(billStatus(d.bills[0], 3)).toBe("overdue");
    applyBillPayment(d, "rent", { accountId: "bank", amount: 900, date: "2026-12-10" });
    expect(d.bills[0].dueDate).toBe("2027-01-01");
    expect(d.transactions).toHaveLength(1);
    expect(accountBalances(d).bank).toBe(100);
    undoLastBillPayment(d, "rent");
    expect(d.bills[0].dueDate).toBe("2026-12-01");
    expect(d.transactions).toHaveLength(0);
  });
  it("closes one-time bills", () => {
    const d = base();
    d.bills = [{ id: "x", name: "Fine", amount: 50, dueDate: "2026-12-12", frequency: "once", active: true, history: [], createdAt: "" }];
    expect(billStatus(d.bills[0], 3)).toBe("due-soon");
    applyBillPayment(d, "x", { amount: 50, date: "2026-12-10" });
    expect(d.bills[0].active).toBe(false);
    expect(d.transactions).toHaveLength(0);
  });
});

describe("goals", () => {
  it("sums deposits and withdrawals and computes monthly need", () => {
    const g = { id: "g", name: "Trip", target: 1200, color: "", createdAt: "", targetDate: addMonths("2026-12-10", 6), entries: [{ id: "a", date: "", amount: 500 }, { id: "b", date: "", amount: -100 }] };
    expect(goalSaved(g)).toBe(400);
    expect(goalMonthlyNeeded(g)).toBeCloseTo(800 / 6, 0);
  });
});

describe("splitting", () => {
  it("splits equally with exact cents", () => {
    const s = computeShares({ amount: 100, method: "equal", shares: { a: 1, b: 1, c: 1 } });
    expect(Object.values(s).reduce((x, y) => x + y, 0)).toBeCloseTo(100, 10);
    expect(Object.values(s).sort()).toEqual([33.33, 33.33, 33.34]);
  });
  it("splits by shares and drops zero shares", () => {
    expect(computeShares({ amount: 90, method: "shares", shares: { a: 1, b: 2, c: 0 } })).toEqual({ a: 30, b: 60 });
  });
  it("takes percentages literally", () => {
    expect(computeShares({ amount: 60, method: "percent", shares: { a: 50, b: 30, c: 10 } })).toEqual({ a: 30, b: 18, c: 6 });
    expect(validateSplit({ amount: 60, method: "percent", shares: { a: 50, b: 30, c: 10 } })).toMatch(/90%/);
    expect(validateSplit({ amount: 60, method: "percent", shares: { a: 50, b: 50 } })).toBeNull();
  });
  it("validates exact amounts", () => {
    expect(validateSplit({ amount: 50, method: "exact", shares: { a: 20, b: 20 } })).toMatch(/40\.00/);
    expect(validateSplit({ amount: 0, method: "equal", shares: { a: 1 } })).toMatch(/amount/i);
  });
  it("computes balances on the demo data", () => {
    const d = demoData();
    expect(friendBalances(d)).toEqual({ p_alex: 72, p_sam: 80, p_jordan: -150 });
    const flat = netBalances(d, "g_flat");
    expect(flat[ME]).toBe(32);
    expect(Object.values(flat).reduce((x, y) => x + y, 0)).toBeCloseTo(0, 6);
  });
  it("simplifies debts into the fewest payments", () => {
    const plan = simplifyDebts({ a: 30, b: -10, c: -20, d: 0 });
    expect(plan).toHaveLength(2);
    expect(round2(plan.reduce((s, p) => s + p.amount, 0))).toBe(30);
    expect(plan.every((p) => p.to === "a")).toBe(true);
  });
});

describe("notifications", () => {
  it("orders overdue first and respects dismissals and the off switch", () => {
    const d = demoData();
    const list = computeNotifications(d);
    expect(list[0].severity).toBe("danger");
    d.settings.dismissedNotifications = [list[0].id];
    expect(computeNotifications(d).some((n) => n.id === list[0].id)).toBe(false);
    d.settings.notifications = false;
    expect(computeNotifications(d)).toEqual([]);
  });
});

describe("backup", () => {
  it("round-trips and rejects foreign files", () => {
    const d = demoData();
    expect(parseBackup(backupJson(d, "X")).transactions).toHaveLength(d.transactions.length);
    expect(() => parseBackup('{"x":1}')).toThrow();
  });
  it("guards CSV against formula injection", () => {
    const d = base();
    const csv = transactionsCsv(d, [{ id: "1", type: "expense", amount: 5, accountId: "bank", note: "=cmd()", date: "2026-12-01", createdAt: "" }]);
    expect(csv).toContain("'=cmd()");
  });
});

describe("store", () => {
  it("seeds demo data on first launch and persists commits per profile", () => {
    const s = memoryStorage();
    const store = createStore({ storage: s });
    expect(store.getData().settings.isDemo).toBe(true);
    store.commit((d) => void (d.settings.userName = "Aflah"));
    const again = createStore({ storage: s });
    expect(again.getData().settings.userName).toBe("Aflah");
    const id = again.createProfile("Work", "AED");
    expect(again.getSnapshot().activeId).toBe(id);
    expect(again.getData().settings.currency).toBe("AED");
    again.deleteProfile(id);
    expect(again.getSnapshot().activeId).toBe("default");
  });
  it("migrates data from the old app version", () => {
    const s = memoryStorage({
      mm_accounts: JSON.stringify([{ id: "a1", name: "Old", balance: 1000 }]),
      mm_cards: JSON.stringify([{ id: "c1", name: "Card", balance: 200, limit: 500 }]),
      mm_local_transactions: JSON.stringify([{ id: "t", type: "expense", amount: 100, date: "2026-12-01", accountId: "a1" }]),
      mm_user: JSON.stringify({ currency: "INR", name: "A" }),
    });
    const d = migrateLegacy(s)!;
    const b = accountBalances(d);
    expect(b.a1).toBe(1000);
    expect(b.c1).toBe(-200);
    expect(d.settings.currency).toBe("INR");
  });
  it("keeps what the old app's own forms saved: an entry's account, a bill's interval, a goal's deadline", () => {
    const s = memoryStorage({
      mm_accounts: JSON.stringify([{ id: "a1", name: "Bank", balance: 900 }, { id: "a2", name: "Cash", balance: 40 }]),
      // The old form saved an entry without its account and kept the link in a list of its own.
      mm_local_transactions: JSON.stringify([{ id: "t1", type: "expense", amount: 60, description: "Shop", date: "2026-12-01" }]),
      mm_transaction_accounts: JSON.stringify({ t1: "a2" }),
      mm_local_bills: JSON.stringify([
        { id: "b1", name: "Insurance", amount: 300, dueDate: "2027-03-01", status: "pending", isRecurring: true, recurringInterval: "yearly" },
        { id: "b2", name: "Water", amount: 30, dueDate: "2027-01-05", status: "pending", isRecurring: true, recurringInterval: "3_months" },
        { id: "b3", name: "Milk", amount: 5, dueDate: "2026-12-12", status: "pending", isRecurring: true, recurringInterval: "weekly" },
        { id: "b4", name: "Fine", amount: 50, dueDate: "2026-12-20", status: "pending", isRecurring: false },
      ]),
      mm_piggy_bank: JSON.stringify([{ id: 5, name: "Trip", targetAmount: 1000, currentAmount: 100, deadline: "2027-06-01" }]),
    });
    const d = migrateLegacy(s)!;
    expect(d.transactions[0].accountId).toBe("a2");
    expect(accountBalances(d)).toEqual({ a1: 900, a2: 40 });
    expect(d.accounts.map((a) => a.openingBalance)).toEqual([900, 100]);
    expect(d.bills.map((b) => b.frequency)).toEqual(["yearly", "quarterly", "weekly", "once"]);
    expect(d.goals[0].targetDate).toBe("2027-06-01");
  });
});
