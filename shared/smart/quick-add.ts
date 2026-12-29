import type { Data, ID, TxType } from "../types";
import { parseAmount, round2, todayISO } from "../format";
import { suggestCategory } from "./categorize";
import { LETTER, cut, findDate, findNamed } from "./text";

export type Draft = { type: TxType; amount: number; accountId?: ID; toAccountId?: ID; categoryId?: ID; date: string; note: string };

const CODES = "usd|eur|gbp|inr|aed|sar|qar|kwd|jpy|cny|aud|cad|chf|sgd|myr|pkr|bdt|zar|brl|mxn|dhs?|rs\\.?|dirhams?|dollars?|euros?|pounds?|rupees?|bucks";
const NUM = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?";

function findAmount(s: string) {
  const all: { amount: number; start: number; end: number; score: number }[] = [];
  const re = new RegExp(`(?:([$€£₹¥])\\s*|\\b(${CODES})\\s*)?(?<![${LETTER}\\d.,])(${NUM})(k)?(?:\\s*([$€£₹¥]|(?:${CODES})(?![${LETTER}])))?(?![${LETTER}\\d])`, "gi");
  for (const m of s.matchAll(re)) {
    const amount = parseAmount(m[3]) * (m[4] ? 1000 : 1);
    if (!(amount > 0)) continue;
    // "2 coffees 9.50": a currency sign, then decimals, then being last mark the price.
    all.push({ amount, start: m.index, end: m.index + m[0].length, score: (m[1] || m[2] || m[5] ? 4 : 0) + (/[.,]\d/.test(m[3]) ? 2 : 0) });
  }
  return all.reduce<(typeof all)[number] | null>((best, x) => (!best || x.score >= best.score ? x : best), null);
}

const INCOME = /\b(salary|paycheck|payslip|wages?|bonus|refund(?:ed)?|cashback|income|earned|received|got paid|paid me|freelance|dividends?|interest from)\b/i;
const TRANSFER = /\b(transfer(?:red)?|moved?|withdrew|withdraw(?:al)?)\b/i;

/** Turns "coffee 4.50 yesterday" or "move 500 from checking to savings" into a filled-in entry. Null without an amount. */
export function parseQuickAdd(d: Data, text: string, today = todayISO()): Draft | null {
  let s = text.trim();
  const when = findDate(s, today);
  if (when) s = cut(s, when.span);
  const money = findAmount(s);
  if (!money) return null;
  s = cut(s, money);

  const accounts = d.accounts.filter((a) => !a.archived);
  // An account counts only where the wording points at one, so "cash" in a note is not taken for it.
  const accountAfter = (preps: string) => {
    const m = new RegExp(`\\b(?:${preps})\\s+(?:my\\s+|the\\s+)?`, "i").exec(s);
    if (!m) return undefined;
    const at = m.index + m[0].length;
    const found = findNamed(accounts, s.slice(at));
    if (!found || found.span.start > 0) return undefined;
    s = cut(s, { start: m.index, end: at + found.span.end }).replace(/\s+(account|card)$/i, "");
    return found.item.id;
  };

  let type: TxType = INCOME.test(s) ? "income" : "expense";
  let accountId: ID | undefined;
  let toAccountId: ID | undefined;
  if (TRANSFER.test(s)) {
    accountId = accountAfter("from");
    toAccountId = accountAfter("to|into");
    if (/\bwithdr/i.test(s) && !toAccountId) toAccountId = accounts.find((a) => a.kind === "cash" && a.id !== accountId)?.id;
    if (toAccountId) {
      type = "transfer";
      accountId ??= accounts.find((a) => a.id !== toAccountId)?.id;
    }
  } else accountId = accountAfter(type === "income" ? "into|to|in" : "from|with|using|on|via|by|in");

  const note = s
    .replace(TRANSFER, type === "transfer" ? "" : "$&")
    .replace(/^(?:i\s+)?(?:just\s+)?(?:spent|paid|pay|bought|buy|got|received|earned|add|expense|income)\b\s*/i, "")
    .replace(/^(?:for|on|at|a|an|the|to|from|of|in)\b\s*/i, "")
    .replace(/[\s,;:.-]*(?:\b(?:for|on|at|with|from|to|by|in)\s*)?$/i, "")
    .replace(/^[\s,;:.-]+/, "")
    .slice(0, 120);
  const categoryId = type === "transfer" ? undefined : suggestCategory(d, note || text, type)?.categoryId;
  return { type, amount: round2(money.amount), accountId, toAccountId, categoryId, date: when?.date ?? today, note: note && note[0].toUpperCase() + note.slice(1) };
}
