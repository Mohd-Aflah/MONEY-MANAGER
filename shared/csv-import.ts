import type { Data, Transaction, TxType, ID } from "./types";
import { parseAmount, round2, toISODate, uid } from "./format";

/* Import transactions from a bank statement or another app's CSV export. */

/** Splits CSV text into rows. Handles quotes, line breaks inside quotes, and comma, semicolon or tab separators. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.slice(0, src.search(/[\r\n]|$/));
  const sep = [",", ";", "\t"].map((c) => [c, firstLine.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row.map((c) => c.trim()));
    row = [];
    cell = "";
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') (cell += '"'), i++;
      else quoted = false;
    } else if (ch === '"' && cell.trim() === "") (cell = ""), (quoted = true);
    else if (ch === sep) row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      endRow();
    } else cell += ch;
  }
  endRow();
  return rows;
}

export type DateOrder = "dmy" | "mdy";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoOf(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d && y >= 1970 && y <= 2100 ? toISODate(dt) : null;
}

export function parseCsvDate(v: string, order: DateOrder): string | null {
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(v);
  if (m) return isoOf(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(v);
  if (m) return order === "dmy" ? isoOf(+m[3], +m[2], +m[1]) : isoOf(+m[3], +m[1], +m[2]);
  m = /^(\d{1,2})[-\s]([a-z]{3})[a-z]*[-\s,]+(\d{4}|\d{2})/i.exec(v);
  if (m) return isoOf(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  m = /^([a-z]{3})[a-z]*\s(\d{1,2}),?\s(\d{4})/i.exec(v);
  if (m) return isoOf(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return null;
}

/** Reads bank-style amounts: currency symbols, "Rs." and other abbreviations, "(12.50)" and "12.50-" or "DR" for money out. */
export function parseCsvAmount(v: string): number {
  const neg = /^\(.*\)$/.test(v) || /-\s*$/.test(v) || /^\D*-/.test(v) || /\bdr\b\.?$/i.test(v);
  // The dot of "Rs." or "Dr." goes with its letters, so it isn't read as a decimal point.
  const n = parseAmount(v.replace(/[a-z]+\.?/gi, "").replace(/[^0-9.,]/g, ""));
  return neg ? -n : n;
}

const COLUMNS = {
  date: ["date", "transaction date", "txn date", "posting date", "posted date", "value date", "booking date"],
  amount: ["amount", "transaction amount", "value", "sum"],
  debit: ["debit", "withdrawal", "withdrawals", "withdrawal amt.", "money out", "paid out", "debit amount"],
  credit: ["credit", "deposit", "deposits", "deposit amt.", "money in", "paid in", "credit amount"],
  type: ["type", "transaction type", "dr/cr", "cr/dr"],
  note: ["note", "description", "narration", "details", "memo", "payee", "particulars", "merchant", "name", "title"],
  category: ["category"],
  account: ["account", "account name", "wallet"],
  toAccount: ["to account"],
} as const;
type Column = keyof typeof COLUMNS;

export type ImportRow = Omit<Transaction, "id" | "createdAt"> & { duplicate: boolean };
export type ImportPreview = {
  rows: ImportRow[];
  /** Lines without a usable date or amount. */
  skipped: number;
  dateOrder: DateOrder;
  /** True when no date in the file tells day-first from month-first, so the user should confirm. */
  ambiguousDates: boolean;
};

const dupKey = (t: Pick<Transaction, "date" | "type" | "amount" | "accountId" | "note">) => [t.date, t.type, t.amount.toFixed(2), t.accountId, t.note.toLowerCase()].join("|");

export function previewCsv(d: Data, text: string, opts: { accountId: ID; dateOrder?: DateOrder; /** For card statements that list purchases as positive amounts. */ flip?: boolean }): ImportPreview {
  const table = parseCsv(text);
  const cols: Partial<Record<Column, number>> = {};
  // Bank files often start with a few lines about the account; the header is the first line naming a date and an amount.
  const headerAt = table.slice(0, 30).findIndex((r) => {
    const names = r.map((c) => c.toLowerCase());
    const found: Partial<Record<Column, number>> = {};
    for (const k of Object.keys(COLUMNS) as Column[]) {
      for (const n of COLUMNS[k]) {
        const i = names.indexOf(n);
        if (i >= 0) {
          found[k] = i;
          break;
        }
      }
    }
    if (found.date === undefined || (found.amount === undefined && found.debit === undefined && found.credit === undefined)) return false;
    Object.assign(cols, found);
    return true;
  });
  if (headerAt < 0) throw new Error("Couldn't find the columns. The file needs a header row with a Date column and an Amount (or Debit/Credit) column.");

  const body = table.slice(headerAt + 1);
  const get = (r: string[], k: Column) => (cols[k] === undefined ? "" : r[cols[k]!] ?? "");

  let dayFirst = false;
  let monthFirst = false;
  let slashed = false;
  for (const r of body) {
    const m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(get(r, "date"));
    if (!m) continue;
    slashed = true;
    if (+m[1] > 12) dayFirst = true;
    if (+m[2] > 12) monthFirst = true;
  }
  const certain = dayFirst !== monthFirst;
  const dateOrder: DateOrder = certain ? (dayFirst ? "dmy" : "mdy") : opts.dateOrder ?? "dmy";

  const byName = <T extends { name: string }>(list: T[], name: string) => (name ? list.find((x) => x.name.toLowerCase() === name.toLowerCase()) : undefined);
  // Counted, not just looked up: two identical coffees on one day are both real.
  const seen = new Map<string, number>();
  for (const t of d.transactions) seen.set(dupKey(t), (seen.get(dupKey(t)) ?? 0) + 1);

  const rows: ImportRow[] = [];
  let skipped = 0;
  for (const r of body) {
    const date = parseCsvDate(get(r, "date"), dateOrder);
    const debit = Math.abs(parseCsvAmount(get(r, "debit"))) || 0;
    const credit = Math.abs(parseCsvAmount(get(r, "credit"))) || 0;
    const signed = (cols.amount !== undefined ? parseCsvAmount(get(r, "amount")) : credit - debit) * (opts.flip ? -1 : 1);
    const amount = round2(Math.abs(signed));
    if (!date || !(amount > 0)) {
      skipped++;
      continue;
    }
    const kind = get(r, "type").toLowerCase();
    const accountId = byName(d.accounts, get(r, "account"))?.id ?? opts.accountId;
    const toAccountId = byName(d.accounts, get(r, "toAccount"))?.id;
    let type: TxType = signed < 0 ? "expense" : "income";
    if (/^(expense|debit|dr|withdrawal|purchase|payment)\b/.test(kind)) type = "expense";
    else if (/^(income|credit|cr|deposit)\b/.test(kind)) type = "income";
    else if (kind === "transfer" && toAccountId && toAccountId !== accountId) type = "transfer";
    // Undo the apostrophe our own export adds in front of formula-like text.
    const note = get(r, "note").replace(/^'(?=[=+\-@])/, "").replace(/\s+/g, " ").slice(0, 120);
    const row: ImportRow = {
      type, amount, accountId, date, note, duplicate: false,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" ? undefined : byName(d.categories.filter((c) => c.type === type), get(r, "category"))?.id,
    };
    const left = seen.get(dupKey(row)) ?? 0;
    if (left > 0) {
      row.duplicate = true;
      seen.set(dupKey(row), left - 1);
    }
    rows.push(row);
  }
  return { rows, skipped, dateOrder, ambiguousDates: slashed && !certain };
}

/** Adds the previewed rows (on a mutable draft), leaving out ones already recorded. Returns how many were added. */
export function applyImport(d: Data, rows: ImportRow[]): number {
  const createdAt = new Date().toISOString();
  const fresh = rows.filter((r) => !r.duplicate);
  for (const { duplicate: _, ...t } of fresh) d.transactions.push({ id: uid(), createdAt, ...t });
  return fresh.length;
}
