import { useMemo, useState } from "react";
import { Plus, Pencil, Receipt, Check, Trash2, History, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { Bill, Frequency } from "@shared/types";
import { useData, commit, commitWithUndo, payBill } from "@/lib/store";
import { billStatus, nextBillDate, undoLastBillPayment, type BillStatus } from "@shared/finance";
import { todayISO, uid, parseAmount, round2, relativeDay, formatDate, FREQUENCY_LABEL, daysUntil, dayOfMonth } from "@shared/format";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Input, Select, AmountInput, Money, EmptyState, Badge, IconBadge, Segmented, SectionTitle } from "@/components/ui";

const TONE: Record<BillStatus, "danger" | "warning" | "neutral" | "success"> = { overdue: "danger", "due-soon": "warning", upcoming: "neutral", paid: "success" };
const LABEL: Record<BillStatus, string> = { overdue: "Overdue", "due-soon": "Due soon", upcoming: "Upcoming", paid: "Paid" };

/** Rough monthly cost of a recurring bill. */
const monthlyCost = (b: Bill) => ({ weekly: (b.amount * 52) / 12, monthly: b.amount, quarterly: b.amount / 3, yearly: b.amount / 12, once: 0 })[b.frequency];

export default function Bills() {
  const d = useData();
  const [tab, setTab] = useState<"active" | "paid">("active");
  const [editing, setEditing] = useState<Bill | "new" | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [history, setHistory] = useState<Bill | null>(null);
  const rd = d.settings.reminderDays;

  const active = useMemo(() => d.bills.filter((b) => b.active).sort((a, b) => a.dueDate.localeCompare(b.dueDate)), [d.bills]);
  const paidOnce = d.bills.filter((b) => !b.active);
  const overdue = active.filter((b) => billStatus(b, rd) === "overdue");
  const next30 = active.filter((b) => daysUntil(b.dueDate) <= 30);
  const monthly = active.reduce((s, b) => s + monthlyCost(b), 0);
  const recentPayments = d.bills.flatMap((b) => b.history.map((h) => ({ ...h, bill: b }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  const row = (b: Bill) => {
    const st = billStatus(b, rd);
    const cat = d.categories.find((c) => c.id === b.categoryId);
    return (
      <div key={b.id} className="flex items-center gap-3 py-3">
        <IconBadge icon={cat?.icon ?? "receipt"} color={st === "overdue" ? "#ef4444" : cat?.color ?? "#a855f7"} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate text-[var(--c-text)]">{b.name}</p>
            <Badge tone={TONE[st]}>{LABEL[st]}</Badge>
          </div>
          <p className="text-[12px] text-[var(--c-muted)] truncate">
            {b.active ? relativeDay(b.dueDate) : `Paid ${b.history[0] ? formatDate(b.history[0].date) : ""}`} · {FREQUENCY_LABEL[b.frequency]}
            {b.accountId ? ` · ${d.accounts.find((a) => a.id === b.accountId)?.name ?? ""}` : ""}
          </p>
        </div>
        <Money value={b.amount} className="font-semibold text-[var(--c-text)] hidden sm:inline" />
        {b.active && <Button size="sm" icon={Check} onClick={() => setPaying(b)}>Pay</Button>}
        {b.history.length > 0 && <IconButton icon={History} label="Payment history" onClick={() => setHistory(b)} />}
        <IconButton icon={Pencil} label={`Edit ${b.name}`} onClick={() => setEditing(b)} />
      </div>
    );
  };

  return (
    <Page>
      <PageHeader title="Bills" subtitle="Recurring payments and reminders" actions={<Button icon={Plus} onClick={() => setEditing("new")}>New bill</Button>} />

      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Overdue</p><p className={`text-xl font-bold ${overdue.length ? "text-rose-500" : "text-[var(--c-text)]"}`}>{overdue.length}</p></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Due in 30 days</p><Money value={next30.reduce((s, b) => s + b.amount, 0)} className="text-xl font-bold text-[var(--c-text)]" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Per month</p><Money value={monthly} className="text-xl font-bold text-[var(--c-text)]" /></Card>
      </div>

      <Card className="mb-4">
        <div className="flex items-center justify-between mb-1">
          <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "active", label: `Upcoming (${active.length})` }, { value: "paid", label: `Paid one-time (${paidOnce.length})` }]} />
        </div>
        {(tab === "active" ? active : paidOnce).length === 0 ? (
          <EmptyState icon={Receipt} title={tab === "active" ? "No upcoming bills" : "Nothing here yet"} message={tab === "active" ? "Add rent, subscriptions, utilities and more to get reminders." : "One-time bills move here once paid."} action={tab === "active" ? <Button icon={Plus} onClick={() => setEditing("new")}>Add a bill</Button> : undefined} />
        ) : (
          <div className="divide-y divide-[var(--c-divider)]">{(tab === "active" ? active : paidOnce).map(row)}</div>
        )}
      </Card>

      {recentPayments.length > 0 && (
        <Card>
          <SectionTitle>Recent payments</SectionTitle>
          <div className="divide-y divide-[var(--c-divider)]">
            {recentPayments.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="text-[var(--c-text)] font-medium">{p.bill.name}</p>
                  <p className="text-[12px] text-[var(--c-muted)]">Paid {formatDate(p.date)} · due {formatDate(p.dueDate)}</p>
                </div>
                <Money value={p.amount} className="font-semibold text-[var(--c-text)]" />
              </div>
            ))}
          </div>
        </Card>
      )}

      {editing && <BillForm bill={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {paying && <PayForm bill={paying} onClose={() => setPaying(null)} />}
      {history && <HistoryModal bill={d.bills.find((b) => b.id === history.id) ?? history} onClose={() => setHistory(null)} />}
    </Page>
  );
}

function PayForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const d = useData();
  const accounts = d.accounts.filter((a) => !a.archived);
  const [amount, setAmount] = useState(String(bill.amount));
  const [accountId, setAccountId] = useState(bill.accountId && accounts.some((a) => a.id === bill.accountId) ? bill.accountId : accounts[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter the amount paid");
    const next = bill.frequency === "once" ? undefined : `Next due ${formatDate(nextBillDate(bill))}`;
    payBill(`${bill.name} marked as paid`, next, bill.id, { accountId: accountId || undefined, amount: amt, date });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`Pay ${bill.name}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Check} onClick={save}>Mark as paid</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Amount paid" error={error}><AmountInput value={amount} onChange={(e) => setAmount(e.target.value)} data-autofocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Paid from" hint="Records an expense on this account">
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Don't record a transaction</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Date paid"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function HistoryModal({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const undoLast = () => {
    const last = bill.history[0];
    if (!last) return;
    commitWithUndo("Payment undone", (dd) => undoLastBillPayment(dd, bill.id));
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`${bill.name} · history`} footer={<><Button variant="danger" icon={RotateCcw} onClick={undoLast} className="mr-auto">Undo last payment</Button><Button variant="secondary" onClick={onClose}>Close</Button></>}>
      <div className="divide-y divide-[var(--c-divider)]">
        {bill.history.map((h) => (
          <div key={h.id} className="flex justify-between py-2.5 text-sm">
            <div>
              <p className="text-[var(--c-text)]">{formatDate(h.date)}</p>
              <p className="text-[12px] text-[var(--c-muted)]">For due date {formatDate(h.dueDate)}{h.txId ? " · recorded as expense" : ""}</p>
            </div>
            <Money value={h.amount} className="font-semibold text-[var(--c-text)]" />
          </div>
        ))}
      </div>
    </Modal>
  );
}

function BillForm({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const d = useData();
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [dueDate, setDueDate] = useState(bill?.dueDate ?? todayISO());
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? "monthly");
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? "cat_utilities");
  const [accountId, setAccountId] = useState(bill?.accountId ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError("Name the bill");
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter an amount above zero");
    if (!dueDate) return setError("Pick a due date");
    commit((dd) => {
      const fields = { name: name.trim(), amount: amt, dueDate, frequency, categoryId: d.categories.some((c) => c.id === categoryId) ? categoryId : undefined, accountId: accountId || undefined };
      if (bill) {
        const b = dd.bills.find((x) => x.id === bill.id);
        if (b) Object.assign(b, fields, { active: true }, dueDate !== bill.dueDate && { anchorDay: dayOfMonth(dueDate) });
      } else dd.bills.push({ id: uid(), ...fields, anchorDay: dayOfMonth(dueDate), active: true, history: [], createdAt: new Date().toISOString() });
    });
    onClose();
  };

  const remove = () => {
    if (!bill) return;
    commitWithUndo(`${bill.name} deleted`, (dd) => {
      dd.bills = dd.bills.filter((b) => b.id !== bill.id);
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={bill ? "Edit bill" : "New bill"}
      footer={
        <>
          {bill && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Name" error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Rent, Netflix" maxLength={40} data-autofocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount"><AmountInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label={bill?.history.length ? "Next due date" : "Due date"}><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Repeats">
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">None</option>
              {d.categories.filter((c) => c.type === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Usually paid from (optional)">
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Ask when paying</option>
            {d.accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
