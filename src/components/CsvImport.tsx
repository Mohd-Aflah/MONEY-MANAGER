import { useMemo, useState } from "react";
import { toast } from "sonner";
import { applyImport, previewCsv, type DateOrder } from "@shared/csv-import";
import { formatDate } from "@shared/format";
import { commitWithUndo, useData } from "@/lib/store";
import { Button, Field, Modal, Money, Segmented, Select, Toggle } from "./ui";

/** Shows what a CSV file contains before anything is saved. */
export function CsvImport({ text, onClose }: { text: string; onClose: () => void }) {
  const d = useData();
  const accounts = d.accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [dateOrder, setDateOrder] = useState<DateOrder>("dmy");
  const [flip, setFlip] = useState(false);

  const result = useMemo(() => {
    try {
      return { preview: previewCsv(d, text, { accountId, dateOrder, flip }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [d, text, accountId, dateOrder, flip]);

  const p = result.preview;
  const fresh = p?.rows.filter((r) => !r.duplicate) ?? [];
  const dupes = (p?.rows.length ?? 0) - fresh.length;
  const total = (t: string) => fresh.filter((r) => r.type === t).reduce((s, r) => s + r.amount, 0);

  const save = () => {
    if (!p || !fresh.length) return;
    onClose();
    commitWithUndo(`${fresh.length} transaction${fresh.length === 1 ? "" : "s"} imported`, (dd) => void applyImport(dd, p.rows));
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Import transactions"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={!fresh.length || !accountId}>Import {fresh.length || ""}</Button></>}
    >
      {!accountId ? (
        <p className="text-sm text-[var(--c-muted)]">Add an account first, so there's somewhere to put these transactions.</p>
      ) : result.error ? (
        <p className="text-sm text-rose-500">{result.error}</p>
      ) : (
        <div className="space-y-4">
          <Field label="Add to account" hint="Rows that name one of your accounts go there instead.">
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          </Field>
          {p!.ambiguousDates && (
            <div>
              <p className="text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">How are dates written in this file?</p>
              <Segmented className="w-full" value={dateOrder} onChange={setDateOrder} options={[{ value: "dmy", label: "Day / month" }, { value: "mdy", label: "Month / day" }]} />
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-[var(--c-text)]">Swap money in and out<span className="block text-[12px] text-[var(--c-muted)]">For card statements that list purchases as positive.</span></p>
            <Toggle checked={flip} onChange={setFlip} label="Swap money in and out" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2"><p className="text-[11px] text-[var(--c-muted)]">Money in</p><Money value={total("income")} className="font-semibold text-emerald-500" /></div>
            <div className="rounded-xl bg-[var(--c-surface-2)]/60 px-3 py-2"><p className="text-[11px] text-[var(--c-muted)]">Money out</p><Money value={total("expense")} className="font-semibold text-[var(--c-text)]" /></div>
          </div>
          <p className="text-[12px] text-[var(--c-muted)]">
            {fresh.length} new{dupes ? ` · ${dupes} already recorded, left out` : ""}{p!.skipped ? ` · ${p!.skipped} line${p!.skipped === 1 ? "" : "s"} without a date or amount` : ""}
          </p>
          <div className="divide-y divide-[var(--c-divider)]">
            {fresh.slice(0, 6).map((r, i) => (
              <div key={i} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate text-[var(--c-text)]"><span className="text-[var(--c-muted)]">{formatDate(r.date)}</span> {r.note || "No note"}</span>
                <Money value={r.type === "expense" ? -r.amount : r.amount} colored={r.type !== "transfer"} />
              </div>
            ))}
          </div>
          {fresh.length > 6 && <p className="text-[12px] text-[var(--c-muted)]">…and {fresh.length - 6} more</p>}
        </div>
      )}
    </Modal>
  );
}

/** Opens the file picker and hands back the text. */
export function pickCsv(onText: (text: string) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".csv,.txt,text/csv";
  input.onchange = () => {
    input.files?.[0]?.text().then(onText, () => toast.error("Couldn't read that file"));
  };
  input.click();
}
