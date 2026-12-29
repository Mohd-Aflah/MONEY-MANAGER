import { describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import type { Data } from "./types";
import { demoData } from "./data";
import { formatMoney } from "./format";
import { planQuestion, runCall, validateCall, type Call } from "./smart/assistant";
import { suggestCategory } from "./smart/categorize";
import { computeInsights, forecastMonth, unusualExpenses } from "./smart/insights";
import { parseQuickAdd } from "./smart/quick-add";
import { parseReceipt } from "./smart/receipt";
import { findPeriod, previousPeriod } from "./smart/text";
import { DEV, NOTES, UNSEEN_1, UNSEEN_2, type Case } from "./smart.eval";

const TODAY = "2026-12-29"; // a Tuesday
let d: Data;
beforeAll(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 12) });
  d = demoData();
});
afterAll(() => void vi.useRealTimers());

const fmt = (n: number) => formatMoney(n);
const same = (a: Call | null, b: Call | null) => JSON.stringify(a && Object.entries(a).sort()) === JSON.stringify(b && Object.entries(b).sort());
function score(name: string, cases: Case[]) {
  const wrong = cases.map(([q, want]) => ({ q, want, got: planQuestion(d, q, undefined, TODAY) })).filter((x) => !same(x.got, x.want));
  console.info(`${name}: ${cases.length - wrong.length}/${cases.length}`);
  for (const w of wrong) console.info(`  ${w.q}\n    want ${JSON.stringify(w.want)}\n    got  ${JSON.stringify(w.got)}`);
  return 1 - wrong.length / cases.length;
}

describe("evaluation", () => {
  it("plans the development questions", () => expect(score("Planner, development", DEV)).toBeGreaterThanOrEqual(0.95));
  it("still plans the questions that were once unseen", () => {
    expect(score("Planner, first unseen set", UNSEEN_1)).toBeGreaterThanOrEqual(0.95);
    expect(score("Planner, second unseen set", UNSEEN_2)).toBeGreaterThanOrEqual(0.95);
  });
  it("categorizes new notes", () => {
    const got = NOTES.map(([n, want]) => ({ n, want, id: suggestCategory(d, n, "expense")?.categoryId }));
    const right = got.filter((x) => x.id === x.want).length;
    const wrong = got.filter((x) => x.id && x.id !== x.want);
    console.info(`Categories: ${right}/${NOTES.length} right, ${wrong.length} wrong, ${NOTES.length - right - wrong.length} left blank`);
    for (const w of wrong) console.info(`  ${w.n}: want ${w.want}, got ${w.id}`);
    expect(right / NOTES.length).toBeGreaterThanOrEqual(0.8);
  });
});

describe("assistant answers", () => {
  const ask = (q: string, prev?: Call) => {
    const c = planQuestion(d, q, prev, TODAY);
    return runCall(d, c!, fmt, TODAY);
  };
  it("adds up exactly what is recorded", () => {
    const want = d.transactions.filter((t) => t.type === "expense" && t.date.startsWith("2026-11")).reduce((s, t) => s + t.amount, 0);
    expect(ask("how much did i spend last month").text).toBe(`You spent ${fmt(want)} last month.`);
  });
  it("finds spending by shop name", () => expect(ask("spending on netflix this month").text).toContain("$15.99"));
  it("keeps the topic in a follow-up question", () => {
    const first = ask("how much did i spend on groceries this month");
    expect(planQuestion(d, "and last month?", first.call, TODAY)).toEqual({ tool: "spending", period: "last month", category: "Groceries" });
  });
  it("answers every tool without breaking, on sample and empty data", () => {
    const empty: Data = { ...d, accounts: [], transactions: [], budgets: [], bills: [], goals: [], people: [], splitExpenses: [], settlements: [] };
    for (const [, c] of [...DEV, ...UNSEEN_1, ...UNSEEN_2]) if (c) for (const x of [d, empty]) {
      const a = runCall(x, c, fmt, TODAY);
      expect(a.text).not.toMatch(/NaN|undefined|Infinity/);
      expect(a.text.length).toBeGreaterThan(5);
    }
  });
  it("only lets known tools and plain text through from a language model", () => {
    expect(validateCall({ tool: "delete_all" })).toBeNull();
    expect(validateCall({ tool: "constructor" })).toBeNull();
    expect(validateCall("spending")).toBeNull();
    expect(validateCall({ tool: "spending", period: "last month", category: 5, evil: "x" })).toEqual({ tool: "spending", period: "last month" });
  });
});

describe("periods", () => {
  it("reads common wording", () => {
    const p = (s: string) => findPeriod(s, TODAY)?.period;
    expect(p("last month")).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(p("this week")).toMatchObject({ from: "2026-12-28", to: "2027-01-03" });
    expect(p("in march")).toMatchObject({ from: "2026-03-01", to: "2026-03-31" });
    expect(p("last 7 days")).toMatchObject({ from: "2026-12-23", to: TODAY });
    expect(p("may i ask")).toBeUndefined();
  });
  it("compares an unfinished month with the same days", () => {
    const x = previousPeriod(findPeriod("this month", "2026-12-10")!.period, "2026-12-10");
    expect(x.previous).toMatchObject({ from: "2026-11-01", to: "2026-11-10" });
    const w = previousPeriod(findPeriod("this week", TODAY)!.period, TODAY);
    expect(w.previous).toMatchObject({ from: "2026-12-21", to: "2026-12-22" });
  });
});

describe("quick add", () => {
  const p = (s: string) => parseQuickAdd(d, s, TODAY);
  it("reads amount, date, account and category", () => {
    expect(p("coffee 4.50 yesterday")).toMatchObject({ type: "expense", amount: 4.5, date: "2026-12-28", note: "Coffee", categoryId: "cat_food" });
    expect(p("Paid 1,200 for rent from main checking on 1 december")).toMatchObject({ amount: 1200, date: "2026-12-01", accountId: "acc_checking", categoryId: "cat_rent", note: "Rent" });
    expect(p("AED 35 taxi with visa")).toMatchObject({ amount: 35, accountId: "acc_visa", categoryId: "cat_transport", note: "Taxi" });
    expect(p("salary 4.5k last friday")).toMatchObject({ type: "income", amount: 4500, date: "2026-12-25", categoryId: "cat_salary" });
    expect(p("2 coffees 9.50")).toMatchObject({ amount: 9.5, note: "2 coffees" });
    expect(p("lunch 50 aed")).toMatchObject({ amount: 50, note: "Lunch" });
  });
  it("records transfers between accounts", () =>
    expect(p("move 500 from checking to savings")).toMatchObject({ type: "transfer", amount: 500, accountId: "acc_checking", toAccountId: "acc_savings" }));
  it("needs an amount", () => {
    expect(p("coffee yesterday")).toBeNull();
    expect(p("7up")).toBeNull();
  });
});

describe("receipts", () => {
  it("takes the total, not the subtotal, tax or cash given", () => {
    const text = "LULU HYPERMARKET\nTel 04 123 4567\nDate: 27/12/2026 18:22\nMilk 2L   8.50\nBread  4.25\nSubtotal 12.75\nVAT 5% 0.64\nTOTAL 13.39\nCASH 20.00\nCHANGE 6.61";
    expect(parseReceipt(d, text, TODAY)).toEqual({ amount: 13.39, date: "2026-12-27", merchant: "LULU HYPERMARKET", categoryId: "cat_groceries" });
  });
  it("leaves out what it can't read", () => expect(parseReceipt(d, "~~ ..\n??", TODAY)).toMatchObject({ amount: undefined, date: undefined, merchant: "" }));
});

describe("insights", () => {
  const tx = (date: string, amount: number, note = "x", categoryId = "cat_food") => ({ id: `${date}${amount}${note}${Math.random()}`, type: "expense" as const, amount, accountId: "acc_cash", categoryId, note, date, createdAt: "" });
  it("counts rent that is still to come in the forecast", () => {
    const x: Data = { ...d, transactions: ["09", "10", "11"].flatMap((m) => [tx(`2026-${m}-01`, 100), tx(`2026-${m}-20`, 1000, "Rent", "cat_rent")]).concat(tx("2026-12-01", 150)) };
    expect(forecastMonth(x, "2026-12-10")).toEqual({ spent: 150, expected: 1000, total: 1150, months: 3 });
    expect(forecastMonth({ ...d, transactions: [tx("2026-12-01", 5)] }, "2026-12-10")).toBeNull();
  });
  it("flags only real outliers", () => {
    const usual = [10, 12, 11, 9, 13].map((a, i) => tx(`2026-11-0${i + 1}`, a));
    expect(unusualExpenses({ ...d, transactions: [...usual, tx("2026-12-20", 14)] }, TODAY)).toHaveLength(0);
    expect(unusualExpenses({ ...d, transactions: [...usual, tx("2026-12-20", 90)] }, TODAY)).toHaveLength(1);
  });
  it("mentions an entry typed twice", () => {
    const x: Data = { ...d, budgets: [], transactions: [tx("2026-12-28", 8, "Lunch"), tx("2026-12-28", 8, "Lunch")] };
    expect(computeInsights(x, fmt, TODAY)[0].title).toBe("Entered twice?");
  });
});
