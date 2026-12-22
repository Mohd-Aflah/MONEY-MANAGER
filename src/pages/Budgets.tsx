import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Plus, Pencil, ChartPie, Trash2 } from "lucide-react";
import type { Budget } from "@shared/types";
import { useData, commit, commitWithUndo } from "@/lib/store";
import { budgetProgress, categorySpending } from "@shared/finance";
import { todayISO, monthKey, uid, parseAmount, round2, parseDate } from "@shared/format";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Select, AmountInput, Money, Progress, EmptyState, Badge, IconBadge, MonthSwitcher, SectionTitle } from "@/components/ui";

export default function Budgets() {
  const d = useData();
  const thisMonth = monthKey(todayISO());
  const [month, setMonth] = useState(thisMonth);
  const [editing, setEditing] = useState<Budget | "new" | { categoryId: string } | null>(null);
  const rows = useMemo(() => budgetProgress(d, month), [d, month]);
  const overall = rows.find((r) => r.categoryId === null);
  const catRows = rows.filter((r) => r.categoryId !== null).sort((a, b) => b.pct - a.pct);
  const unbudgeted = categorySpending(d, month).filter((c) => c.id !== "__none" && !d.budgets.some((b) => b.categoryId === c.id));

  const daysLeft = (() => {
    if (month !== thisMonth) return null;
    const t = parseDate(todayISO());
    return new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate() - t.getDate() + 1;
  })();

  const totalBudget = catRows.reduce((s, r) => s + r.amount, 0);
  const totalSpent = catRows.reduce((s, r) => s + r.spent, 0);

  return (
    <Page>
      <PageHeader title="Budgets" subtitle="Monthly limits that repeat every month" actions={<><MonthSwitcher value={month} onChange={setMonth} /><Button icon={Plus} onClick={() => setEditing("new")}>New budget</Button></>} />

      {rows.length === 0 ? (
        <Card><EmptyState icon={ChartPie} title="No budgets yet" message="Set a monthly limit for a category, or one overall limit for all spending." action={<Button icon={Plus} onClick={() => setEditing("new")}>Create a budget</Button>} /></Card>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            {overall ? (
              <Card>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-[var(--c-text)]">Overall monthly budget</p>
                  <IconButton icon={Pencil} label="Edit overall budget" onClick={() => setEditing(d.budgets.find((b) => b.id === overall.id)!)} />
                </div>
                <div className="flex items-baseline gap-2 mb-2">
                  <Money value={overall.spent} className="text-2xl font-bold text-[var(--c-text)]" />
                  <span className="text-sm text-[var(--c-muted)]">of <Money value={overall.amount} /></span>
                </div>
                <Progress value={overall.pct} />
                <p className="text-[12px] text-[var(--c-muted)] mt-2">
                  {overall.remaining >= 0 ? <><Money value={overall.remaining} /> left</> : <span className="text-rose-500"><Money value={-overall.remaining} /> over budget</span>}
                  {daysLeft && overall.remaining > 0 ? <> · about <Money value={overall.remaining / daysLeft} /> a day for {daysLeft} days</> : null}
                </p>
              </Card>
            ) : (
              <Card className="flex flex-col justify-center">
                <p className="text-sm font-semibold text-[var(--c-text)]">No overall budget</p>
                <p className="text-[13px] text-[var(--c-muted)] mb-3">Cap total monthly spending across every category.</p>
                <Button size="sm" variant="secondary" className="self-start" onClick={() => setEditing({ categoryId: "" })}>Set overall budget</Button>
              </Card>
            )}
            <Card>
              <p className="text-sm font-semibold text-[var(--c-text)] mb-2">Category budgets</p>
              <div className="flex items-baseline gap-2 mb-2">
                <Money value={totalSpent} className="text-2xl font-bold text-[var(--c-text)]" />
                <span className="text-sm text-[var(--c-muted)]">of <Money value={totalBudget} /></span>
              </div>
              <Progress value={totalBudget ? (totalSpent / totalBudget) * 100 : 0} />
              <p className="text-[12px] text-[var(--c-muted)] mt-2">
                {catRows.filter((r) => r.status === "over").length} over · {catRows.filter((r) => r.status === "warn").length} close to limit · {catRows.filter((r) => r.status === "ok").length} on track
              </p>
            </Card>
          </div>

          {catRows.length > 0 && (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-4">
              {catRows.map((r) => (
                <Card key={r.id}>
                  <div className="flex items-center gap-3 mb-3">
                    <IconBadge icon={r.icon} color={r.color} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate text-[var(--c-text)]">{r.name}</p>
                      <p className="text-[12px] text-[var(--c-muted)]"><Money value={r.spent} /> of <Money value={r.amount} /></p>
                    </div>
                    {r.status === "over" ? <Badge tone="danger">Over</Badge> : r.status === "warn" ? <Badge tone="warning">{Math.round(r.pct)}%</Badge> : <Badge tone="success">{Math.round(r.pct)}%</Badge>}
                    <IconButton icon={Pencil} label={`Edit ${r.name} budget`} onClick={() => setEditing(d.budgets.find((b) => b.id === r.id)!)} />
                  </div>
                  <Progress value={r.pct} />
                  <div className="flex justify-between text-[12px] mt-2">
                    <span className={r.remaining < 0 ? "text-rose-500" : "text-[var(--c-muted)]"}>
                      {r.remaining >= 0 ? <><Money value={r.remaining} /> left</> : <><Money value={-r.remaining} /> over</>}
                    </span>
                    <Link href={`/transactions?category=${r.categoryId}`} className="text-[var(--c-accent)] font-semibold">Transactions</Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {unbudgeted.length > 0 && (
        <Card>
          <SectionTitle>Spending without a budget</SectionTitle>
          <div className="divide-y divide-[var(--c-divider)]">
            {unbudgeted.map((c) => (
              <div key={c.id} className="flex items-center gap-3 py-2.5">
                <IconBadge icon={c.icon} color={c.color} size={32} />
                <span className="flex-1 text-sm text-[var(--c-text)] truncate">{c.name}</span>
                <Money value={c.amount} className="text-sm font-semibold text-[var(--c-text)]" />
                <Button size="sm" variant="secondary" onClick={() => setEditing({ categoryId: c.id })}>Set budget</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {editing && <BudgetForm init={editing} onClose={() => setEditing(null)} />}
    </Page>
  );
}

function BudgetForm({ init, onClose }: { init: Budget | "new" | { categoryId: string }; onClose: () => void }) {
  const d = useData();
  const existing = init !== "new" && "id" in init ? init : null;
  const preset = init !== "new" && !("id" in init) ? init.categoryId : undefined;
  const taken = new Set(d.budgets.filter((b) => b.id !== existing?.id).map((b) => b.categoryId ?? "__all"));
  const options = d.categories.filter((c) => c.type === "expense" && !taken.has(c.id));
  const firstFree = taken.has("__all") ? options[0]?.id ?? "" : "__all";
  const [cat, setCat] = useState(existing ? existing.categoryId ?? "__all" : preset === "" ? "__all" : preset ?? firstFree);
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter a monthly limit above zero");
    if (!cat) return setError("Pick a category");
    const categoryId = cat === "__all" ? null : cat;
    commit((dd) => {
      if (existing) {
        const b = dd.budgets.find((x) => x.id === existing.id);
        if (b) Object.assign(b, { categoryId, amount: amt });
      } else dd.budgets.push({ id: uid(), categoryId, amount: amt });
    });
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    commitWithUndo("Budget removed", (dd) => {
      dd.budgets = dd.budgets.filter((b) => b.id !== existing.id);
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? "Edit budget" : "New budget"}
      footer={
        <>
          {existing && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Applies to">
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            {(!taken.has("__all") || cat === "__all") && <option value="__all">All spending (overall)</option>}
            {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            {cat && cat !== "__all" && !options.some((c) => c.id === cat) && <option value={cat}>{d.categories.find((c) => c.id === cat)?.name ?? "Category"}</option>}
          </Select>
        </Field>
        <Field label="Monthly limit" error={error}>
          <AmountInput value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }} data-autofocus />
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
