import { useMemo, useState } from "react";
import { useSearch } from "wouter";
import { Plus, Search, Download, Upload, ArrowLeftRight, X } from "lucide-react";
import { useData } from "@/lib/store";
import { todayISO, monthKey, formatDate, round2 } from "@shared/format";
import { Page, PageHeader, Card, Button, Input, Select, Segmented, MonthSwitcher, EmptyState, Money } from "@/components/ui";
import { CsvImport, pickCsv } from "@/components/CsvImport";
import { TransactionRow } from "@/components/TransactionRow";
import { openTransactionForm } from "@/components/TransactionForm";
import { downloadFile, transactionsCsv } from "@/lib/export";

type TypeFilter = "all" | "expense" | "income" | "transfer";

export default function Transactions() {
  const d = useData();
  const params = new URLSearchParams(useSearch());
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [allTime, setAllTime] = useState(!!params.get("account") || !!params.get("category"));
  const [type, setType] = useState<TypeFilter>("all");
  const [accountId, setAccountId] = useState(params.get("account") ?? "");
  const [categoryId, setCategoryId] = useState(params.get("category") ?? "");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(60);
  const [importing, setImporting] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return d.transactions
      .filter((t) => {
        if (!allTime && monthKey(t.date) !== month) return false;
        if (type !== "all" && t.type !== type) return false;
        if (accountId && t.accountId !== accountId && t.toAccountId !== accountId) return false;
        if (categoryId && t.categoryId !== categoryId) return false;
        if (needle) {
          const cat = d.categories.find((c) => c.id === t.categoryId)?.name ?? "";
          const acc = d.accounts.find((a) => a.id === t.accountId)?.name ?? "";
          if (!`${t.note} ${cat} ${acc} ${t.amount}`.toLowerCase().includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [d, month, allTime, type, accountId, categoryId, q]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === "income") income += t.amount;
      else if (t.type === "expense") expense += t.amount;
    }
    return { income: round2(income), expense: round2(expense) };
  }, [filtered]);

  const groups = useMemo(() => {
    const out: { date: string; items: typeof filtered; net: number }[] = [];
    for (const t of filtered.slice(0, limit)) {
      let g = out[out.length - 1];
      if (!g || g.date !== t.date) out.push((g = { date: t.date, items: [], net: 0 }));
      g.items.push(t);
      g.net += t.type === "income" ? t.amount : t.type === "expense" ? -t.amount : 0;
    }
    return out;
  }, [filtered, limit]);

  const hasFilters = type !== "all" || accountId || categoryId || q;
  const clear = () => {
    setType("all");
    setAccountId("");
    setCategoryId("");
    setQ("");
  };

  return (
    <Page>
      <PageHeader
        title="Transactions"
        subtitle={`${filtered.length} ${filtered.length === 1 ? "transaction" : "transactions"}${allTime ? " · all time" : ""}`}
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => pickCsv(setImporting)}>Import</Button>
            <Button variant="secondary" icon={Download} onClick={() => downloadFile(`transactions-${allTime ? "all" : month}.csv`, transactionsCsv(d, filtered), "text/csv")} disabled={!filtered.length}>
              CSV
            </Button>
            <Button icon={Plus} onClick={() => openTransactionForm({ accountId: accountId || undefined })}>Add</Button>
          </>
        }
      />

      <Card className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {!allTime && <MonthSwitcher value={month} onChange={setMonth} />}
          <Segmented size="sm" value={allTime ? "all" : "month"} onChange={(v) => setAllTime(v === "all")} options={[{ value: "month", label: "Month" }, { value: "all", label: "All time" }]} />
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--c-dim)]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, categories, amounts…" className="pl-9 h-10" aria-label="Search transactions" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented size="sm" value={type} onChange={setType} options={[{ value: "all", label: "All" }, { value: "expense", label: "Expenses" }, { value: "income", label: "Income" }, { value: "transfer", label: "Transfers" }]} />
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="h-9 w-auto text-[13px] py-0" aria-label="Filter by account">
            <option value="">All accounts</option>
            {d.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-9 w-auto text-[13px] py-0" aria-label="Filter by category">
            <option value="">All categories</option>
            {d.categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
          </Select>
          {hasFilters && <Button size="sm" variant="ghost" icon={X} onClick={clear}>Clear</Button>}
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2"><p className="text-[11px] text-[var(--c-muted)]">Income</p><Money value={totals.income} className="font-semibold text-emerald-500" /></div>
          <div className="rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2"><p className="text-[11px] text-[var(--c-muted)]">Spent</p><Money value={totals.expense} className="font-semibold text-[var(--c-text)]" /></div>
          <div className="rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2"><p className="text-[11px] text-[var(--c-muted)]">Net</p><Money value={totals.income - totals.expense} colored className="font-semibold" /></div>
        </div>
      </Card>

      <Card>
        {groups.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={hasFilters ? "No matching transactions" : "No transactions this period"}
            message={hasFilters ? "Try different filters." : "Add one with the button above."}
            action={hasFilters ? <Button variant="secondary" size="sm" onClick={clear}>Clear filters</Button> : <Button icon={Plus} onClick={() => openTransactionForm()}>Add transaction</Button>}
          />
        ) : (
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.date}>
                <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--c-muted)] mb-1 uppercase tracking-wide">
                  <span>{formatDate(g.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  <Money value={g.net} sign className={g.net >= 0 ? "text-emerald-500" : ""} />
                </div>
                {g.items.map((t) => <TransactionRow key={t.id} tx={t} d={d} showDate={false} />)}
              </div>
            ))}
            {filtered.length > limit && (
              <div className="text-center pt-2">
                <Button variant="secondary" onClick={() => setLimit((l) => l + 100)}>Show more ({filtered.length - limit} left)</Button>
              </div>
            )}
          </div>
        )}
      </Card>
      {importing !== null && <CsvImport text={importing} onClose={() => setImporting(null)} />}
    </Page>
  );
}
