import { useMemo } from "react";
import { Link } from "wouter";
import { Plus, TrendingUp, TrendingDown, Wallet, PiggyBank, Receipt, ChartPie, Users, ArrowRight, Sparkles, ArrowLeftRight } from "lucide-react";
import { useData, replaceData, emptyData } from "@/lib/store";
import { accountBalances, netWorth, monthTotals, categorySpending, trend, budgetProgress, billStatus, friendBalances, goalSaved } from "@shared/finance";
import { todayISO, monthKey, shiftMonthKey, monthLabel, relativeDay } from "@shared/format";
import { Page, Card, SectionTitle, Money, Button, Progress, Badge, EmptyState, IconBadge, confirmDialog } from "@/components/ui";
import { CashFlowChart, DonutChart } from "@/components/charts";
import { TransactionRow } from "@/components/TransactionRow";
import { Insights } from "@/components/Insights";
import { openTransactionForm } from "@/components/TransactionForm";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: any; tone: string }) {
  return (
    <Card className="!p-4">
      <div className="flex items-center gap-2 mb-2">
        <IconBadge icon={Icon} color={tone} size={28} />
        <span className="text-[12px] font-semibold text-[var(--c-muted)]">{label}</span>
      </div>
      <div className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--c-text)]">{value}</div>
      {sub && <div className="text-[12px] text-[var(--c-muted)] mt-1">{sub}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const d = useData();
  const key = monthKey(todayISO());
  const balances = useMemo(() => accountBalances(d), [d]);
  const nw = netWorth(d, balances);
  const cur = monthTotals(d, key);
  const prev = monthTotals(d, shiftMonthKey(key, -1));
  const cats = useMemo(() => categorySpending(d, key), [d, key]);
  const flow = useMemo(() => trend(d, 6), [d]);
  const budgets = useMemo(() => budgetProgress(d, key), [d, key]);
  const bills = d.bills
    .filter((b) => b.active)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
  const recent = [...d.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 7);
  const fb = friendBalances(d);
  const owed = Object.values(fb).filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const owe = -Object.values(fb).filter((v) => v < 0).reduce((s, v) => s + v, 0);
  const goalsTotal = d.goals.reduce((s, g) => s + goalSaved(g), 0);
  const spendChange = prev.expense > 0 ? ((cur.expense - prev.expense) / prev.expense) * 100 : null;
  const savingsRate = cur.income > 0 ? (cur.net / cur.income) * 100 : null;

  const startFresh = async () => {
    const ok = await confirmDialog({
      title: "Start with a clean slate?",
      message: "This removes the demo accounts, transactions, bills, budgets, goals and split expenses from this profile. Your currency and name are kept.",
      confirmText: "Remove demo data",
      danger: true,
    });
    if (ok) replaceData(emptyData({ ...d.settings, isDemo: false, dismissedNotifications: [] }));
  };

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-sm text-[var(--c-muted)]">{monthLabel(key)}</p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--c-text)]">
            {greeting()}{d.settings.userName && d.settings.userName !== "You" ? `, ${d.settings.userName.split(" ")[0]}` : ""}
          </h1>
        </div>
        <div className="hidden sm:flex gap-2">
          <Button variant="secondary" icon={ArrowLeftRight} onClick={() => openTransactionForm({ type: "transfer" })}>Transfer</Button>
          <Button icon={Plus} onClick={() => openTransactionForm()}>Add transaction</Button>
        </div>
      </div>

      {d.settings.isDemo && (
        <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center gap-3">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <p className="text-sm text-[var(--c-text)] flex-1 min-w-[200px]">You're exploring with <b>sample data</b>. Look around, then clear it when you're ready to add your own.</p>
          <Button size="sm" variant="secondary" onClick={startFresh}>Start fresh</Button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <Stat label="Net worth" icon={Wallet} tone="#a855f7" value={<Money value={nw.net} />} sub={<>Assets <Money value={nw.assets} compact /> · Debt <Money value={nw.liabilities} compact /></>} />
        <Stat label="Income this month" icon={TrendingUp} tone="#10b981" value={<Money value={cur.income} />} sub={prev.income ? <>Last month <Money value={prev.income} compact /></> : "—"} />
        <Stat
          label="Spent this month"
          icon={TrendingDown}
          tone="#f43f5e"
          value={<Money value={cur.expense} />}
          sub={spendChange == null ? "No data for last month" : <span className={spendChange > 0 ? "text-rose-500" : "text-emerald-500"}>{spendChange > 0 ? "▲" : "▼"} {Math.abs(spendChange).toFixed(0)}% vs last month</span>}
        />
        <Stat label="Saved this month" icon={PiggyBank} tone="#06b6d4" value={<Money value={cur.net} colored />} sub={savingsRate == null ? "No income yet" : `${savingsRate.toFixed(0)}% savings rate`} />
      </div>

      <Insights />

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card className="lg:col-span-2">
          <SectionTitle action={<Link href="/reports" className="text-[13px] font-semibold text-[var(--c-accent)]">Reports</Link>}>Cash flow · last 6 months</SectionTitle>
          {flow.some((m) => m.income || m.expense) ? <CashFlowChart data={flow} /> : <EmptyState icon={TrendingUp} title="No activity yet" message="Add a transaction to see your cash flow." />}
        </Card>
        <Card>
          <SectionTitle>Spending by category</SectionTitle>
          {cats.length ? (
            <>
              <DonutChart data={cats} height={170} center={<><span className="text-[11px] text-[var(--c-muted)]">Spent</span><Money value={cur.expense} compact className="font-bold text-[var(--c-text)]" /></>} />
              <div className="mt-3 space-y-2">
                {cats.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center gap-2 text-[13px]">
                    <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: c.color }} />
                    <span className="flex-1 truncate text-[var(--c-text)]">{c.name}</span>
                    <span className="text-[var(--c-muted)] tabular-nums">{c.pct.toFixed(0)}%</span>
                    <Money value={c.amount} className="w-20 text-right font-medium text-[var(--c-text)]" compact />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState icon={ChartPie} title="Nothing spent this month" />
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card>
          <SectionTitle action={<Link href="/budgets" className="text-[13px] font-semibold text-[var(--c-accent)]">Manage</Link>}>Budgets</SectionTitle>
          {budgets.length ? (
            <div className="space-y-3.5">
              {budgets.slice(0, 5).map((b) => (
                <div key={b.id}>
                  <div className="flex justify-between text-[13px] mb-1.5 gap-2">
                    <span className="font-medium truncate text-[var(--c-text)]">{b.name}</span>
                    <span className="text-[var(--c-muted)] whitespace-nowrap"><Money value={b.spent} compact /> / <Money value={b.amount} compact /></span>
                  </div>
                  <Progress value={b.pct} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={ChartPie} title="No budgets" message="Set monthly limits to keep spending in check." action={<Link href="/budgets"><Button size="sm" variant="secondary">Create a budget</Button></Link>} />
          )}
        </Card>

        <Card>
          <SectionTitle action={<Link href="/bills" className="text-[13px] font-semibold text-[var(--c-accent)]">All bills</Link>}>Upcoming bills</SectionTitle>
          {bills.length ? (
            <div className="divide-y divide-[var(--c-divider)]">
              {bills.map((b) => {
                const st = billStatus(b, d.settings.reminderDays);
                return (
                  <div key={b.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate text-[var(--c-text)]">{b.name}</p>
                      <p className="text-[12px] text-[var(--c-muted)]">{relativeDay(b.dueDate)}</p>
                    </div>
                    {st === "overdue" && <Badge tone="danger">Overdue</Badge>}
                    {st === "due-soon" && <Badge tone="warning">Due soon</Badge>}
                    <Money value={b.amount} className="text-sm font-semibold text-[var(--c-text)]" />
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={Receipt} title="No upcoming bills" action={<Link href="/bills"><Button size="sm" variant="secondary">Add a bill</Button></Link>} />
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionTitle action={<Link href="/split" className="text-[13px] font-semibold text-[var(--c-accent)]">Open</Link>}>Split balances</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-3">
                <p className="text-[12px] text-[var(--c-muted)]">You're owed</p>
                <Money value={owed} className="text-lg font-bold text-emerald-500" />
              </div>
              <div className="rounded-xl bg-rose-500/10 p-3">
                <p className="text-[12px] text-[var(--c-muted)]">You owe</p>
                <Money value={owe} className="text-lg font-bold text-rose-500" />
              </div>
            </div>
            {!d.people.length && <p className="text-[12px] text-[var(--c-muted)] mt-3 flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Add friends to split bills.</p>}
          </Card>
          <Card>
            <SectionTitle action={<Link href="/goals" className="text-[13px] font-semibold text-[var(--c-accent)]">Goals</Link>}>Savings goals</SectionTitle>
            {d.goals.length ? (
              <div className="space-y-3">
                {d.goals.slice(0, 3).map((g) => {
                  const s = goalSaved(g);
                  return (
                    <div key={g.id}>
                      <div className="flex justify-between text-[13px] mb-1.5">
                        <span className="font-medium text-[var(--c-text)] truncate">{g.name}</span>
                        <span className="text-[var(--c-muted)]">{g.target ? Math.min(100, Math.round((s / g.target) * 100)) : 0}%</span>
                      </div>
                      <Progress value={g.target ? (s / g.target) * 100 : 0} color={g.color} />
                    </div>
                  );
                })}
                <p className="text-[12px] text-[var(--c-muted)]">Total saved <Money value={goalsTotal} /></p>
              </div>
            ) : (
              <p className="text-sm text-[var(--c-muted)]">No goals yet.</p>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <SectionTitle action={<Link href="/transactions" className="text-[13px] font-semibold text-[var(--c-accent)] inline-flex items-center gap-1">See all <ArrowRight className="h-3.5 w-3.5" /></Link>}>Recent transactions</SectionTitle>
        {recent.length ? (
          <div>{recent.map((t) => <TransactionRow key={t.id} tx={t} d={d} />)}</div>
        ) : (
          <EmptyState icon={ArrowLeftRight} title="No transactions yet" message="Record your first expense or income." action={<Button icon={Plus} onClick={() => openTransactionForm()}>Add transaction</Button>} />
        )}
      </Card>
    </Page>
  );
}
