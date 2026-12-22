import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ChartColumn, TrendingUp, TrendingDown } from "lucide-react";
import { useData } from "@/lib/store";
import { trend, categorySpending, monthTotals } from "@shared/finance";
import { todayISO, monthKey, shiftMonthKey, monthLabel, round2 } from "@shared/format";
import { Page, PageHeader, Card, SectionTitle, Segmented, MonthSwitcher, Money, EmptyState, IconBadge, Progress } from "@/components/ui";
import { CashFlowChart, NetLineChart, DonutChart } from "@/components/charts";

export default function Reports() {
  const d = useData();
  const now = monthKey(todayISO());
  const [range, setRange] = useState<"6" | "12">("6");
  const [month, setMonth] = useState(now);
  const series = useMemo(() => trend(d, Number(range)), [d, range]);
  const cats = useMemo(() => categorySpending(d, month), [d, month]);
  const incomeCats = useMemo(() => categorySpending(d, month, "income"), [d, month]);
  const prevCats = useMemo(() => categorySpending(d, shiftMonthKey(month, -1)), [d, month]);
  const mt = monthTotals(d, month);

  const withData = series.filter((s) => s.income || s.expense);
  const avgIncome = withData.length ? withData.reduce((s, m) => s + m.income, 0) / withData.length : 0;
  const avgExpense = withData.length ? withData.reduce((s, m) => s + m.expense, 0) / withData.length : 0;
  const totalNet = series.reduce((s, m) => s + m.net, 0);

  const topExpenses = d.transactions.filter((t) => t.type === "expense" && monthKey(t.date) === month).sort((a, b) => b.amount - a.amount).slice(0, 5);

  if (!d.transactions.length)
    return <Page><PageHeader title="Reports" /><Card><EmptyState icon={ChartColumn} title="No data yet" message="Reports appear once you've recorded some transactions." /></Card></Page>;

  return (
    <Page>
      <PageHeader title="Reports" subtitle="Where your money comes from and where it goes" actions={<Segmented value={range} onChange={setRange} options={[{ value: "6", label: "6 months" }, { value: "12", label: "12 months" }]} />} />

      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Avg. monthly income</p><Money value={avgIncome} className="text-lg font-bold text-emerald-500" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Avg. monthly spending</p><Money value={avgExpense} className="text-lg font-bold text-[var(--c-text)]" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Saved over {range} months</p><Money value={totalNet} colored className="text-lg font-bold" /></Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card><SectionTitle>Income vs spending</SectionTitle><CashFlowChart data={series} height={260} /></Card>
        <Card><SectionTitle>Net savings per month</SectionTitle><NetLineChart data={series} height={260} /></Card>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2 mb-3 mt-6">
        <h2 className="text-lg font-bold text-[var(--c-text)]">{monthLabel(month)} breakdown</h2>
        <MonthSwitcher value={month} onChange={setMonth} max={now} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card>
          <SectionTitle>Summary</SectionTitle>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-[var(--c-muted)] inline-flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-emerald-500" /> Income</span><Money value={mt.income} className="font-semibold text-[var(--c-text)]" /></div>
            <div className="flex justify-between"><span className="text-[var(--c-muted)] inline-flex items-center gap-1.5"><TrendingDown className="h-4 w-4 text-rose-500" /> Spending</span><Money value={mt.expense} className="font-semibold text-[var(--c-text)]" /></div>
            <div className="flex justify-between border-t border-[var(--c-divider)] pt-3"><span className="text-[var(--c-muted)]">Net</span><Money value={mt.net} colored sign className="font-bold" /></div>
          </div>
          {incomeCats.length > 0 && (
            <div className="mt-5">
              <p className="section-label mb-2">Income sources</p>
              {incomeCats.map((c) => (
                <div key={c.id} className="flex justify-between text-[13px] py-1"><span className="text-[var(--c-text)]">{c.name}</span><Money value={c.amount} className="text-[var(--c-muted)]" /></div>
              ))}
            </div>
          )}
          {topExpenses.length > 0 && (
            <div className="mt-5">
              <p className="section-label mb-2">Biggest expenses</p>
              {topExpenses.map((t) => (
                <div key={t.id} className="flex justify-between gap-2 text-[13px] py-1"><span className="truncate text-[var(--c-text)]">{t.note || d.categories.find((c) => c.id === t.categoryId)?.name || "Expense"}</span><Money value={t.amount} className="text-[var(--c-muted)]" /></div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle>Spending by category</SectionTitle>
          {cats.length === 0 ? (
            <EmptyState icon={ChartColumn} title="No spending this month" />
          ) : (
            <div className="grid sm:grid-cols-[200px_1fr] gap-5 items-center">
              <DonutChart data={cats} height={200} center={<><span className="text-[11px] text-[var(--c-muted)]">Total</span><Money value={mt.expense} compact className="font-bold text-[var(--c-text)]" /></>} />
              <div className="space-y-3">
                {cats.map((c) => {
                  const prev = prevCats.find((p) => p.id === c.id)?.amount ?? 0;
                  const change = prev ? round2(((c.amount - prev) / prev) * 100) : null;
                  return (
                    <Link key={c.id} href={c.id === "__none" ? "/transactions" : `/transactions?category=${c.id}`} className="block group">
                      <div className="flex items-center gap-2.5 mb-1">
                        <IconBadge icon={c.icon} color={c.color} size={26} />
                        <span className="flex-1 text-sm truncate text-[var(--c-text)] group-hover:underline">{c.name}</span>
                        {change != null && Math.abs(change) >= 1 && <span className={`text-[11px] ${change > 0 ? "text-rose-500" : "text-emerald-500"}`}>{change > 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}%</span>}
                        <Money value={c.amount} className="text-sm font-semibold text-[var(--c-text)] w-24 text-right" />
                      </div>
                      <Progress value={c.pct} color={c.color} className="h-1.5" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>
    </Page>
  );
}
