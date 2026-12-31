import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { emptyData, demoData, normalize } from "./data";
import { createStore } from "./store-core";
import { backupJson, parseBackup, transactionsCsv } from "./backup";
import { billReminders, recurringFrom, recurringPerMonth, toggleRecurring, accountBalances, applyBillPayment, applyDueRecurring, computeNotifications, removeAccount, removeCategory, undoLastBillPayment } from "./finance";
import { formatMoney, parseAmount } from "./format";
import { applyImport, parseCsv, parseCsvAmount, parseCsvDate, previewCsv } from "./csv-import";
import type { Bill, Data, Recurring } from "./types";

function memoryStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), map: m };
}
function base(): Data {
  const d = emptyData();
  d.accounts = [
    { id: "bank", name: "Bank", kind: "bank", openingBalance: 1000, color: "#000", createdAt: "" },
    { id: "save", name: "Savings", kind: "savings", openingBalance: 0, color: "#000", createdAt: "" },
  ];
  return d;
}
const rule = (r: Partial<Recurring> = {}): Recurring => ({ id: "r1", type: "expense", amount: 10, accountId: "bank", note: "Gym", frequency: "monthly", nextDate: "2026-12-01", anchorDay: 1, createdAt: "", ...r });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12));
});
afterEach(() => vi.useRealTimers());

describe("undo", () => {
  it("restores the previous data", () => {
    const store = createStore({ storage: memoryStorage() });
    const n = store.getData().transactions.length;
    const undo = store.commitUndoable((d) => void (d.transactions = []));
    expect(undo()).toBe(true);
    expect(store.getData().transactions).toHaveLength(n);
  });
  it("refuses once another profile is open, instead of overwriting it", () => {
    const store = createStore({ storage: memoryStorage() });
    const undo = store.commitUndoable((d) => void d.transactions.pop());
    store.createProfile("Work", "AED");
    expect(undo()).toBe(false);
    expect(store.getData().settings.currency).toBe("AED");
    expect(store.getData().transactions).toHaveLength(0);
  });
  it("refuses once something newer was saved", () => {
    const store = createStore({ storage: memoryStorage() });
    const undo = store.commitUndoable((d) => void d.transactions.pop());
    store.commit((d) => void (d.settings.userName = "New"));
    expect(undo()).toBe(false);
    expect(store.getData().settings.userName).toBe("New");
  });
});

describe("peek", () => {
  it("reads another profile without switching to it", () => {
    const store = createStore({ storage: memoryStorage() });
    store.createProfile("Work", "AED");
    const work = store.getSnapshot().activeId;
    store.switchProfile("default");
    expect(store.peek(work).settings.currency).toBe("AED");
    expect(store.getSnapshot().activeId).toBe("default");
    expect(store.peek("default")).toBe(store.getData());
  });
});

describe("damaged data", () => {
  it("keeps a copy of data it can't read", () => {
    const s = memoryStorage({ mm_v3_profiles: '[{"id":"default","name":"P"}]', "mm_v3_data:default": '{"accounts":[{"id"' });
    const store = createStore({ storage: s });
    store.commit((d) => void (d.settings.userName = "x"));
    expect(s.map.get("mm_v3_data:default:unreadable")).toBe('{"accounts":[{"id"');
    expect([store.takeUnreadable(), store.takeUnreadable()]).toEqual([true, false]);
  });
  it("keeps saved data when the list of profiles is lost or unreadable", () => {
    for (const list of [null, "{broken"]) {
      const s = memoryStorage();
      const first = createStore({ storage: s });
      first.replaceData(base());
      first.commit((d) => void d.transactions.push({ id: "t", type: "expense", amount: 40, accountId: "bank", note: "Mine", date: "2026-12-01", createdAt: "" }));
      if (list === null) s.removeItem("mm_v3_profiles");
      else s.setItem("mm_v3_profiles", list);
      const again = createStore({ storage: s });
      expect(again.getData().transactions.map((t) => t.note)).toEqual(["Mine"]);
      expect(accountBalances(again.getData()).bank).toBe(960);
    }
  });
  it("doesn't bring back the old app's data over newer entries when the list of profiles is lost", () => {
    const s = memoryStorage({
      mm_profiles: JSON.stringify([{ id: "default", name: "Main Profile" }, { id: "p2", name: "Work", currency: "AED" }]),
      mm_accounts: JSON.stringify([{ id: "a1", name: "Old", balance: 100 }]),
      mm_accounts_p2: JSON.stringify([{ id: "a2", name: "Old work", balance: 50 }]),
    });
    const first = createStore({ storage: s, migrateLegacyData: true });
    first.commit((d) => void d.transactions.push({ id: "t1", type: "income", amount: 5, accountId: "a1", note: "", date: "2026-12-01", createdAt: "" }));
    first.switchProfile("p2");
    first.commit((d) => void d.transactions.push({ id: "t2", type: "income", amount: 7, accountId: "a2", note: "", date: "2026-12-01", createdAt: "" }));
    s.removeItem("mm_v3_profiles");
    const again = createStore({ storage: s, migrateLegacyData: true });
    expect(again.getSnapshot().profiles.map((p) => p.id)).toEqual(["default", "p2"]);
    expect(accountBalances(again.peek("default")).a1).toBe(105);
    expect(accountBalances(again.peek("p2")).a2).toBe(57);
  });
  it("drops unusable records from a backup and keeps good ones", () => {
    const d = demoData();
    const raw = JSON.parse(backupJson(d, "x"));
    raw.data.transactions.push(null, { id: "bad" }, { id: "bad2", type: "expense", amount: "5", accountId: "a", date: "2026-01-01" });
    raw.data.bills.push({ id: "b", name: "No history", amount: 5, dueDate: "2026-01-01", frequency: "monthly" });
    delete raw.data.recurring;
    raw.data.settings.dismissedNotifications = "oops";
    const out = parseBackup(JSON.stringify(raw));
    expect(out.transactions).toHaveLength(d.transactions.length);
    expect(out.bills).toHaveLength(d.bills.length);
    expect(out.recurring).toEqual([]);
    expect(() => computeNotifications(out)).not.toThrow();
  });
  it("leaves valid data unchanged", () => {
    const d = JSON.parse(JSON.stringify(demoData()));
    expect(normalize(d)).toEqual(d);
  });
});

describe("amounts", () => {
  it("reads both decimal styles", () => {
    expect(parseAmount("12,50")).toBe(12.5);
    expect(parseAmount("1,234")).toBe(1234);
    expect(parseAmount("1,234.50")).toBe(1234.5);
    expect(parseAmount("1.234,50")).toBe(1234.5);
    expect(parseAmount("1.234.567,8")).toBe(1234567.8);
    expect(parseAmount("12,34,567.50")).toBe(1234567.5);
    expect(parseAmount("-3.5")).toBe(-3.5);
    expect(parseAmount("12.")).toBe(12);
    expect(parseAmount(".5")).toBe(0.5);
    expect(parseAmount("12abc")).toBeNaN();
    expect(parseAmount("")).toBeNaN();
  });
  it("reads lakh grouping without decimals too", () => {
    expect(parseAmount("1,00,000")).toBe(100000);
    expect(parseAmount("1,23,456")).toBe(123456);
    expect(parseAmount("10,00,000")).toBe(1000000);
    expect(parseAmount("12,34,567")).toBe(1234567);
    expect(parseAmount("-2,50,000")).toBe(-250000);
    // A comma is still the decimal mark when the groups don't fit.
    expect(parseAmount("1,23")).toBe(1.23);
    expect(parseAmount("1,234,56")).toBe(1234.56);
  });
  it("shows yen without decimals", () => {
    expect(formatMoney(1500, "JPY")).not.toMatch(/[.,]00/);
  });

  it("shows the full amount where the engine can't shorten numbers, as on Android", () => {
    const Real = Intl.NumberFormat;
    const spy = vi.spyOn(Intl, "NumberFormat").mockImplementation(function (_l: unknown, o: Intl.NumberFormatOptions = {}) {
      return new Real("en-US", { ...o, notation: "standard" });
    } as never);
    // A currency no other test uses, so the formatter isn't already cached.
    expect(formatMoney(26973.92, "CAD", { compact: true })).toMatch(/26,973\.92/);
    spy.mockRestore();
    expect(formatMoney(26973.92, "AUD", { compact: true })).not.toMatch(/973/);
  });
});

describe("month-end bills", () => {
  it("returns to the 31st after February, and undo works", () => {
    const d = base();
    const bill: Bill = { id: "b", name: "Rent", amount: 5, dueDate: "2027-01-31", frequency: "monthly", active: true, history: [], createdAt: "" };
    d.bills = [bill];
    applyBillPayment(d, "b", { amount: 5, date: "2027-01-31" });
    expect(d.bills[0].dueDate).toBe("2027-02-28");
    applyBillPayment(d, "b", { amount: 5, date: "2027-02-28" });
    expect(d.bills[0].dueDate).toBe("2027-03-31");
    undoLastBillPayment(d, "b");
    expect(d.bills[0].dueDate).toBe("2027-02-28");
  });
});

describe("repeating transactions", () => {
  it("catches up on missed dates once, and never twice", () => {
    const d = base();
    d.recurring = [rule({ nextDate: "2026-10-01" })];
    expect(applyDueRecurring(d)).toBe(3);
    expect(applyDueRecurring(d)).toBe(0);
    expect(d.transactions.map((t) => t.date)).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"]);
    expect(d.recurring[0].nextDate).toBe("2027-01-01");
    expect(accountBalances(d).bank).toBe(970);
  });
  it("doesn't bring back one that was deleted, or duplicate one another tab recorded", () => {
    const d = base();
    d.recurring = [rule()];
    applyDueRecurring(d);
    d.recurring[0].nextDate = "2026-12-01"; // a stale tab
    expect(applyDueRecurring(d)).toBe(0);
    d.transactions = [];
    expect(applyDueRecurring(d)).toBe(0);
  });
  it("respects pause, end date and the 31st", () => {
    const d = base();
    d.recurring = [rule({ id: "p", paused: true }), rule({ id: "e", frequency: "weekly", nextDate: "2026-11-20", endDate: "2026-11-30" }), rule({ id: "m", nextDate: "2026-08-31", anchorDay: 31 })];
    applyDueRecurring(d);
    const of = (id: string) => d.transactions.filter((t) => t.recurringId === id).map((t) => t.date);
    expect(of("p")).toEqual([]);
    expect(of("e")).toEqual(["2026-11-20", "2026-11-27"]);
    expect(of("m")).toEqual(["2026-08-31", "2026-09-30", "2026-10-31", "2026-11-30"]);
  });
  it("skips dates that passed while paused", () => {
    const d = base();
    d.recurring = [rule({ paused: true, nextDate: "2026-09-10", anchorDay: 10 })];
    toggleRecurring(d, "r1"); // today is the 10th, so only today's is recorded
    expect(d.transactions.map((t) => t.date)).toEqual(["2026-12-10"]);
    expect(d.recurring[0]).toMatchObject({ paused: false, nextDate: "2027-01-10" });
    toggleRecurring(d, "r1");
    expect(d.recurring[0].paused).toBe(true);
  });
  it("moves money for transfers and goes away with its account or category", () => {
    const d = base();
    d.recurring = [rule({ type: "transfer", toAccountId: "save", amount: 100 }), rule({ id: "c", categoryId: "cat_food", nextDate: "2027-01-01" })];
    applyDueRecurring(d);
    expect(accountBalances(d)).toEqual({ bank: 900, save: 100 });
    removeCategory(d, "cat_food");
    expect(d.recurring[1].categoryId).toBeUndefined();
    removeAccount(d, "save");
    expect(d.recurring.map((r) => r.id)).toEqual(["c"]);
    expect(accountBalances(d)).toEqual({ bank: 1000 });
  });
  it("is recorded through the store", () => {
    const store = createStore({ storage: memoryStorage() });
    store.replaceData({ ...base(), recurring: [rule()] });
    expect(store.recordDue()).toBe(1);
    expect(store.recordDue()).toBe(0);
  });
});

describe("phone reminders", () => {
  const bill = (b: Partial<Bill>): Bill => ({ id: "b", name: "Rent", amount: 5, dueDate: "2026-12-15", frequency: "monthly", active: true, history: [], createdAt: "", ...b });
  it("reminds before and on the due date, skipping times already past", () => {
    const d = base();
    d.settings.reminderDays = 3;
    d.bills = [bill({}), bill({ id: "soon", dueDate: "2026-12-11" }), bill({ id: "closed", active: false })];
    expect(billReminders(d).map((r) => [r.id, r.at.getDate(), r.at.getHours()])).toEqual([["soon:0", 11, 9], ["b:3", 12, 9], ["b:0", 15, 9]]);
    expect(billReminders(d).every((r) => !/\d\.\d\d/.test(r.title + r.body))).toBe(true);
  });
});

describe("repeating helpers", () => {
  it("starts from the next occurrence and averages per month", () => {
    const d = base();
    const r = recurringFrom({ id: "t", type: "expense", amount: 120, accountId: "bank", note: "", date: "2026-01-31", createdAt: "" }, "yearly");
    expect([r.nextDate, r.anchorDay]).toEqual(["2027-01-31", 31]);
    d.recurring = [r, rule({ type: "income", amount: 100 }), rule({ paused: true, amount: 999 })];
    expect(recurringPerMonth(d)).toEqual({ income: 100, expense: 10 });
  });
});

describe("CSV import", () => {
  it("parses quotes, separators and line endings", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n\r\n')).toEqual([["a", "b"], ['x, "y"', "1\n2"]]);
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
  });
  it("reads dates and amounts the way banks write them", () => {
    expect(parseCsvDate("03/04/2026", "dmy")).toBe("2026-04-03");
    expect(parseCsvDate("03/04/2026", "mdy")).toBe("2026-03-04");
    expect(parseCsvDate("5 Jan 2026", "dmy")).toBe("2026-01-05");
    expect(parseCsvDate("05-Jan-26", "dmy")).toBe("2026-01-05");
    expect(parseCsvDate("Jan 5, 2026", "dmy")).toBe("2026-01-05");
    expect(parseCsvDate("2026-01-05T10:00:00Z", "dmy")).toBe("2026-01-05");
    expect(parseCsvDate("31/02/2026", "dmy")).toBeNull();
    expect(parseCsvAmount("($1,250.00)")).toBe(-1250);
    expect(parseCsvAmount("-€12,50")).toBe(-12.5);
    expect(parseCsvAmount("50.00 DR")).toBe(-50);
  });
  it("reads amounts with a currency abbreviation or a Dr./Cr. mark", () => {
    expect(parseCsvAmount("Rs.500")).toBe(500);
    expect(parseCsvAmount("Rs. 1,234.00")).toBe(1234);
    expect(parseCsvAmount("Dhs. 50")).toBe(50);
    expect(parseCsvAmount("50.00 DR.")).toBe(-50);
    expect(parseCsvAmount("1,234.00 Cr.")).toBe(1234);
    expect(parseCsvAmount("₹1,23,456")).toBe(123456);
    expect(parseCsvAmount("AED 12.50")).toBe(12.5);
    expect(parseCsvAmount("$.50")).toBe(0.5);
  });
  it("imports a bank file with preamble lines and debit/credit columns", () => {
    const d = base();
    const p = previewCsv(d, "Account statement\nNumber,1234\nDate,Narration,Debit,Credit\n25/12/2026,Shop,\"1,200.50\",\n26/12/2026,Refund,,20\nTotal,,,\n", { accountId: "bank" });
    expect(p.rows.map((r) => [r.date, r.type, r.amount, r.note])).toEqual([["2026-12-25", "expense", 1200.5, "Shop"], ["2026-12-26", "income", 20, "Refund"]]);
    expect(p).toMatchObject({ skipped: 1, dateOrder: "dmy", ambiguousDates: false });
  });
  it("asks about dates only when the file can't tell", () => {
    const f = "Date,Amount\n03/04/2026,-5\n";
    expect(previewCsv(base(), f, { accountId: "bank" }).ambiguousDates).toBe(true);
    expect(previewCsv(base(), f, { accountId: "bank", dateOrder: "mdy" }).rows[0].date).toBe("2026-03-04");
    expect(previewCsv(base(), f, { accountId: "bank", flip: true }).rows[0].type).toBe("income");
  });
  it("skips what's already recorded but keeps genuine repeats", () => {
    const d = base();
    const f = "Date,Description,Amount\n2026-12-01,Coffee,-3\n2026-12-01,Coffee,-3\n";
    expect(applyImport(d, previewCsv(d, f, { accountId: "bank" }).rows)).toBe(2);
    expect(applyImport(d, previewCsv(d, f, { accountId: "bank" }).rows)).toBe(0);
    expect(accountBalances(d).bank).toBe(994);
  });
  it("round-trips our own export", () => {
    const d = demoData();
    d.transactions[0].note = "=odd, \"note\"";
    const csv = transactionsCsv(d, d.transactions);
    const p = previewCsv(d, csv, { accountId: "acc_cash" });
    expect(p.rows.every((r) => r.duplicate)).toBe(true);
    const before = accountBalances(d);
    const again = { ...d, transactions: [] as Data["transactions"] };
    applyImport(again, previewCsv(again, csv, { accountId: "acc_cash" }).rows);
    expect(accountBalances(again)).toEqual(before);
  });
  it("explains a file without the right columns", () => {
    expect(() => previewCsv(base(), "foo,bar\n1,2", { accountId: "bank" })).toThrow(/Date column/);
  });
});
