import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { ME } from "./constants";
import { emptyData } from "./data";
import { createStore } from "./store-core";
import { backupJson, parseBackup } from "./backup";
import {
  accountBalances, netWorth, monthTotals, budgetProgress, billStatus, applyBillPayment, undoLastBillPayment,
  computeShares, netBalances, friendBalances, simplifyDebts, goalSaved, goalMonthlyNeeded,
} from "./finance";
import { round2 } from "./format";
import type { Data, Goal, SplitExpense, Transaction } from "./types";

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
const tx = (t: Partial<Transaction>): Transaction => ({ id: `${t.type}${t.date}${t.amount}`, type: "expense", amount: 0, accountId: "bank", note: "", date: "2026-12-01", createdAt: "", ...t });
const cents = (n: number) => Math.round(n * 100);
const centsOf = (amounts: Record<string, number>) => Object.values(amounts).reduce((s, v) => s + cents(v), 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12)); // 10 Dec 2026, local time
});
afterEach(() => vi.useRealTimers());

/**
 * One profile exactly as version 3 writes it to the device (line breaks added), with every kind of
 * record in it. If a change to the app stops these tests passing, it would also stop the app
 * reading what people have already saved or backed up.
 */
const SAVED = `{
  "version":3,
  "accounts":[
    {"id":"acc_bank","name":"Bank","kind":"bank","openingBalance":1000,"color":"#6366f1","last4":"1234","createdAt":"2026-11-01T08:00:00.000Z"},
    {"id":"acc_card","name":"Card","kind":"card","openingBalance":-200,"creditLimit":5000,"color":"#f59e0b","createdAt":"2026-11-01T08:00:00.000Z"},
    {"id":"acc_old","name":"Old wallet","kind":"wallet","openingBalance":15.5,"color":"#10b981","archived":true,"createdAt":"2026-11-01T08:00:00.000Z"}
  ],
  "categories":[
    {"id":"cat_salary","name":"Salary","type":"income","color":"#10b981","icon":"briefcase"},
    {"id":"cat_food","name":"Food & Dining","type":"expense","color":"#f97316","icon":"utensils"},
    {"id":"cat_rent","name":"Rent & Housing","type":"expense","color":"#6366f1","icon":"home"}
  ],
  "transactions":[
    {"id":"tx_1","type":"income","amount":4500,"accountId":"acc_bank","categoryId":"cat_salary","note":"Salary","date":"2026-12-01","createdAt":"2026-12-01T08:00:00.000Z"},
    {"id":"tx_2","type":"expense","amount":42.75,"accountId":"acc_card","categoryId":"cat_food","note":"Dinner","date":"2026-12-03","createdAt":"2026-12-03T19:00:00.000Z"},
    {"id":"tx_3","type":"transfer","amount":150,"accountId":"acc_bank","toAccountId":"acc_card","note":"Card payment","date":"2026-12-04","createdAt":"2026-12-04T08:00:00.000Z"},
    {"id":"tx_4","type":"expense","amount":30,"accountId":"acc_bank","note":"","date":"2026-11-30","createdAt":"2026-11-30T08:00:00.000Z"},
    {"id":"f3bf9413-2a6d-46d1-bc87-e0a9a59da9c5","type":"expense","amount":900,"accountId":"acc_bank","categoryId":"cat_rent","note":"Rent","date":"2026-12-01","createdAt":"2026-12-10T08:00:00.000Z","billId":"bill_1"},
    {"id":"rec:rec_1:2026-12-07","type":"expense","amount":9.99,"accountId":"acc_card","categoryId":"cat_food","note":"Lunch plan","date":"2026-12-07","createdAt":"2026-12-10T08:00:00.000Z","recurringId":"rec_1"}
  ],
  "recurring":[
    {"id":"rec_1","type":"expense","amount":9.99,"accountId":"acc_card","categoryId":"cat_food","note":"Lunch plan","frequency":"weekly","nextDate":"2026-12-14","anchorDay":7,"createdAt":"2026-12-01T08:00:00.000Z"},
    {"id":"rec_2","type":"income","amount":100,"accountId":"acc_bank","note":"Allowance","frequency":"monthly","nextDate":"2027-01-31","anchorDay":31,"endDate":"2027-06-30","paused":true,"createdAt":"2026-12-01T08:00:00.000Z"}
  ],
  "budgets":[
    {"id":"bud_1","categoryId":"cat_food","amount":60},
    {"id":"bud_2","categoryId":null,"amount":2000}
  ],
  "bills":[
    {"id":"bill_1","name":"Rent","amount":900,"categoryId":"cat_rent","accountId":"acc_bank","dueDate":"2026-12-30","frequency":"monthly","active":true,"history":[{"id":"166ef0c9-9a20-4e2a-ba28-2e0a7640f4a9","date":"2026-12-01","dueDate":"2026-11-30","amount":900,"txId":"f3bf9413-2a6d-46d1-bc87-e0a9a59da9c5"}],"createdAt":"2026-11-01T08:00:00.000Z","anchorDay":30},
    {"id":"bill_2","name":"Fine","amount":50,"dueDate":"2026-12-20","frequency":"once","active":true,"history":[],"createdAt":"2026-11-01T08:00:00.000Z"}
  ],
  "goals":[
    {"id":"goal_1","name":"Trip","target":1200,"color":"#06b6d4","targetDate":"2027-06-10","entries":[{"id":"ge_2","date":"2026-12-05","amount":-100,"note":"Car repair"},{"id":"ge_1","date":"2026-12-01","amount":500}],"createdAt":"2026-11-01T08:00:00.000Z"}
  ],
  "people":[
    {"id":"p_a","name":"Alex","contact":"alex@example.com","createdAt":"2026-11-01T08:00:00.000Z"},
    {"id":"p_b","name":"Bo","createdAt":"2026-11-01T08:00:00.000Z"}
  ],
  "groups":[
    {"id":"g_1","name":"Flat","emoji":"🏠","memberIds":["me","p_a","p_b"],"createdAt":"2026-11-01T08:00:00.000Z"}
  ],
  "splitExpenses":[
    {"id":"se_1","groupId":"g_1","description":"Groceries","amount":100,"paidBy":"me","method":"equal","shares":{"me":1,"p_a":1,"p_b":1},"date":"2026-12-02","createdAt":"2026-12-02T08:00:00.000Z"},
    {"id":"se_2","groupId":null,"description":"Taxi","amount":45.55,"paidBy":"p_a","method":"shares","shares":{"me":2,"p_a":1},"date":"2026-12-03","note":"Airport","createdAt":"2026-12-03T08:00:00.000Z"}
  ],
  "settlements":[
    {"id":"set_1","groupId":"g_1","from":"p_b","to":"me","amount":10,"date":"2026-12-06","note":"Cash","createdAt":"2026-12-06T08:00:00.000Z"}
  ],
  "settings":{"userName":"Sam","currency":"AED","notifications":true,"reminderDays":5,"dismissedNotifications":["bill:bill_2:2026-12-20"],"isDemo":false}
}`;
const PROFILES = '[{"id":"default","name":"Personal"},{"id":"prof_1f6e5d93","name":"Work"}]';

describe("saved data", () => {
  const open = () => {
    const s = memoryStorage({ mm_v3_profiles: PROFILES, mm_v3_active_profile: "prof_1f6e5d93", "mm_v3_data:default": JSON.stringify(emptyData()), "mm_v3_data:prof_1f6e5d93": SAVED });
    return { s, store: createStore({ storage: s, migrateLegacyData: true }) };
  };
  it("opens on the profile that was in use, with every record as it was saved", () => {
    const { s, store } = open();
    expect(store.getSnapshot().profiles).toEqual([{ id: "default", name: "Personal" }, { id: "prof_1f6e5d93", name: "Work" }]);
    expect(store.getSnapshot().activeId).toBe("prof_1f6e5d93");
    expect(store.getData()).toEqual(JSON.parse(SAVED));
    // Nothing is due, so opening must not write anything either.
    expect(store.recordDue()).toBe(0);
    expect(s.map.get("mm_v3_data:prof_1f6e5d93")).toBe(SAVED);
    expect(s.map.get("mm_v3_profiles")).toBe(PROFILES);
  });
  it("works out the same figures from it", () => {
    const d = open().store.getData();
    expect(accountBalances(d)).toEqual({ acc_bank: 4420, acc_card: -102.74, acc_old: 15.5 });
    expect(netWorth(d)).toEqual({ assets: 4420, liabilities: 102.74, net: 4317.26 });
    expect(monthTotals(d, "2026-12")).toEqual({ income: 4500, expense: 952.74, net: 3547.26 });
    expect(budgetProgress(d, "2026-12").map((b) => [b.name, b.spent, b.remaining, b.status])).toEqual([["Food & Dining", 52.74, 7.26, "warn"], ["Overall spending", 952.74, 1047.26, "ok"]]);
    expect(d.bills.map((b) => [b.dueDate, billStatus(b, d.settings.reminderDays), b.history.length])).toEqual([["2026-12-30", "upcoming", 1], ["2026-12-20", "upcoming", 0]]);
    expect(goalSaved(d.goals[0])).toBe(400);
    expect(friendBalances(d)).toEqual({ p_a: 2.96, p_b: 23.33 });
  });
  it("comes back unchanged from a backup, wrapped as the app writes it or bare", () => {
    const d: Data = JSON.parse(SAVED);
    const file = backupJson(d, "Work");
    expect(JSON.parse(file)).toEqual({ app: "money-manager", format: 3, exportedAt: expect.any(String), profile: "Work", data: d });
    expect(parseBackup(file)).toEqual(d);
    expect(parseBackup(SAVED)).toEqual(d);
  });
  it("is still there after a restore and a restart", () => {
    const s = memoryStorage();
    createStore({ storage: s }).replaceData(parseBackup(backupJson(JSON.parse(SAVED), "Work")));
    expect(createStore({ storage: s }).getData()).toEqual(JSON.parse(SAVED));
  });
});

describe("split sums", () => {
  const people = ["a", "b", "c", "d", "e", "f", "g"];
  const among = (values: number[]) => Object.fromEntries(values.map((v, i) => [people[i], v]));
  it("add up to the total to the cent, however it is divided", () => {
    for (const amount of [0.01, 0.05, 1, 9.99, 10, 100, 1234.57]) {
      for (let n = 1; n <= people.length; n++) {
        const equal = Object.values(computeShares({ amount, method: "equal", shares: among(Array(n).fill(1)) }));
        expect(equal.reduce((s, v) => s + cents(v), 0)).toBe(cents(amount));
        // Nobody pays more than a cent above anyone else.
        expect(cents(Math.max(...equal)) - cents(Math.min(...equal))).toBeLessThanOrEqual(1);
        const weights = Array.from({ length: n }, (_, i) => i + 1);
        expect(centsOf(computeShares({ amount, method: "shares", shares: among(weights) }))).toBe(cents(amount));
      }
      for (const percent of [[50, 50], [1, 99], [33.33, 33.33, 33.34], [12.5, 37.5, 50], [10, 20, 30, 40]]) {
        expect(centsOf(computeShares({ amount, method: "percent", shares: among(percent) }))).toBe(cents(amount));
      }
    }
  });
  it("cancel out across a group, and match what each friend owes me", () => {
    const d = emptyData();
    const e = (x: Pick<SplitExpense, "id" | "amount" | "paidBy" | "method" | "shares">): SplitExpense => ({ groupId: "g", description: "", date: "2026-12-01", createdAt: "", ...x });
    d.splitExpenses = [
      e({ id: "1", amount: 100, paidBy: ME, method: "equal", shares: { [ME]: 1, a: 1, b: 1 } }),
      e({ id: "2", amount: 45.55, paidBy: "a", method: "shares", shares: { [ME]: 2, a: 1, b: 3 } }),
      e({ id: "3", amount: 80.01, paidBy: "b", method: "percent", shares: { [ME]: 33.33, a: 33.33, b: 33.34 } }),
      e({ id: "4", amount: 20, paidBy: ME, method: "exact", shares: { a: 12.5, b: 7.5 } }),
    ];
    d.settlements = [{ id: "s", groupId: "g", from: "a", to: ME, amount: 10, date: "2026-12-02", createdAt: "" }];
    const net = netBalances(d, "g");
    expect(net).toEqual({ [ME]: 34.81, a: -24.54, b: -10.27 });
    expect(centsOf(net)).toBe(0);
    const friends = friendBalances(d, "g");
    expect(friends).toEqual({ a: 20.65, b: 14.16 });
    expect(centsOf(friends)).toBe(cents(net[ME]));
    expect(simplifyDebts(net)).toEqual([{ from: "a", to: ME, amount: 24.54 }, { from: "b", to: ME, amount: 10.27 }]);
  });
  it("are settled in full by the suggested payments", () => {
    for (const net of [
      { a: 30, b: -10, c: -20 },
      { a: 6, b: 4, c: -4, d: -3, e: -3 },
      { a: 33.34, b: 33.33, c: -66.67 },
      { a: 100.1, b: -50.05, c: -25.03, d: -25.02 },
      { a: 0.01, b: -0.01, c: 0 },
    ] as Record<string, number>[]) {
      const left = { ...net };
      const plan = simplifyDebts(net);
      for (const p of plan) {
        expect(p.amount).toBeGreaterThan(0);
        left[p.from] = round2(left[p.from] + p.amount);
        left[p.to] = round2(left[p.to] - p.amount);
      }
      expect(Object.values(left).map(cents)).toEqual(Object.keys(net).map(() => 0));
      expect(plan.length).toBeLessThan(Object.keys(net).length);
    }
  });
});

describe("bill dates", () => {
  const payOnTime = (d: Data, times: number) => Array.from({ length: times }, () => (applyBillPayment(d, "b", { amount: 1, date: d.bills[0].dueDate }), d.bills[0].dueDate));
  it("bring a yearly bill back to 29 February in the next leap year", () => {
    const d = base();
    d.bills = [{ id: "b", name: "Insurance", amount: 300, dueDate: "2028-02-29", frequency: "yearly", active: true, history: [], createdAt: "" }];
    expect(payOnTime(d, 4)).toEqual(["2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
  });
  it("bring a quarterly bill back to the 30th after February", () => {
    const d = base();
    d.bills = [{ id: "b", name: "Water", amount: 30, dueDate: "2026-11-30", frequency: "quarterly", active: true, history: [], createdAt: "" }];
    expect(payOnTime(d, 3)).toEqual(["2027-02-28", "2027-05-30", "2027-08-30"]);
  });
  it("make a paid one-time bill due again when the payment is undone", () => {
    const d = base();
    d.bills = [{ id: "b", name: "Fine", amount: 50, dueDate: "2026-12-12", frequency: "once", active: true, history: [], createdAt: "" }];
    applyBillPayment(d, "b", { accountId: "bank", amount: 50, date: "2026-12-10" });
    expect([d.bills[0].active, accountBalances(d).bank]).toEqual([false, 950]);
    undoLastBillPayment(d, "b");
    expect(d.bills[0]).toMatchObject({ active: true, dueDate: "2026-12-12", history: [] });
    expect([d.transactions.length, accountBalances(d).bank]).toEqual([0, 1000]);
  });
});

describe("budget limits", () => {
  const foodBudgetAfterSpending = (amount: number) => {
    const d = base();
    d.budgets = [{ id: "b", categoryId: "cat_food", amount: 100 }];
    d.transactions = [tx({ amount, categoryId: "cat_food" })];
    return budgetProgress(d, "2026-12")[0];
  };
  it("warn from 80% and are over from 100%", () => {
    expect(foodBudgetAfterSpending(79.99).status).toBe("ok");
    expect(foodBudgetAfterSpending(80).status).toBe("warn");
    expect(foodBudgetAfterSpending(99.99).status).toBe("warn");
    expect(foodBudgetAfterSpending(100).status).toBe("over");
    expect(foodBudgetAfterSpending(130)).toMatchObject({ spent: 130, remaining: -30, status: "over" });
  });
  it("count only spending, and only in its own month", () => {
    const d = base();
    d.budgets = [{ id: "b", categoryId: null, amount: 500 }];
    d.transactions = [
      tx({ amount: 40, date: "2027-12-31" }),
      tx({ amount: 80, date: "2028-01-01" }),
      tx({ amount: 10, date: "2028-02-29" }),
      tx({ amount: 20, date: "2028-03-01" }),
      tx({ type: "income", amount: 1000, date: "2028-02-10" }),
      tx({ type: "transfer", amount: 150, toAccountId: "card", date: "2028-02-11" }),
    ];
    expect(["2027-12", "2028-01", "2028-02", "2028-03"].map((m) => budgetProgress(d, m)[0].spent)).toEqual([40, 80, 10, 20]);
    expect(monthTotals(d, "2028-02")).toEqual({ income: 1000, expense: 10, net: 990 });
  });
  it("aren't touched by moving money between my own accounts, and neither is net worth", () => {
    const d = base();
    const before = netWorth(d).net;
    d.transactions = [tx({ type: "transfer", amount: 150, toAccountId: "card" })];
    expect(accountBalances(d)).toEqual({ bank: 850, card: -50 });
    expect(netWorth(d).net).toBe(before);
    expect(monthTotals(d, "2026-12")).toEqual({ income: 0, expense: 0, net: 0 });
  });
});

describe("goal pace", () => {
  const goal = (saved: number[], targetDate?: string): Goal => ({ id: "g", name: "Trip", target: 1000, color: "", createdAt: "", targetDate, entries: saved.map((amount, i) => ({ id: String(i), date: "", amount })) });
  it("has no monthly figure without a date, and none left once the goal is reached", () => {
    expect(goalMonthlyNeeded(goal([400]))).toBeNull();
    expect(goalMonthlyNeeded(goal([1000], "2027-06-10"))).toBe(0);
    expect(goalMonthlyNeeded(goal([900, 300], "2027-06-10"))).toBe(0);
  });
  it("asks for all that is left when the date is under a month away or has passed", () => {
    expect(goalMonthlyNeeded(goal([400], "2026-12-20"))).toBe(600);
    expect(goalMonthlyNeeded(goal([400], "2026-11-01"))).toBe(600);
  });
  it("adds deposits and withdrawals without stray fractions of a cent", () => {
    expect(goalSaved(goal([0.1, 0.2, -0.05]))).toBe(0.25);
  });
});
