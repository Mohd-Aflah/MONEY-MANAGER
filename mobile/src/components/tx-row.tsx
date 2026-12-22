import { router } from "expo-router";
import type { Data, Transaction } from "@shared/types";
import { relativeDay } from "@shared/format";
import { useTheme } from "@/lib/theme";
import { IconBadge, ListItem, Money } from "./ui";

export function TxRow({ tx, d, showDate = true }: { tx: Transaction; d: Data; showDate?: boolean }) {
  const t = useTheme();
  const cat = tx.categoryId ? d.categories.find((c) => c.id === tx.categoryId) : undefined;
  const acc = d.accounts.find((a) => a.id === tx.accountId);
  const to = tx.toAccountId ? d.accounts.find((a) => a.id === tx.toAccountId) : undefined;
  const title = tx.note || (tx.type === "transfer" ? "Transfer" : cat?.name ?? (tx.type === "income" ? "Income" : "Expense"));
  const sub = [
    tx.type === "transfer" ? `${acc?.name ?? "?"} → ${to?.name ?? "?"}` : tx.note ? cat?.name ?? acc?.name : acc?.name,
    showDate ? relativeDay(tx.date) : undefined,
  ].filter(Boolean).join(" · ");
  const signed = tx.type === "expense" ? -tx.amount : tx.amount;
  return (
    <ListItem
      title={title}
      subtitle={sub}
      onPress={() => router.push({ pathname: "/transaction", params: { id: tx.id } })}
      left={
        tx.type === "transfer" ? (
          <IconBadge icon="swap-horizontal" color={t.info} />
        ) : (
          <IconBadge icon={cat?.icon ?? (tx.type === "income" ? "trending-up" : "receipt")} color={cat?.color ?? t.muted} />
        )
      }
      right={<Money value={signed} sign={tx.type === "income"} colored={tx.type !== "transfer"} style={{ fontWeight: "600" }} />}
    />
  );
}

