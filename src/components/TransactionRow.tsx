import { ArrowLeftRight } from "lucide-react";
import type { Data, Transaction } from "@shared/types";
import { relativeDay } from "@shared/format";
import { IconBadge, Money } from "./ui";
import { openTransactionForm } from "./TransactionForm";

export function TransactionRow({ tx, d, showDate = true }: { tx: Transaction; d: Data; showDate?: boolean }) {
  const cat = tx.categoryId ? d.categories.find((c) => c.id === tx.categoryId) : undefined;
  const acc = d.accounts.find((a) => a.id === tx.accountId);
  const to = tx.toAccountId ? d.accounts.find((a) => a.id === tx.toAccountId) : undefined;
  const title = tx.note || (tx.type === "transfer" ? "Transfer" : cat?.name ?? (tx.type === "income" ? "Income" : "Expense"));
  const sub =
    tx.type === "transfer"
      ? `${acc?.name ?? "?"} → ${to?.name ?? "?"}`
      : [tx.note ? cat?.name ?? "Uncategorized" : null, acc?.name].filter(Boolean).join(" · ");
  const signed = tx.type === "income" ? tx.amount : tx.type === "expense" ? -tx.amount : tx.amount;
  return (
    <button
      type="button"
      onClick={() => openTransactionForm({ id: tx.id })}
      className="w-full flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-[var(--c-surface-2)]/60 transition text-left"
    >
      {tx.type === "transfer" ? (
        <IconBadge icon={ArrowLeftRight} color="#64748b" />
      ) : (
        <IconBadge icon={cat?.icon ?? "circle"} color={cat?.color ?? "#64748b"} />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate text-[var(--c-text)]">{title}</p>
        <p className="text-[12px] truncate text-[var(--c-muted)]">
          {sub}
          {showDate && <>{sub ? " · " : ""}{relativeDay(tx.date)}</>}
        </p>
      </div>
      <Money
        value={signed}
        sign={tx.type === "income"}
        className={tx.type === "income" ? "text-emerald-500 font-semibold text-sm" : tx.type === "transfer" ? "text-[var(--c-muted)] font-semibold text-sm" : "text-[var(--c-text)] font-semibold text-sm"}
      />
    </button>
  );
}
