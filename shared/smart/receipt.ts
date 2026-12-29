import type { Data, ID } from "../types";
import { parseAmount, round2, todayISO } from "../format";
import { parseCsvDate, type DateOrder } from "../csv-import";
import { suggestCategory } from "./categorize";
import { LETTER } from "./text";

export type Receipt = { amount?: number; date?: string; merchant: string; categoryId?: ID };

const LETTERS = new RegExp(`[${LETTER}]`, "gi");
const JUNK = new RegExp(`[^${LETTER}0-9&' .-]`, "gi");
const PRICE = /(?<![\d.,])(\d{1,3}(?:[ ,]\d{3})+[.,]\d{2}|\d+[.,]\d{2})(?![\d.,]*\d|\s*%)/g;
const prices = (line: string) => [...line.matchAll(PRICE)].map((m) => parseAmount(m[1])).filter((n) => n > 0);

/** Picks the shop, date and total out of text read from a receipt photo. Anything unclear is left out for the person to fill in. */
export function parseReceipt(d: Data, text: string, today = todayISO(), order: DateOrder = "dmy"): Receipt {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

  const isTotal = (l: string) => /\b(grand\s*total|total|amount\s*due|balance\s*due|to\s*pay)\b/i.test(l) && !/sub\s*-?total|total\s*(items|qty|savings|discount|vat|tax)|(vat|tax|discount)\s*total/i.test(l);
  const found: number[] = [];
  lines.forEach((l, i) => {
    if (!isTotal(l)) return;
    const own = prices(l);
    // Some receipts print the figure on the line below the word.
    found.push(...(own.length ? own.slice(-1) : prices(lines[i + 1] ?? "").slice(0, 1)));
  });
  // Without a total line, the largest figure that isn't the cash handed over.
  const fallback = lines.filter((l) => !/\b(cash|change|tender(ed)?|paid|card)\b/i.test(l)).flatMap(prices);
  const pool = found.length ? found : fallback;

  let date: string | undefined;
  for (const l of lines) {
    const m = /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})(?!\d)|\d{1,2}[-\s][a-z]{3}[a-z]*[-\s,]+\d{4}|[a-z]{3,9}\s\d{1,2},?\s\d{4}/i.exec(l);
    const iso = m && (parseCsvDate(m[0], order) ?? parseCsvDate(m[0], order === "dmy" ? "mdy" : "dmy"));
    if (iso && iso <= today) {
      date = iso;
      break;
    }
  }

  const merchant = lines.slice(0, 6).find((l) => (l.match(LETTERS)?.length ?? 0) >= 3 && !/receipt|invoice|welcome|tel|phone|www|http|\btrn\b|\bvat\b/i.test(l) && !prices(l).length) ?? "";
  const name = merchant.replace(JUNK, "").trim().slice(0, 60);
  const categoryId = (name && suggestCategory(d, name, "expense")?.categoryId) || suggestCategory(d, lines.join(" "), "expense")?.categoryId;
  return { amount: pool.length ? round2(Math.max(...pool)) : undefined, date, merchant: name, categoryId: categoryId || undefined };
}
