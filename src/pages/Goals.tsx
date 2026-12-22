import { useState } from "react";
import { Plus, Pencil, Target, Trash2, Minus, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import type { Goal } from "@shared/types";
import { useData, commit, commitWithUndo } from "@/lib/store";
import { goalSaved, goalMonthlyNeeded } from "@shared/finance";
import { todayISO, uid, parseAmount, round2, formatDate, daysUntil, PALETTE } from "@shared/format";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Input, AmountInput, ColorPicker, Money, EmptyState, Segmented, useMoney } from "@/components/ui";

function Ring({ pct, color, size = 76 }: { pct: number; color: string; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <svg width={size} height={size} className="flex-shrink-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={8} fill="none" stroke="var(--c-surface-2)" />
      <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={8} fill="none" stroke={color} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} style={{ transition: "stroke-dashoffset .6s" }} />
    </svg>
  );
}

export default function Goals() {
  const d = useData();
  const fmt = useMoney();
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [moving, setMoving] = useState<{ goal: Goal; dir: 1 | -1 } | null>(null);
  const total = d.goals.reduce((s, g) => s + goalSaved(g), 0);
  const target = d.goals.reduce((s, g) => s + g.target, 0);

  return (
    <Page>
      <PageHeader title="Savings goals" subtitle={d.goals.length ? <>Saved <Money value={total} /> of <Money value={target} /></> : "Put money aside for the things that matter"} actions={<Button icon={Plus} onClick={() => setEditing("new")}>New goal</Button>} />

      {d.goals.length === 0 ? (
        <Card><EmptyState icon={Target} title="No goals yet" message="Create a goal like a holiday, emergency fund or a new phone, then add to it whenever you save." action={<Button icon={Plus} onClick={() => setEditing("new")}>Create a goal</Button>} /></Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {d.goals.map((g) => {
            const saved = goalSaved(g);
            const pct = g.target ? (saved / g.target) * 100 : 0;
            const done = saved >= g.target && g.target > 0;
            const need = goalMonthlyNeeded(g);
            const days = g.targetDate ? daysUntil(g.targetDate) : null;
            return (
              <Card key={g.id}>
                <div className="flex items-start gap-4">
                  <div className="relative">
                    <Ring pct={pct} color={g.color} />
                    <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold text-[var(--c-text)]">{Math.min(999, Math.round(pct))}%</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-1">
                      <p className="font-semibold text-[var(--c-text)] truncate flex-1">{g.name}</p>
                      <IconButton icon={Pencil} label={`Edit ${g.name}`} className="-mt-1 -mr-1" onClick={() => setEditing(g)} />
                    </div>
                    <Money value={saved} className="text-xl font-bold text-[var(--c-text)]" />
                    <p className="text-[12px] text-[var(--c-muted)]">of {fmt(g.target)}</p>
                  </div>
                </div>
                <div className="mt-3 text-[12px] text-[var(--c-muted)] min-h-[18px]">
                  {done ? (
                    <span className="text-emerald-500 font-semibold inline-flex items-center gap-1"><PartyPopper className="h-3.5 w-3.5" /> Goal reached!</span>
                  ) : g.targetDate ? (
                    days! < 0 ? <span className="text-rose-500">Target date passed ({formatDate(g.targetDate)}) · {fmt(g.target - saved)} to go</span> : <>Save about <b className="text-[var(--c-text)]">{fmt(need ?? 0)}/month</b> to hit it by {formatDate(g.targetDate)}</>
                  ) : (
                    <>{fmt(Math.max(0, g.target - saved))} to go</>
                  )}
                </div>
                <div className="flex gap-2 mt-4">
                  <Button size="sm" className="flex-1" icon={Plus} onClick={() => setMoving({ goal: g, dir: 1 })}>Add money</Button>
                  <Button size="sm" variant="secondary" icon={Minus} onClick={() => setMoving({ goal: g, dir: -1 })} disabled={saved <= 0}>Withdraw</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && <GoalForm goal={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {moving && <MoveForm goal={moving.goal} dir={moving.dir} onClose={() => setMoving(null)} />}
    </Page>
  );
}

function MoveForm({ goal, dir: initialDir, onClose }: { goal: Goal; dir: 1 | -1; onClose: () => void }) {
  const fmt = useMoney();
  const [dir, setDir] = useState<"in" | "out">(initialDir === 1 ? "in" : "out");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const saved = goalSaved(goal);
  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter an amount above zero");
    if (dir === "out" && amt > saved + 0.001) return setError(`You can withdraw at most ${fmt(saved)}`);
    commit((dd) => {
      const g = dd.goals.find((x) => x.id === goal.id);
      g?.entries.push({ id: uid(), date: todayISO(), amount: dir === "in" ? amt : -amt, note: note.trim() || undefined });
    });
    if (dir === "in" && saved < goal.target && saved + amt >= goal.target) toast.success(`🎉 You reached your ${goal.name} goal!`);
    else toast.success(dir === "in" ? `Added to ${goal.name}` : `Withdrew from ${goal.name}`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={goal.name} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>{dir === "in" ? "Add money" : "Withdraw"}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Segmented className="w-full" value={dir} onChange={setDir} options={[{ value: "in", label: "Add" }, { value: "out", label: "Withdraw" }]} />
        <Field label="Amount" error={error} hint={`Currently saved: ${fmt(saved)}`}><AmountInput value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }} data-autofocus /></Field>
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} /></Field>
        {goal.entries.length > 0 && (
          <div>
            <p className="section-label mb-2">History</p>
            <div className="max-h-48 overflow-y-auto divide-y divide-[var(--c-divider)]">
              {[...goal.entries].reverse().map((e) => (
                <div key={e.id} className="flex justify-between py-2 text-sm">
                  <span className="text-[var(--c-muted)]">{formatDate(e.date)}{e.note ? ` · ${e.note}` : ""}</span>
                  <Money value={e.amount} sign className={e.amount > 0 ? "text-emerald-500 font-medium" : "text-rose-500 font-medium"} />
                </div>
              ))}
            </div>
          </div>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function GoalForm({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? String(goal.target) : "");
  const [initial, setInitial] = useState("");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [color, setColor] = useState(goal?.color ?? PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    if (!name.trim()) return setError("Name your goal");
    const t = round2(parseAmount(target));
    if (!(t > 0)) return setError("Enter a target above zero");
    const init = initial.trim() ? round2(parseAmount(initial)) : 0;
    if (isNaN(init) || init < 0) return setError("Starting amount must be zero or more");
    commit((dd) => {
      if (goal) {
        const g = dd.goals.find((x) => x.id === goal.id);
        if (g) Object.assign(g, { name: name.trim(), target: t, targetDate: targetDate || undefined, color });
      } else
        dd.goals.push({ id: uid(), name: name.trim(), target: t, targetDate: targetDate || undefined, color, entries: init > 0 ? [{ id: uid(), date: todayISO(), amount: init, note: "Starting amount" }] : [], createdAt: new Date().toISOString() });
    });
    onClose();
  };
  const remove = () => {
    if (!goal) return;
    commitWithUndo(`${goal.name} deleted`, (dd) => {
      dd.goals = dd.goals.filter((g) => g.id !== goal.id);
    });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={goal ? "Edit goal" : "New goal"}
      footer={<>{goal && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}<Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Goal" error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Japan trip" maxLength={40} data-autofocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target amount"><AmountInput value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Target date (optional)"><Input type="date" value={targetDate} min={todayISO()} onChange={(e) => setTargetDate(e.target.value)} /></Field>
        </div>
        {!goal && <Field label="Already saved (optional)"><AmountInput value={initial} onChange={(e) => setInitial(e.target.value)} /></Field>}
        <Field label="Color"><ColorPicker value={color} onChange={setColor} colors={PALETTE} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
