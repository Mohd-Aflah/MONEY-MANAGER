import type { Data } from "@shared/types";
export { transactionsCsv, backupJson, parseBackup } from "@shared/backup";
import { todayISO, monthKey, monthLabel, formatDate } from "@shared/format";
import { accountBalances, netWorth, monthTotals, categorySpending, budgetProgress, goalSaved, friendBalances, personName } from "@shared/finance";

export async function downloadFile(name: string, content: string | Blob, mime = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function pdfReport(d: Data, profileName: string) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF();
  const cur = d.settings.currency;
  // jsPDF's built-in fonts can't draw symbols like ₹, so print the ISO code instead.
  const codeFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: cur, currencyDisplay: "code" });
  const m = (n: number) => codeFmt.format(n).replace(/\s/g, " ");
  const key = monthKey(todayISO());
  const accent: [number, number, number] = [147, 51, 234];
  const last = () => (doc as any).lastAutoTable.finalY + 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...accent);
  doc.text("Money Manager", 14, 20);
  doc.setFontSize(11);
  doc.setTextColor(90);
  doc.setFont("helvetica", "normal");
  doc.text(`Financial report · ${profileName} · ${formatDate(todayISO())}`, 14, 28);

  const bal = accountBalances(d);
  const nw = netWorth(d, bal);
  const mt = monthTotals(d, key);
  autoTable(doc, {
    startY: 36,
    head: [["Summary", ""]],
    body: [
      ["Net worth", m(nw.net)],
      ["Assets / Debt", `${m(nw.assets)} / ${m(nw.liabilities)}`],
      [`Income (${monthLabel(key)})`, m(mt.income)],
      [`Spending (${monthLabel(key)})`, m(mt.expense)],
      ["Saved this month", m(mt.net)],
      ["Saved toward goals", m(d.goals.reduce((s, g) => s + goalSaved(g), 0))],
    ],
    theme: "striped",
    headStyles: { fillColor: accent },
    columnStyles: { 1: { halign: "right" } },
  });

  autoTable(doc, {
    startY: last(),
    head: [["Account", "Type", "Balance"]],
    body: d.accounts.filter((a) => !a.archived).map((a) => [a.name, a.kind, m(bal[a.id] ?? 0)]),
    theme: "striped",
    headStyles: { fillColor: accent },
    columnStyles: { 2: { halign: "right" } },
  });

  const cats = categorySpending(d, key);
  if (cats.length)
    autoTable(doc, {
      startY: last(),
      head: [[`Spending by category · ${monthLabel(key)}`, "Share", "Amount"]],
      body: cats.map((c) => [c.name, `${c.pct.toFixed(1)}%`, m(c.amount)]),
      theme: "striped",
      headStyles: { fillColor: accent },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    });

  const budgets = budgetProgress(d, key);
  if (budgets.length)
    autoTable(doc, {
      startY: last(),
      head: [["Budget", "Spent", "Limit", "Used"]],
      body: budgets.map((b) => [b.name, m(b.spent), m(b.amount), `${b.pct.toFixed(0)}%`]),
      theme: "striped",
      headStyles: { fillColor: accent },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    });

  const fb = Object.entries(friendBalances(d)).filter(([, v]) => Math.abs(v) > 0.004);
  if (fb.length)
    autoTable(doc, {
      startY: last(),
      head: [["Split balances", "Status"]],
      body: fb.map(([id, v]) => [personName(d, id), v > 0 ? `owes you ${m(v)}` : `you owe ${m(-v)}`]),
      theme: "striped",
      headStyles: { fillColor: accent },
    });

  const recent = [...d.transactions].filter((t) => monthKey(t.date) === key).sort((a, b) => b.date.localeCompare(a.date));
  if (recent.length) {
    const acc = (id?: string) => d.accounts.find((a) => a.id === id)?.name ?? "";
    const cat = (id?: string) => d.categories.find((c) => c.id === id)?.name ?? "";
    autoTable(doc, {
      startY: last(),
      head: [["Date", "Description", "Category", "Account", "Amount"]],
      body: recent.map((t) => [t.date, t.note || "-", t.type === "transfer" ? "Transfer" : cat(t.categoryId), t.type === "transfer" ? `${acc(t.accountId)} -> ${acc(t.toAccountId)}` : acc(t.accountId), (t.type === "expense" ? "-" : t.type === "income" ? "+" : "") + m(t.amount)]),
      theme: "striped",
      headStyles: { fillColor: accent },
      styles: { fontSize: 8 },
      columnStyles: { 4: { halign: "right" } },
    });
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pages}`, 196, 290, { align: "right" });
  }
  await downloadFile(`money-manager-report-${todayISO()}.pdf`, doc.output("blob"), "application/pdf");
}
