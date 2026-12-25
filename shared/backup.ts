import type { Data, Transaction } from "./types";
import { normalize } from "./data";

const csvCell = (v: unknown) => {
  const s = String(v ?? "");
  // Prefix formula-like cells so spreadsheets don't execute them.
  const safe = /^[=+\-@]/.test(s) && isNaN(Number(s)) ? "'" + s : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function transactionsCsv(d: Data, txs: Transaction[]): string {
  const acc = (id?: string) => d.accounts.find((a) => a.id === id)?.name ?? "";
  const cat = (id?: string) => d.categories.find((c) => c.id === id)?.name ?? "";
  const rows = [["Date", "Type", "Amount", "Currency", "Account", "To account", "Category", "Note"]];
  for (const t of txs) rows.push([t.date, t.type, t.amount.toFixed(2), d.settings.currency, acc(t.accountId), acc(t.toAccountId), cat(t.categoryId), t.note]);
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function backupJson(d: Data, profileName: string): string {
  return JSON.stringify({ app: "money-manager", format: 3, exportedAt: new Date().toISOString(), profile: profileName, data: d }, null, 2);
}

export function parseBackup(text: string): Data {
  const obj = JSON.parse(text);
  const data = obj?.app === "money-manager" ? obj.data : obj;
  if (!data || typeof data !== "object" || !Array.isArray(data.transactions) || !Array.isArray(data.accounts)) {
    throw new Error("This file isn't a Money Manager backup.");
  }
  return normalize(data);
}
