import { useMemo, useState } from "react";
import { Link, Route, Switch, useLocation, useParams } from "wouter";
import { Plus, UserPlus, Users, ArrowLeft, HandCoins, Pencil, Trash2, Receipt, Check, Shuffle, Scale } from "lucide-react";
import { toast } from "sonner";
import type { Data, Group, ID, Person, SplitExpense, SplitMethod, Settlement } from "@shared/types";
import { useData, commit, commitWithUndo, ME } from "@/lib/store";
import { computeShares, validateSplit, netBalances, friendBalances, simplifyDebts, personName } from "@shared/finance";
import { todayISO, uid, parseAmount, round2, formatDate, relativeDay } from "@shared/format";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Input, Select, AmountInput, Money, EmptyState, Segmented, Avatar, SectionTitle, Badge, useMoney, confirmDialog } from "@/components/ui";
import { cn } from "@/lib/utils";

/* ───────────────────────── Shared helpers ───────────────────────── */

type ExpenseInit = { groupId?: ID | null; participants?: ID[]; expense?: SplitExpense };
type SettleInit = { groupId: ID | null; from: ID; to: ID; amount?: number };

function BalanceText({ value, you = false }: { value: number; you?: boolean }) {
  // value: positive = they owe me (or, when `you`, I am owed overall)
  if (Math.abs(value) < 0.005) return <span className="text-[12px] text-[var(--c-muted)]">settled up</span>;
  return value > 0 ? (
    <span className="text-[12px] text-emerald-500">{you ? "you are owed " : "owes you "}<Money value={value} className="font-semibold" /></span>
  ) : (
    <span className="text-[12px] text-rose-500">you owe <Money value={-value} className="font-semibold" /></span>
  );
}

function myInvolvement(e: SplitExpense) {
  const shares = computeShares(e);
  const mine = shares[ME] ?? 0;
  if (e.paidBy === ME) return { kind: "lent" as const, amount: round2(e.amount - mine) };
  if (mine > 0) return { kind: "borrowed" as const, amount: mine };
  return { kind: "none" as const, amount: 0 };
}

function ExpenseItem({ e, d, onClick }: { e: SplitExpense; d: Data; onClick: () => void }) {
  const inv = myInvolvement(e);
  const group = e.groupId ? d.groups.find((g) => g.id === e.groupId) : null;
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-xl hover:bg-[var(--c-surface-2)]/60 text-left transition">
      <div className="w-11 text-center flex-shrink-0">
        <p className="text-[10px] uppercase font-semibold text-[var(--c-muted)]">{formatDate(e.date, { month: "short" })}</p>
        <p className="text-lg font-bold leading-tight text-[var(--c-text)]">{formatDate(e.date, { day: "numeric" })}</p>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate text-[var(--c-text)]">{e.description}</p>
        <p className="text-[12px] text-[var(--c-muted)] truncate">
          {personName(d, e.paidBy)} paid <Money value={e.amount} />
          {group ? ` · ${group.emoji} ${group.name}` : ""}
        </p>
      </div>
      <div className="text-right flex-shrink-0">
        {inv.kind === "none" ? (
          <p className="text-[12px] text-[var(--c-dim)]">not involved</p>
        ) : (
          <>
            <p className={cn("text-[11px]", inv.kind === "lent" ? "text-emerald-500" : "text-rose-500")}>{inv.kind === "lent" ? "you lent" : "you borrowed"}</p>
            <Money value={inv.amount} className={cn("text-sm font-semibold", inv.kind === "lent" ? "text-emerald-500" : "text-rose-500")} />
          </>
        )}
      </div>
    </button>
  );
}

function SettlementItem({ s, d, onDelete }: { s: Settlement; d: Data; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="w-11 flex justify-center flex-shrink-0">
        <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center"><HandCoins className="h-[18px] w-[18px]" /></div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[var(--c-text)]"><b>{personName(d, s.from)}</b> paid <b>{personName(d, s.to)}</b> <Money value={s.amount} className="font-semibold" /></p>
        <p className="text-[12px] text-[var(--c-muted)]">{relativeDay(s.date)}{s.note ? ` · ${s.note}` : ""}</p>
      </div>
      <IconButton icon={Trash2} label="Delete payment" onClick={onDelete} className="hover:!text-rose-500" />
    </div>
  );
}

function deleteSettlement(s: Settlement) {
  commitWithUndo("Payment deleted", (dd) => {
    dd.settlements = dd.settlements.filter((x) => x.id !== s.id);
  });
}

/* ───────────────────────── Overview ───────────────────────── */

function Overview({ openExpense, openSettle, openFriend, openGroup }: { openExpense: (i: ExpenseInit) => void; openSettle: (i: SettleInit) => void; openFriend: (p: Person | null) => void; openGroup: (g: Group | null) => void }) {
  const d = useData();
  const [tab, setTab] = useState<"friends" | "groups" | "activity">("friends");
  const fb = useMemo(() => friendBalances(d), [d]);
  const owed = Object.values(fb).filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const owe = -Object.values(fb).filter((v) => v < 0).reduce((s, v) => s + v, 0);
  const activity = useMemo(
    () =>
      [
        ...d.splitExpenses.map((e) => ({ kind: "e" as const, date: e.date, created: e.createdAt, e })),
        ...d.settlements.map((s) => ({ kind: "s" as const, date: s.date, created: s.createdAt, s })),
      ].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created)),
    [d],
  );

  return (
    <Page>
      <PageHeader
        title="Split expenses"
        subtitle="Share costs with friends and groups, then settle up"
        actions={
          <>
            <Button variant="secondary" icon={UserPlus} onClick={() => openFriend(null)}>Friend</Button>
            <Button variant="secondary" icon={Users} onClick={() => openGroup(null)}>Group</Button>
            <Button icon={Plus} onClick={() => (d.people.length ? openExpense({}) : openFriend(null))}>Add expense</Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">Total balance</p><Money value={owed - owe} colored sign className="text-lg sm:text-xl font-bold" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">You are owed</p><Money value={owed} className="text-lg sm:text-xl font-bold text-emerald-500" /></Card>
        <Card className="!p-4"><p className="text-[12px] text-[var(--c-muted)]">You owe</p><Money value={owe} className="text-lg sm:text-xl font-bold text-rose-500" /></Card>
      </div>

      <Card>
        <Segmented className="mb-3" value={tab} onChange={setTab} options={[{ value: "friends", label: `Friends (${d.people.length})` }, { value: "groups", label: `Groups (${d.groups.length})` }, { value: "activity", label: "Activity" }]} />

        {tab === "friends" &&
          (d.people.length === 0 ? (
            <EmptyState icon={UserPlus} title="No friends yet" message="Add the people you share costs with. They don't need the app — you keep track for everyone." action={<Button icon={UserPlus} onClick={() => openFriend(null)}>Add a friend</Button>} />
          ) : (
            <div className="divide-y divide-[var(--c-divider)]">
              {[...d.people].sort((a, b) => Math.abs(fb[b.id] ?? 0) - Math.abs(fb[a.id] ?? 0)).map((p) => (
                <Link key={p.id} href={`/friend/${p.id}`} className="flex items-center gap-3 py-3 hover:opacity-90">
                  <Avatar id={p.id} name={p.name} size={40} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate text-[var(--c-text)]">{p.name}</p>
                    <BalanceText value={fb[p.id] ?? 0} />
                  </div>
                  {Math.abs(fb[p.id] ?? 0) > 0.004 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(ev) => {
                        ev.preventDefault();
                        const v = fb[p.id];
                        openSettle({ groupId: null, from: v < 0 ? ME : p.id, to: v < 0 ? p.id : ME, amount: Math.abs(v) });
                      }}
                    >
                      Settle up
                    </Button>
                  )}
                </Link>
              ))}
            </div>
          ))}

        {tab === "groups" &&
          (d.groups.length === 0 ? (
            <EmptyState icon={Users} title="No groups yet" message="Make a group for flatmates, a trip or a team to split costs among several people." action={<Button icon={Users} onClick={() => openGroup(null)}>Create a group</Button>} />
          ) : (
            <div className="divide-y divide-[var(--c-divider)]">
              {d.groups.map((g) => {
                const mine = netBalances(d, g.id)[ME] ?? 0;
                return (
                  <Link key={g.id} href={`/group/${g.id}`} className="flex items-center gap-3 py-3 hover:opacity-90">
                    <div className="h-10 w-10 rounded-xl bg-[var(--c-surface-2)] flex items-center justify-center text-xl">{g.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate text-[var(--c-text)]">{g.name}</p>
                      <p className="text-[12px] text-[var(--c-muted)]">{g.memberIds.length} members</p>
                    </div>
                    <BalanceText value={mine} you />
                  </Link>
                );
              })}
            </div>
          ))}

        {tab === "activity" &&
          (activity.length === 0 ? (
            <EmptyState icon={Receipt} title="No activity yet" />
          ) : (
            <div className="divide-y divide-[var(--c-divider)]">
              {activity.slice(0, 100).map((a) => (a.kind === "e" ? <ExpenseItem key={a.e.id} e={a.e} d={d} onClick={() => openExpense({ expense: a.e })} /> : <SettlementItem key={a.s.id} s={a.s} d={d} onDelete={() => deleteSettlement(a.s)} />))}
            </div>
          ))}
      </Card>
    </Page>
  );
}

/* ───────────────────────── Group detail ───────────────────────── */

function GroupDetail({ openExpense, openSettle, openGroup }: { openExpense: (i: ExpenseInit) => void; openSettle: (i: SettleInit) => void; openGroup: (g: Group | null) => void }) {
  const d = useData();
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const g = d.groups.find((x) => x.id === id);
  const net = useMemo(() => netBalances(d, id), [d, id]);
  const plan = useMemo(() => simplifyDebts(net), [net]);
  if (!g) return <Page><EmptyState icon={Users} title="Group not found" action={<Link href="/"><Button variant="secondary">Back to split</Button></Link>} /></Page>;

  const expenses = d.splitExpenses.filter((e) => e.groupId === g.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const settlements = d.settlements.filter((s) => s.groupId === g.id).sort((a, b) => b.date.localeCompare(a.date));
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const myShareTotal = expenses.reduce((s, e) => s + (computeShares(e)[ME] ?? 0), 0);

  const removeGroup = async () => {
    const unsettled = Object.values(net).some((v) => Math.abs(v) > 0.004);
    const ok = await confirmDialog({
      title: `Delete ${g.name}?`,
      message: `${unsettled ? "This group still has unsettled balances. " : ""}All ${expenses.length} expenses and ${settlements.length} payments in it will be deleted.`,
      confirmText: "Delete group",
      danger: true,
    });
    if (!ok) return;
    commitWithUndo(`${g.name} deleted`, (dd) => {
      dd.groups = dd.groups.filter((x) => x.id !== g.id);
      dd.splitExpenses = dd.splitExpenses.filter((e) => e.groupId !== g.id);
      dd.settlements = dd.settlements.filter((s) => s.groupId !== g.id);
    });
    navigate("/");
  };

  return (
    <Page>
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-[var(--c-muted)] hover:text-[var(--c-text)] mb-3"><ArrowLeft className="h-4 w-4" /> Split</Link>
      <div className="flex flex-wrap items-center gap-4 mb-5">
        <div className="h-14 w-14 rounded-2xl bg-[var(--c-surface-2)] flex items-center justify-center text-3xl">{g.emoji}</div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--c-text)] truncate">{g.name}</h1>
          <div className="flex -space-x-2 mt-1">
            {g.memberIds.map((m) => (
              <div key={m} className="ring-2 ring-[var(--body-bg)] rounded-full" title={personName(d, m)}><Avatar id={m} name={personName(d, m)} size={26} /></div>
            ))}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <IconButton icon={Pencil} label="Edit group" onClick={() => openGroup(g)} />
          <IconButton icon={Trash2} label="Delete group" onClick={removeGroup} className="hover:!text-rose-500" />
          <Button
            variant="secondary"
            icon={HandCoins}
            onClick={() => {
              // Prefer a suggested payment that involves you; otherwise the first one; otherwise a blank you-pay-someone form.
              const p = plan.find((x) => x.from === ME || x.to === ME) ?? plan[0];
              openSettle(p ? { groupId: g.id, ...p } : { groupId: g.id, from: ME, to: g.memberIds.find((m) => m !== ME) ?? ME });
            }}
          >
            Settle up
          </Button>
          <Button icon={Plus} onClick={() => openExpense({ groupId: g.id })}>Add expense</Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="space-y-4">
          <Card>
            <SectionTitle>Balances</SectionTitle>
            <div className="space-y-2.5">
              {g.memberIds.map((m) => {
                const v = net[m] ?? 0;
                return (
                  <div key={m} className="flex items-center gap-3">
                    <Avatar id={m} name={personName(d, m)} size={32} />
                    <span className="flex-1 text-sm text-[var(--c-text)] truncate">{personName(d, m)}</span>
                    {Math.abs(v) < 0.005 ? <span className="text-[12px] text-[var(--c-muted)]">settled</span> : v > 0 ? <span className="text-[12px] text-emerald-500">gets back <Money value={v} className="font-semibold" /></span> : <span className="text-[12px] text-rose-500">owes <Money value={-v} className="font-semibold" /></span>}
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <SectionTitle><span className="inline-flex items-center gap-1.5"><Shuffle className="h-4 w-4 text-[var(--c-accent)]" /> Simplified payments</span></SectionTitle>
            {plan.length === 0 ? (
              <p className="text-sm text-[var(--c-muted)] flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Everyone is settled up.</p>
            ) : (
              <div className="space-y-2">
                {plan.map((p, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2">
                    <p className="flex-1 text-[13px] text-[var(--c-text)]"><b>{personName(d, p.from)}</b> pays <b>{personName(d, p.to)}</b> <Money value={p.amount} className="font-semibold" /></p>
                    <Button size="sm" variant="secondary" onClick={() => openSettle({ groupId: g.id, ...p })}>Record</Button>
                  </div>
                ))}
                <p className="text-[11px] text-[var(--c-dim)]">The fewest payments that settle everyone in the group.</p>
              </div>
            )}
          </Card>
          <Card className="!p-4 grid grid-cols-2 gap-3">
            <div><p className="text-[12px] text-[var(--c-muted)]">Group spending</p><Money value={total} className="font-bold text-[var(--c-text)]" /></div>
            <div><p className="text-[12px] text-[var(--c-muted)]">Your share</p><Money value={myShareTotal} className="font-bold text-[var(--c-text)]" /></div>
          </Card>
        </div>

        <Card className="lg:col-span-2">
          <SectionTitle>Expenses</SectionTitle>
          {expenses.length === 0 && settlements.length === 0 ? (
            <EmptyState icon={Receipt} title="No expenses yet" message="Add the first shared expense for this group." action={<Button icon={Plus} onClick={() => openExpense({ groupId: g.id })}>Add expense</Button>} />
          ) : (
            <div className="divide-y divide-[var(--c-divider)]">
              {[...expenses.map((e) => ({ k: "e" as const, date: e.date, e })), ...settlements.map((s) => ({ k: "s" as const, date: s.date, s }))]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((x) => (x.k === "e" ? <ExpenseItem key={x.e.id} e={x.e} d={d} onClick={() => openExpense({ expense: x.e })} /> : <SettlementItem key={x.s.id} s={x.s} d={d} onDelete={() => deleteSettlement(x.s)} />))}
            </div>
          )}
        </Card>
      </div>
    </Page>
  );
}

/* ───────────────────────── Friend detail ───────────────────────── */

function FriendDetail({ openExpense, openSettle, openFriend }: { openExpense: (i: ExpenseInit) => void; openSettle: (i: SettleInit) => void; openFriend: (p: Person | null) => void }) {
  const d = useData();
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const p = d.people.find((x) => x.id === id);
  const fb = useMemo(() => friendBalances(d), [d]);
  if (!p) return <Page><EmptyState icon={Users} title="Friend not found" action={<Link href="/"><Button variant="secondary">Back to split</Button></Link>} /></Page>;
  const bal = fb[p.id] ?? 0;
  const expenses = d.splitExpenses.filter((e) => e.paidBy === p.id || p.id in e.shares).sort((a, b) => b.date.localeCompare(a.date));
  const settlements = d.settlements.filter((s) => s.from === p.id || s.to === p.id);
  const groups = d.groups.filter((g) => g.memberIds.includes(p.id));
  const perGroup = [null, ...groups.map((g) => g.id)].map((gid) => ({ gid, v: friendBalances(d, gid)[p.id] ?? 0 })).filter((x) => Math.abs(x.v) > 0.004);

  const remove = async () => {
    if (expenses.length || settlements.length) {
      toast.error(`${p.name} has shared expenses`, { description: "Delete those expenses first, or keep them as a friend." });
      return;
    }
    const ok = await confirmDialog({ title: `Remove ${p.name}?`, message: groups.length ? `They'll also be removed from ${groups.length} group${groups.length > 1 ? "s" : ""}.` : undefined, confirmText: "Remove", danger: true });
    if (!ok) return;
    commitWithUndo(`${p.name} removed`, (dd) => {
      dd.people = dd.people.filter((x) => x.id !== p.id);
      for (const g of dd.groups) g.memberIds = g.memberIds.filter((m) => m !== p.id);
    });
    navigate("/");
  };

  return (
    <Page>
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-[var(--c-muted)] hover:text-[var(--c-text)] mb-3"><ArrowLeft className="h-4 w-4" /> Split</Link>
      <div className="flex flex-wrap items-center gap-4 mb-5">
        <Avatar id={p.id} name={p.name} size={56} />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--c-text)] truncate">{p.name}</h1>
          <div className="text-base"><BalanceText value={bal} /></div>
          {p.contact && <p className="text-[12px] text-[var(--c-muted)]">{p.contact}</p>}
        </div>
        <div className="flex gap-2 flex-wrap">
          <IconButton icon={Pencil} label="Edit friend" onClick={() => openFriend(p)} />
          <IconButton icon={Trash2} label="Remove friend" onClick={remove} className="hover:!text-rose-500" />
          <Button variant="secondary" icon={HandCoins} disabled={Math.abs(bal) < 0.005} onClick={() => openSettle({ groupId: null, from: bal < 0 ? ME : p.id, to: bal < 0 ? p.id : ME, amount: Math.abs(bal) })}>Settle up</Button>
          <Button icon={Plus} onClick={() => openExpense({ groupId: null, participants: [ME, p.id] })}>Add expense</Button>
        </div>
      </div>

      {perGroup.length > 1 && (
        <Card className="mb-4">
          <SectionTitle><span className="inline-flex items-center gap-1.5"><Scale className="h-4 w-4 text-[var(--c-accent)]" /> Balance breakdown</span></SectionTitle>
          <div className="space-y-2">
            {perGroup.map(({ gid, v }) => {
              const g = d.groups.find((x) => x.id === gid);
              return (
                <div key={gid ?? "none"} className="flex items-center justify-between text-sm">
                  <span className="text-[var(--c-text)]">{g ? `${g.emoji} ${g.name}` : "Non-group expenses"}</span>
                  <BalanceText value={v} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle>Shared history</SectionTitle>
        {expenses.length === 0 && settlements.length === 0 ? (
          <EmptyState icon={Receipt} title={`Nothing shared with ${p.name} yet`} action={<Button icon={Plus} onClick={() => openExpense({ groupId: null, participants: [ME, p.id] })}>Add expense</Button>} />
        ) : (
          <div className="divide-y divide-[var(--c-divider)]">
            {[...expenses.map((e) => ({ k: "e" as const, date: e.date, e })), ...settlements.map((s) => ({ k: "s" as const, date: s.date, s }))]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((x) => (x.k === "e" ? <ExpenseItem key={x.e.id} e={x.e} d={d} onClick={() => openExpense({ expense: x.e })} /> : <SettlementItem key={x.s.id} s={x.s} d={d} onDelete={() => deleteSettlement(x.s)} />))}
          </div>
        )}
      </Card>
    </Page>
  );
}

/* ───────────────────────── Forms ───────────────────────── */

function ExpenseForm({ init, onClose }: { init: ExpenseInit; onClose: () => void }) {
  const d = useData();
  const fmt = useMoney();
  const e0 = init.expense;
  const [description, setDescription] = useState(e0?.description ?? "");
  const [amount, setAmount] = useState(e0 ? String(e0.amount) : "");
  const [date, setDate] = useState(e0?.date ?? todayISO());
  const [groupId, setGroupId] = useState<ID | "">(e0 ? e0.groupId ?? "" : init.groupId ?? "");
  const group = d.groups.find((g) => g.id === groupId);
  const pool: ID[] = group ? group.memberIds : [ME, ...d.people.map((p) => p.id)];
  const [participants, setParticipants] = useState<ID[]>(() => (e0 ? Object.keys(e0.shares) : init.participants ?? (group ? group.memberIds : [ME])));
  const [paidBy, setPaidBy] = useState<ID>(e0?.paidBy ?? ME);
  const [method, setMethod] = useState<SplitMethod>(e0?.method ?? "equal");
  const [values, setValues] = useState<Record<ID, string>>(() => (e0 && e0.method !== "equal" ? Object.fromEntries(Object.entries(e0.shares).map(([k, v]) => [k, String(v)])) : {}));
  const [error, setError] = useState<string | null>(null);

  const amt = round2(parseAmount(amount) || 0);
  const active = participants.filter((p) => pool.includes(p));
  const shares: Record<ID, number> = Object.fromEntries(active.map((p) => [p, method === "equal" ? 1 : parseAmount(values[p] ?? "") || 0]));
  const draft = { amount: amt, method, shares };
  const preview = computeShares(draft);
  const problem = validateSplit(draft);
  const sumValues = round2(Object.values(shares).reduce((s, v) => s + v, 0));

  const changeGroup = (gid: string) => {
    setGroupId(gid);
    const g = d.groups.find((x) => x.id === gid);
    setParticipants(g ? g.memberIds : [ME]);
    if (g && !g.memberIds.includes(paidBy)) setPaidBy(ME);
  };
  const toggle = (id: ID) => setParticipants((ps) => (ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id]));

  const save = () => {
    if (!description.trim()) return setError("Add a description");
    if (problem) return setError(problem);
    if (!groupId && !active.includes(ME) && paidBy !== ME) return setError("You need to be involved — either paying or sharing");
    if (!active.some((p) => p !== paidBy)) return setError("Add someone besides the payer to split with");
    const exp: SplitExpense = {
      id: e0?.id ?? uid(),
      groupId: groupId || null,
      description: description.trim(),
      amount: amt,
      paidBy,
      method,
      shares,
      date,
      createdAt: e0?.createdAt ?? new Date().toISOString(),
    };
    commit((dd) => {
      const i = dd.splitExpenses.findIndex((x) => x.id === exp.id);
      if (i >= 0) dd.splitExpenses[i] = exp;
      else dd.splitExpenses.push(exp);
    });
    toast.success(e0 ? "Expense updated" : "Expense added");
    onClose();
  };

  const remove = () => {
    if (!e0) return;
    commitWithUndo("Expense deleted", (dd) => {
      dd.splitExpenses = dd.splitExpenses.filter((x) => x.id !== e0.id);
    });
    onClose();
  };

  const evenly = () => {
    if (!active.length) return;
    if (method === "percent") setValues(Object.fromEntries(active.map((p, i) => [p, String(i === 0 ? round2(100 - round2(100 / active.length) * (active.length - 1)) : round2(100 / active.length))])));
    if (method === "exact") {
      const eq = computeShares({ amount: amt, method: "equal", shares: Object.fromEntries(active.map((p) => [p, 1])) });
      setValues(Object.fromEntries(active.map((p) => [p, String(eq[p] ?? 0)])));
    }
    if (method === "shares") setValues(Object.fromEntries(active.map((p) => [p, "1"])));
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={e0 ? "Edit expense" : "Add a shared expense"}
      footer={
        <>
          {e0 && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); save(); }}>
        <div className="grid sm:grid-cols-[1fr_160px] gap-3">
          <Field label="Description"><Input value={description} onChange={(e) => { setDescription(e.target.value); setError(null); }} placeholder="e.g. Dinner, Taxi, Electricity" maxLength={60} data-autofocus /></Field>
          <Field label="Amount"><AmountInput value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }} className="font-semibold" /></Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Group">
            <Select value={groupId} onChange={(e) => changeGroup(e.target.value)}>
              <option value="">No group</option>
              {d.groups.map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}
            </Select>
          </Field>
          <Field label="Paid by">
            <Select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {pool.map((p) => <option key={p} value={p}>{personName(d, p)}</option>)}
            </Select>
          </Field>
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-[12px] font-semibold text-[var(--c-muted)]">Split</span>
            <Segmented size="sm" value={method} onChange={(m) => { setMethod(m); setError(null); }} options={[{ value: "equal", label: "Equally" }, { value: "exact", label: "Amounts" }, { value: "percent", label: "%" }, { value: "shares", label: "Shares" }]} />
          </div>
          <div className="rounded-xl border border-[var(--c-divider)] divide-y divide-[var(--c-divider)]">
            {pool.map((p) => {
              const on = participants.includes(p);
              return (
                <div key={p} className={cn("flex items-center gap-3 px-3 py-2", !on && "opacity-50")}>
                  <input type="checkbox" checked={on} onChange={() => toggle(p)} className="h-4 w-4 accent-[var(--c-accent)]" aria-label={`Include ${personName(d, p)}`} />
                  <Avatar id={p} name={personName(d, p)} size={28} />
                  <span className="flex-1 text-sm text-[var(--c-text)] truncate">{personName(d, p)}</span>
                  {method !== "equal" && on && (
                    <div className="relative w-28">
                      <Input
                        inputMode="decimal"
                        className="h-9 text-right pr-8"
                        value={values[p] ?? ""}
                        placeholder="0"
                        aria-label={`${personName(d, p)} ${method}`}
                        onChange={(e) => { setValues((v) => ({ ...v, [p]: e.target.value })); setError(null); }}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-[var(--c-dim)]">{method === "percent" ? "%" : method === "shares" ? "×" : ""}</span>
                    </div>
                  )}
                  <span className="w-20 text-right text-[13px] tabular-nums text-[var(--c-muted)]">{on ? fmt(preview[p] ?? 0) : "—"}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between mt-2 text-[12px]">
            <span className={problem && amt > 0 ? "text-amber-500" : "text-[var(--c-muted)]"}>
              {method === "exact" ? `${fmt(sumValues)} of ${fmt(amt)} assigned` : method === "percent" ? `${sumValues}% of 100%` : method === "shares" ? `${sumValues} shares total` : `${active.length} people · ${fmt(active.length ? amt / active.length : 0)} each`}
            </span>
            {method !== "equal" && <button type="button" onClick={evenly} className="font-semibold text-[var(--c-accent)]">Fill evenly</button>}
          </div>
        </div>
        {error && <p className="text-sm text-rose-500">{error}</p>}
        {!group && d.people.length === 0 && <p className="text-sm text-[var(--c-muted)]">Add a friend first to split with them.</p>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function SettleForm({ init, onClose }: { init: SettleInit; onClose: () => void }) {
  const d = useData();
  const group = init.groupId ? d.groups.find((g) => g.id === init.groupId) : null;
  const pool: ID[] = group ? group.memberIds : [ME, ...d.people.map((p) => p.id)];
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [amount, setAmount] = useState(init.amount ? String(round2(init.amount)) : "");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const amt = round2(parseAmount(amount));
    if (from === to) return setError("Pick two different people");
    if (!(amt > 0)) return setError("Enter an amount above zero");
    commit((dd) => {
      dd.settlements.push({ id: uid(), groupId: init.groupId, from, to, amount: amt, date, note: note.trim() || undefined, createdAt: new Date().toISOString() });
    });
    toast.success("Payment recorded");
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Record a payment" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={HandCoins} onClick={save}>Record payment</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="flex items-center justify-center gap-3 py-2">
          <Avatar id={from} name={personName(d, from)} size={44} />
          <span className="text-[var(--c-muted)] text-sm">pays</span>
          <Avatar id={to} name={personName(d, to)} size={44} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Who paid"><Select value={from} onChange={(e) => setFrom(e.target.value)}>{pool.map((p) => <option key={p} value={p}>{personName(d, p)}</option>)}</Select></Field>
          <Field label="Paid to"><Select value={to} onChange={(e) => setTo(e.target.value)}>{pool.map((p) => <option key={p} value={p}>{personName(d, p)}</option>)}</Select></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" error={error}><AmountInput value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }} data-autofocus /></Field>
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Bank transfer" maxLength={60} /></Field>
        {group && <Badge tone="accent">{group.emoji} {group.name}</Badge>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function FriendForm({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const d = useData();
  const [name, setName] = useState(person?.name ?? "");
  const [contact, setContact] = useState(person?.contact ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const n = name.trim();
    if (!n) return setError("Enter a name");
    if (d.people.some((p) => p.id !== person?.id && p.name.toLowerCase() === n.toLowerCase())) return setError("You already have a friend with that name");
    commit((dd) => {
      if (person) {
        const p = dd.people.find((x) => x.id === person.id);
        if (p) Object.assign(p, { name: n, contact: contact.trim() || undefined });
      } else dd.people.push({ id: uid(), name: n, contact: contact.trim() || undefined, createdAt: new Date().toISOString() });
    });
    toast.success(person ? "Friend updated" : `${n} added`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={person ? "Edit friend" : "Add a friend"} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Name" error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Alex" maxLength={40} data-autofocus /></Field>
        <Field label="Phone or email (optional)" hint="Just for your reference — nothing is sent."><Input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

const EMOJIS = ["🏠", "🏖️", "✈️", "🍕", "🎉", "🚗", "💼", "🎓", "⚽", "🛒", "❤️", "👪"];

function GroupForm({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const d = useData();
  const [, navigate] = useLocation();
  const [name, setName] = useState(group?.name ?? "");
  const [emoji, setEmoji] = useState(group?.emoji ?? EMOJIS[0]);
  const [members, setMembers] = useState<ID[]>(group?.memberIds.filter((m) => m !== ME) ?? []);
  const [newFriend, setNewFriend] = useState("");
  const [extra, setExtra] = useState<Person[]>([]);
  const [error, setError] = useState<string | null>(null);
  const people = [...d.people, ...extra];
  const locked = new Set(group ? d.splitExpenses.filter((e) => e.groupId === group.id).flatMap((e) => [e.paidBy, ...Object.keys(e.shares)]).concat(d.settlements.filter((s) => s.groupId === group.id).flatMap((s) => [s.from, s.to])) : []);

  const addFriend = () => {
    const n = newFriend.trim();
    if (!n) return;
    const existing = people.find((p) => p.name.toLowerCase() === n.toLowerCase());
    if (existing) setMembers((m) => (m.includes(existing.id) ? m : [...m, existing.id]));
    else {
      const p: Person = { id: uid(), name: n, createdAt: new Date().toISOString() };
      setExtra((x) => [...x, p]);
      setMembers((m) => [...m, p.id]);
    }
    setNewFriend("");
  };

  const save = () => {
    if (!name.trim()) return setError("Name the group");
    if (!members.length) return setError("Add at least one friend");
    const id = group?.id ?? uid();
    commit((dd) => {
      for (const p of extra) if (members.includes(p.id)) dd.people.push(p);
      const memberIds = [ME, ...members];
      if (group) {
        const g = dd.groups.find((x) => x.id === group.id);
        if (g) Object.assign(g, { name: name.trim(), emoji, memberIds });
      } else dd.groups.push({ id, name: name.trim(), emoji, memberIds, createdAt: new Date().toISOString() });
    });
    onClose();
    if (!group) navigate(`/group/${id}`);
  };

  return (
    <Modal open onClose={onClose} title={group ? "Edit group" : "New group"} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Group name" error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Flatmates, Paris trip" maxLength={40} data-autofocus /></Field>
        <div>
          <span className="block text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">Icon</span>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => setEmoji(e)} className={cn("h-10 w-10 rounded-xl text-xl transition", emoji === e ? "bg-purple-500/20 ring-2 ring-[var(--c-accent)]" : "bg-[var(--c-surface-2)]")}>{e}</button>
            ))}
          </div>
        </div>
        <div>
          <span className="block text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">Members (you're always included)</span>
          <div className="rounded-xl border border-[var(--c-divider)] divide-y divide-[var(--c-divider)] max-h-56 overflow-y-auto">
            {people.length === 0 && <p className="px-3 py-3 text-sm text-[var(--c-muted)]">No friends yet — add one below.</p>}
            {people.map((p) => {
              const on = members.includes(p.id);
              const isLocked = on && locked.has(p.id);
              return (
                <label key={p.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer">
                  <input type="checkbox" checked={on} disabled={isLocked} onChange={() => setMembers((m) => (on ? m.filter((x) => x !== p.id) : [...m, p.id]))} className="h-4 w-4 accent-[var(--c-accent)]" />
                  <Avatar id={p.id} name={p.name} size={28} />
                  <span className="flex-1 text-sm text-[var(--c-text)]">{p.name}</span>
                  {isLocked && <span className="text-[11px] text-[var(--c-dim)]">has expenses</span>}
                </label>
              );
            })}
          </div>
          <div className="flex gap-2 mt-2">
            <Input
              value={newFriend}
              onChange={(e) => setNewFriend(e.target.value)}
              placeholder="Add a new friend by name"
              className="h-10"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addFriend();
                }
              }}
            />
            <Button variant="secondary" icon={UserPlus} onClick={addFriend} disabled={!newFriend.trim()}>Add</Button>
          </div>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

/* ───────────────────────── Router ───────────────────────── */

export default function Split() {
  const [expense, setExpense] = useState<ExpenseInit | null>(null);
  const [settle, setSettle] = useState<SettleInit | null>(null);
  const [friend, setFriend] = useState<Person | null | undefined>(undefined);
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const handlers = { openExpense: setExpense, openSettle: setSettle, openFriend: (p: Person | null) => setFriend(p), openGroup: (g: Group | null) => setGroup(g) };
  return (
    <>
      <Switch>
        <Route path="/group/:id"><GroupDetail {...handlers} /></Route>
        <Route path="/friend/:id"><FriendDetail {...handlers} /></Route>
        <Route><Overview {...handlers} /></Route>
      </Switch>
      {expense && <ExpenseForm init={expense} onClose={() => setExpense(null)} />}
      {settle && <SettleForm init={settle} onClose={() => setSettle(null)} />}
      {friend !== undefined && <FriendForm person={friend} onClose={() => setFriend(undefined)} />}
      {group !== undefined && <GroupForm group={group} onClose={() => setGroup(undefined)} />}
    </>
  );
}
