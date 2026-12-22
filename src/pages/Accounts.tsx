import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Plus, Pencil, ArrowLeftRight, Wallet, CreditCard, Landmark, PiggyBank, Banknote, Smartphone, List, Archive, ArchiveRestore, Trash2 } from "lucide-react";
import type { Account, AccountKind } from "@shared/types";
import { useData, commit, commitWithUndo } from "@/lib/store";
import { accountBalances, netWorth, ACCOUNT_KIND_LABEL } from "@shared/finance";
import { uid, parseAmount, round2, PALETTE } from "@shared/format";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Input, Select, AmountInput, ColorPicker, Money, Progress, EmptyState, Badge, IconBadge, confirmDialog } from "@/components/ui";
import { openTransactionForm } from "@/components/TransactionForm";

const KIND_ICON: Record<AccountKind, any> = { bank: Landmark, savings: PiggyBank, cash: Banknote, wallet: Smartphone, card: CreditCard };

export default function Accounts() {
  const d = useData();
  const bal = useMemo(() => accountBalances(d), [d]);
  const nw = netWorth(d, bal);
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const active = d.accounts.filter((a) => !a.archived);
  const money = active.filter((a) => a.kind !== "card");
  const cards = active.filter((a) => a.kind === "card");
  const archived = d.accounts.filter((a) => a.archived);
  const txCount = (id: string) => d.transactions.filter((t) => t.accountId === id || t.toAccountId === id).length;

  const remove = async (a: Account) => {
    const n = txCount(a.id);
    const ok = await confirmDialog({
      title: `Delete ${a.name}?`,
      message: n ? `This also deletes its ${n} transaction${n === 1 ? "" : "s"} (including transfers). Archive it instead if you want to keep the history.` : "This account has no transactions.",
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    commitWithUndo(`${a.name} deleted`, (dd) => {
      dd.accounts = dd.accounts.filter((x) => x.id !== a.id);
      dd.transactions = dd.transactions.filter((t) => t.accountId !== a.id && t.toAccountId !== a.id);
      for (const b of dd.bills) if (b.accountId === a.id) b.accountId = undefined;
    });
  };

  const setArchived = (a: Account, v: boolean) => commit((dd) => {
    const x = dd.accounts.find((y) => y.id === a.id);
    if (x) x.archived = v;
  });

  const renderAccount = (a: Account) => {
    const b = bal[a.id] ?? 0;
    const isCard = a.kind === "card";
    const owed = isCard ? Math.max(0, -b) : 0;
    const util = isCard && a.creditLimit ? (owed / a.creditLimit) * 100 : 0;
    return (
      <Card key={a.id} className="relative overflow-hidden group">
        <div className="absolute inset-x-0 top-0 h-1" style={{ background: a.color }} />
        <div className="flex items-start gap-3">
          <IconBadge icon={KIND_ICON[a.kind]} color={a.color} size={42} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate text-[var(--c-text)]">{a.name}</p>
            <p className="text-[12px] text-[var(--c-muted)]">
              {ACCOUNT_KIND_LABEL[a.kind]}
              {a.last4 ? ` · •••• ${a.last4}` : ""}
            </p>
          </div>
          <IconButton icon={Pencil} label={`Edit ${a.name}`} onClick={() => setEditing(a)} />
        </div>
        <div className="mt-4">
          <p className="text-[12px] text-[var(--c-muted)]">{isCard ? (b > 0 ? "Credit balance" : "Amount owed") : "Balance"}</p>
          <Money value={isCard ? (b > 0 ? b : owed) : b} className={`text-2xl font-bold tracking-tight ${isCard && owed > 0 ? "text-rose-500" : b < 0 ? "text-rose-500" : "text-[var(--c-text)]"}`} />
        </div>
        {isCard && a.creditLimit ? (
          <div className="mt-3">
            <Progress value={util} />
            <div className="flex justify-between text-[12px] text-[var(--c-muted)] mt-1.5">
              <span>{util.toFixed(0)}% used</span>
              <span>Available <Money value={Math.max(0, a.creditLimit - owed)} /></span>
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 mt-4">
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => openTransactionForm({ accountId: a.id })}>Add</Button>
          <Button size="sm" variant="secondary" icon={ArrowLeftRight} onClick={() => openTransactionForm({ type: "transfer", accountId: isCard ? money[0]?.id : a.id, toAccountId: isCard ? a.id : undefined })}>
            {isCard ? "Pay card" : "Transfer"}
          </Button>
          <Link href={`/transactions?account=${a.id}`}>
            <Button size="sm" variant="ghost" icon={List}>History</Button>
          </Link>
        </div>
      </Card>
    );
  };

  return (
    <Page>
      <PageHeader title="Accounts" subtitle="Balances update automatically from your transactions" actions={<Button icon={Plus} onClick={() => setEditing("new")}>New account</Button>} />

      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Net worth</p><Money value={nw.net} className="text-lg sm:text-xl font-bold text-[var(--c-text)]" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Assets</p><Money value={nw.assets} className="text-lg sm:text-xl font-bold text-emerald-500" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Debt</p><Money value={nw.liabilities} className="text-lg sm:text-xl font-bold text-rose-500" /></Card>
      </div>

      {active.length === 0 && (
        <Card><EmptyState icon={Wallet} title="No accounts yet" message="Add a bank account, cash wallet or credit card to start tracking balances." action={<Button icon={Plus} onClick={() => setEditing("new")}>New account</Button>} /></Card>
      )}

      {money.length > 0 && (
        <>
          <h2 className="section-label mb-3">Accounts & cash</h2>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">{money.map(renderAccount)}</div>
        </>
      )}
      {cards.length > 0 && (
        <>
          <h2 className="section-label mb-3">Credit cards</h2>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">{cards.map(renderAccount)}</div>
        </>
      )}

      {archived.length > 0 && (
        <div>
          <button className="section-label mb-3 hover:text-[var(--c-text)]" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Hide" : "Show"} archived ({archived.length})
          </button>
          {showArchived && (
            <Card className="divide-y divide-[var(--c-divider)] !py-1">
              {archived.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-3">
                  <IconBadge icon={KIND_ICON[a.kind]} color={a.color} size={34} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-[var(--c-text)]">{a.name}</p>
                    <Money value={bal[a.id] ?? 0} className="text-[12px] text-[var(--c-muted)]" />
                  </div>
                  <IconButton icon={ArchiveRestore} label="Restore" onClick={() => setArchived(a, false)} />
                  <IconButton icon={Trash2} label="Delete" onClick={() => remove(a)} className="hover:!text-rose-500" />
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {editing && (
        <AccountForm
          account={editing === "new" ? null : editing}
          currentBalance={editing === "new" ? 0 : bal[editing.id] ?? 0}
          onClose={() => setEditing(null)}
          onArchive={(a) => {
            setArchived(a, true);
            setEditing(null);
          }}
          onDelete={(a) => {
            setEditing(null);
            remove(a);
          }}
        />
      )}
    </Page>
  );
}

function AccountForm({ account, currentBalance, onClose, onArchive, onDelete }: { account: Account | null; currentBalance: number; onClose: () => void; onArchive: (a: Account) => void; onDelete: (a: Account) => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? "bank");
  const isCard = kind === "card";
  // Cards are entered as "amount owed" (positive) and stored as a negative balance.
  const [balance, setBalance] = useState(account ? String(account.kind === "card" ? round2(-currentBalance) : currentBalance) : "");
  const [limit, setLimit] = useState(account?.creditLimit ? String(account.creditLimit) : "");
  const [last4, setLast4] = useState(account?.last4 ?? "");
  const [color, setColor] = useState(account?.color ?? PALETTE[0]);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError("Give the account a name");
    const entered = balance.trim() === "" ? 0 : parseAmount(balance);
    if (isNaN(entered)) return setError("Balance must be a number");
    const lim = limit.trim() === "" ? undefined : parseAmount(limit);
    if (lim !== undefined && (isNaN(lim) || lim < 0)) return setError("Credit limit must be a positive number");
    const desired = isCard ? -entered : entered;
    commit((dd) => {
      if (account) {
        const a = dd.accounts.find((x) => x.id === account.id);
        if (!a) return;
        // Keep transactions intact: shift the opening balance so the current balance matches what was entered.
        a.openingBalance = round2(a.openingBalance + (desired - currentBalance));
        Object.assign(a, { name: name.trim(), kind, color, last4: last4.trim() || undefined, creditLimit: isCard ? lim : undefined });
      } else {
        dd.accounts.push({ id: uid(), name: name.trim(), kind, openingBalance: round2(desired), creditLimit: isCard ? lim : undefined, color, last4: last4.trim() || undefined, createdAt: new Date().toISOString() });
      }
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={account ? "Edit account" : "New account"}
      footer={
        <>
          {account && (
            <div className="mr-auto flex gap-1">
              <IconButton icon={Archive} label="Archive account" onClick={() => onArchive(account)} />
              <IconButton icon={Trash2} label="Delete account" onClick={() => onDelete(account)} className="hover:!text-rose-500" />
            </div>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Name" error={error}>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. HDFC Savings" maxLength={40} data-autofocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
              {(Object.keys(ACCOUNT_KIND_LABEL) as AccountKind[]).map((k) => <option key={k} value={k}>{ACCOUNT_KIND_LABEL[k]}</option>)}
            </Select>
          </Field>
          <Field label="Last 4 digits (optional)">
            <Input value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="1234" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={isCard ? "Amount owed now" : "Current balance"} hint={account ? "Changing this adds no transaction." : undefined}>
            <AmountInput value={balance} onChange={(e) => setBalance(e.target.value)} />
          </Field>
          {isCard && (
            <Field label="Credit limit">
              <AmountInput value={limit} onChange={(e) => setLimit(e.target.value)} />
            </Field>
          )}
        </div>
        <Field label="Color">
          <ColorPicker value={color} onChange={setColor} colors={PALETTE} />
        </Field>
        {account && <p className="text-[12px] text-[var(--c-muted)] flex items-center gap-1.5"><Badge>Tip</Badge> Archive hides an account but keeps its history.</p>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
