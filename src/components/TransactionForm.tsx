import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Recurring, Transaction, TxType } from "@shared/types";
import { applyDueRecurring, recurringFrom } from "@shared/finance";
import { commit, commitWithUndo, useData } from "@/lib/store";
import { todayISO, uid, parseAmount, round2, FREQUENCY_LABEL, REPEATS } from "@shared/format";
import { Modal, Button, Field, Input, Select, AmountInput, Segmented, IconBadge } from "./ui";
import { cn } from "@/lib/utils";
import { suggestCategory } from "@shared/smart/categorize";
import { QuickFill } from "./QuickFill";

type Init = Partial<Transaction> & { id?: string };

/* A tiny global store so any page (or the + button) can open the form. */
let current: Init | null = null;
const subs = new Set<() => void>();
export function openTransactionForm(init: Init = {}) {
  current = init;
  subs.forEach((s) => s());
}
function closeForm() {
  current = null;
  subs.forEach((s) => s());
}

export function TransactionFormHost() {
  const init = useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => current,
  );
  return init ? <TransactionForm key={init.id ?? "new"} init={init} onClose={closeForm} /> : null;
}

function TransactionForm({ init, onClose }: { init: Init; onClose: () => void }) {
  const d = useData();
  const editing = d.transactions.find((t) => t.id === init.id);
  const accounts = d.accounts.filter((a) => !a.archived || a.id === editing?.accountId || a.id === editing?.toAccountId);

  const [type, setType] = useState<TxType>(editing?.type ?? init.type ?? "expense");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : init.amount ? String(init.amount) : "");
  const [accountId, setAccountId] = useState(editing?.accountId ?? init.accountId ?? accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(editing?.toAccountId ?? init.toAccountId ?? accounts.find((a) => a.id !== (init.accountId ?? accounts[0]?.id))?.id ?? "");
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? init.categoryId ?? "");
  /** Once a category is picked by hand, the note no longer changes it. */
  const [picked, setPicked] = useState(!!(editing ?? init.categoryId));
  const [date, setDate] = useState(editing?.date ?? init.date ?? todayISO());
  const [note, setNote] = useState(editing?.note ?? init.note ?? "");
  const [repeat, setRepeat] = useState<Recurring["frequency"] | "">("");
  const [error, setError] = useState<string | null>(null);

  const cats = useMemo(() => d.categories.filter((c) => c.type === (type === "income" ? "income" : "expense")), [d.categories, type]);

  useEffect(() => {
    if (type !== "transfer" && categoryId && !cats.some((c) => c.id === categoryId)) setCategoryId("");
  }, [type, cats, categoryId]);

  const changeNote = (v: string) => {
    setNote(v);
    if (!picked && type !== "transfer") setCategoryId(suggestCategory(d, v, type)?.categoryId ?? "");
  };

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter an amount greater than zero");
    if (!accountId) return setError("Add an account first (Accounts page)");
    if (type === "transfer") {
      if (!toAccountId) return setError("Pick the account to transfer to");
      if (toAccountId === accountId) return setError("Pick two different accounts");
    }
    if (!date) return setError("Pick a date");
    const tx: Transaction = {
      id: editing?.id ?? uid(),
      type,
      amount: amt,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" ? undefined : categoryId || undefined,
      note: note.trim(),
      date,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
      billId: editing?.billId,
      recurringId: editing?.recurringId,
    };
    commit((dd) => {
      const i = dd.transactions.findIndex((t) => t.id === tx.id);
      if (i >= 0) dd.transactions[i] = tx;
      else dd.transactions.push(tx);
      if (!editing && repeat) {
        const rule = recurringFrom(tx, repeat);
        tx.recurringId = rule.id;
        dd.recurring.push(rule);
        applyDueRecurring(dd);
      }
    });
    toast.success(editing ? "Transaction updated" : type === "transfer" ? "Transfer recorded" : `${type === "income" ? "Income" : "Expense"} added`);
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    commitWithUndo("Transaction deleted", (dd) => {
      dd.transactions = dd.transactions.filter((t) => t.id !== editing.id);
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Edit transaction" : "New transaction"}
      footer={
        <>
          {editing && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>{editing ? "Save" : "Add"}</Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {!editing && (
          <QuickFill
            onFill={(x) => {
              if (x.type) setType(x.type);
              if (x.amount) setAmount(String(x.amount));
              if (x.accountId) setAccountId(x.accountId);
              if (x.toAccountId) setToAccountId(x.toAccountId);
              if (x.date) setDate(x.date);
              if (x.note !== undefined) setNote(x.note);
              setCategoryId(x.categoryId ?? "");
              setPicked(false);
              setError(null);
            }}
          />
        )}
        <Segmented
          className="w-full"
          value={type}
          onChange={(v) => {
            setType(v);
            setError(null);
          }}
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
            { value: "transfer", label: "Transfer" },
          ]}
        />
        <Field label="Amount" error={error}>
          <AmountInput
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
            className={cn("text-2xl font-bold h-14", type === "income" ? "text-emerald-500" : type === "expense" ? "" : "")}
            data-autofocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === "transfer" ? "From" : "Account"}>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.length === 0 && <option value="">No accounts</option>}
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          </Field>
          {type === "transfer" ? (
            <Field label="To">
              <Select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                <option value="">Choose…</option>
                {accounts.filter((a) => a.id !== accountId).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          )}
        </div>
        {type === "transfer" && (
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        )}
        {type !== "transfer" && (
          <div>
            <span className="block text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">Category</span>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {cats.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => (setPicked(true), setCategoryId(categoryId === c.id ? "" : c.id))}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl p-2 border transition text-center",
                    categoryId === c.id ? "border-[var(--c-accent)] bg-purple-500/10" : "border-transparent bg-[var(--c-surface-2)]/60 hover:bg-[var(--c-surface-2)]",
                  )}
                >
                  <IconBadge icon={c.icon} color={c.color} size={30} />
                  <span className="text-[11px] font-medium leading-tight text-[var(--c-text)] line-clamp-2">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label="Note">
          <Input value={note} onChange={(e) => changeNote(e.target.value)} placeholder={type === "transfer" ? "e.g. Card payment" : "What was it for?"} maxLength={120} />
        </Field>
        {!editing && (
          <Field label="Repeat" hint={repeat ? "It will be recorded automatically on each date. Manage it under Repeating." : undefined}>
            <Select value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)}>
              <option value="">Doesn't repeat</option>
              {REPEATS.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
            </Select>
          </Field>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
