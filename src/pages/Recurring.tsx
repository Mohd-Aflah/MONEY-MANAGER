import { useState } from "react";
import { ArrowLeftRight, Pause, Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import type { Recurring, TxType } from "@shared/types";
import { applyDueRecurring, recurringEnded, recurringPerMonth, toggleRecurring } from "@shared/finance";
import { dayOfMonth, formatDate, FREQUENCY_LABEL, parseAmount, relativeDayInline, REPEATS, round2, todayISO, uid } from "@shared/format";
import { commit, commitWithUndo, useData } from "@/lib/store";
import { AmountInput, Badge, Button, Card, EmptyState, Field, IconBadge, IconButton, Input, Modal, Money, Page, PageHeader, Segmented, Select } from "@/components/ui";

export default function RecurringPage() {
  const d = useData();
  const [editing, setEditing] = useState<Recurring | "new" | null>(null);
  const per = recurringPerMonth(d);
  const rows = [...d.recurring].sort((a, b) => Number(!!a.paused || recurringEnded(a)) - Number(!!b.paused || recurringEnded(b)) || a.nextDate.localeCompare(b.nextDate));
  const acc = (id?: string) => d.accounts.find((a) => a.id === id)?.name ?? "?";

  return (
    <Page>
      <PageHeader title="Repeating" subtitle="Salary, rent and transfers that record themselves. Totals are per month." actions={<Button icon={Plus} onClick={() => setEditing("new")}>New</Button>} />
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={Repeat} title="Nothing repeats yet" message="Add your salary, rent or a monthly transfer once. It's recorded for you on each date." action={<Button icon={Plus} onClick={() => setEditing("new")}>Add one</Button>} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <Card className="!p-3 sm:!p-4 min-w-0"><p className="text-[12px] text-[var(--c-muted)]">In<span className="hidden sm:inline"> per month</span></p><Money value={per.income} className="text-[15px] sm:text-xl font-bold text-emerald-500" /></Card>
            <Card className="!p-3 sm:!p-4 min-w-0"><p className="text-[12px] text-[var(--c-muted)]">Out<span className="hidden sm:inline"> per month</span></p><Money value={per.expense} className="text-[15px] sm:text-xl font-bold text-[var(--c-text)]" /></Card>
            <Card className="!p-3 sm:!p-4 min-w-0"><p className="text-[12px] text-[var(--c-muted)]">Left over</p><Money value={per.income - per.expense} colored className="text-[15px] sm:text-xl font-bold" /></Card>
          </div>
          <Card className="divide-y divide-[var(--c-divider)] !py-1">
            {rows.map((r) => {
              const cat = d.categories.find((c) => c.id === r.categoryId);
              const ended = recurringEnded(r);
              return (
                <div key={r.id} className="flex items-center gap-3 py-3">
                  <IconBadge icon={r.type === "transfer" ? ArrowLeftRight : cat?.icon ?? "repeat"} color={cat?.color ?? "#6366f1"} />
                  <button type="button" onClick={() => setEditing(r)} className="flex-1 min-w-0 text-left">
                    <span className="flex items-center gap-2">
                      <span className="font-medium truncate text-[var(--c-text)]">{r.note || cat?.name || (r.type === "transfer" ? "Transfer" : r.type === "income" ? "Income" : "Expense")}</span>
                      {ended ? <Badge>Ended</Badge> : r.paused ? <Badge tone="warning">Paused</Badge> : null}
                    </span>
                    <span className="block text-[12px] text-[var(--c-muted)]">
                      {FREQUENCY_LABEL[r.frequency]}{ended || r.paused ? "" : ` · next ${relativeDayInline(r.nextDate)}`} · {r.type === "transfer" ? `${acc(r.accountId)} → ${acc(r.toAccountId)}` : acc(r.accountId)}
                    </span>
                  </button>
                  <Money value={r.type === "expense" ? -r.amount : r.amount} sign={r.type === "income"} colored={r.type === "income"} className="font-semibold text-[var(--c-text)]" />
                  {!ended && (
                    <IconButton
                      icon={r.paused ? Play : Pause}
                      label={`${r.paused ? "Resume" : "Pause"} ${r.note}`}
                      onClick={() => commit((dd) => toggleRecurring(dd, r.id))}
                    />
                  )}
                  <IconButton icon={Pencil} className="hidden sm:inline-flex" label={`Edit ${r.note}`} onClick={() => setEditing(r)} />
                </div>
              );
            })}
          </Card>
        </>
      )}
      {editing && <RecurringForm rule={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Page>
  );
}

function RecurringForm({ rule, onClose }: { rule: Recurring | null; onClose: () => void }) {
  const d = useData();
  const accounts = d.accounts.filter((a) => !a.archived || a.id === rule?.accountId || a.id === rule?.toAccountId);
  const [type, setType] = useState<TxType>(rule?.type ?? "expense");
  const [amount, setAmount] = useState(rule ? String(rule.amount) : "");
  const [note, setNote] = useState(rule?.note ?? "");
  const [accountId, setAccountId] = useState(rule?.accountId ?? accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(rule?.toAccountId ?? "");
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? "");
  const [frequency, setFrequency] = useState<Recurring["frequency"]>(rule?.frequency ?? "monthly");
  const [nextDate, setNextDate] = useState(rule?.nextDate ?? todayISO());
  const [endDate, setEndDate] = useState(rule?.endDate ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter an amount greater than zero");
    if (!accountId) return setError("Add an account first (Accounts page)");
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) return setError("Pick two different accounts");
    if (!nextDate) return setError("Pick the next date");
    if (endDate && endDate < nextDate) return setError("The end date is before the next date");
    const fields = {
      type, amount: amt, note: note.trim(), accountId, frequency, nextDate,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" ? undefined : categoryId || undefined,
      endDate: endDate || undefined,
      anchorDay: rule && rule.nextDate === nextDate ? rule.anchorDay : dayOfMonth(nextDate),
    };
    commit((dd) => {
      const x = rule && dd.recurring.find((r) => r.id === rule.id);
      if (x) Object.assign(x, fields);
      else dd.recurring.push({ id: uid(), ...fields, createdAt: new Date().toISOString() });
      applyDueRecurring(dd);
    });
    onClose();
  };

  const remove = () => {
    if (!rule) return;
    commitWithUndo("Stopped repeating", (dd) => void (dd.recurring = dd.recurring.filter((r) => r.id !== rule.id)));
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={rule ? "Edit repeating transaction" : "New repeating transaction"}
      footer={<>{rule && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Stop</Button>}<Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Segmented className="w-full" value={type} onChange={(v) => { setType(v); setCategoryId(""); setError(null); }} options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }, { value: "transfer", label: "Transfer" }]} />
        <Field label="Amount" error={error}><AmountInput value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }} data-autofocus /></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Salary, Rent" maxLength={120} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === "transfer" ? "From" : "Account"}>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.length === 0 && <option value="">No accounts</option>}
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          {type === "transfer" ? (
            <Field label="To">
              <Select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                <option value="">Choose…</option>
                {accounts.filter((a) => a.id !== accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
          ) : (
            <Field label="Category">
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">None</option>
                {d.categories.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Repeats">
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Recurring["frequency"])}>
              {REPEATS.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
            </Select>
          </Field>
          <Field label="Next date"><Input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></Field>
        </div>
        <Field label="Ends (optional)"><Input type="date" value={endDate} min={nextDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
        {nextDate && nextDate <= todayISO() && <p className="text-[12px] text-[var(--c-muted)]">{nextDate === todayISO() ? "Today's is" : `Every date from ${formatDate(nextDate)} up to today is`} recorded as soon as you save.</p>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
