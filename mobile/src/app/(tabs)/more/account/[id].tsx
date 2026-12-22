import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { ACCOUNT_KIND_LABEL, accountBalances } from "@shared/finance";
import { commit, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { confirmAction } from "@/lib/confirm";
import { TxRow } from "@/components/tx-row";
import { Button, Card, EmptyState, HeaderButton, IconBadge, List, Money, Progress, Screen, SectionTitle, Txt } from "@/components/ui";

export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const a = d.accounts.find((x) => x.id === id);
  if (!a) return <Screen><EmptyState icon="help-circle-outline" title="Account not found" message="It may have been deleted." /></Screen>;

  const b = accountBalances(d)[a.id] ?? 0;
  const card = a.kind === "card";
  const owed = card ? Math.max(0, -b) : 0;
  const txs = d.transactions.filter((x) => x.accountId === a.id || x.toAccountId === a.id).sort((x, y) => y.date.localeCompare(x.date) || y.createdAt.localeCompare(x.createdAt));

  const remove = async () => {
    const n = txs.length;
    const ok = await confirmAction({
      title: `Delete ${a.name}?`,
      message: n ? `This also deletes its ${n} transaction${n === 1 ? "" : "s"} (including transfers). Archive it instead if you want to keep the history.` : "This account has no transactions.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    router.back();
    commitWithUndo(`${a.name} deleted`, (dd) => {
      dd.accounts = dd.accounts.filter((x) => x.id !== a.id);
      dd.transactions = dd.transactions.filter((x) => x.accountId !== a.id && x.toAccountId !== a.id);
      for (const bill of dd.bills) if (bill.accountId === a.id) bill.accountId = undefined;
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: a.name, headerLargeTitleEnabled: false, headerRight: () => <HeaderButton icon="create-outline" label="Edit account" onPress={() => router.push({ pathname: "/account-form", params: { id: a.id } })} /> }} />
      <Screen>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconBadge icon={ACCOUNT_ICON[a.kind]} color={a.color} size={44} />
            <View>
              <Txt variant="heading">{a.name}</Txt>
              <Txt variant="small" muted>{ACCOUNT_KIND_LABEL[a.kind]}{a.last4 ? ` ·· ${a.last4}` : ""}{a.archived ? " · Archived" : ""}</Txt>
            </View>
          </View>
          <View>
            <Txt variant="caption" muted>{card ? (b > 0 ? "Credit balance" : "Amount owed") : "Balance"}</Txt>
            <Money value={card ? (b > 0 ? b : owed) : b} variant="hero" style={{ color: (card && owed > 0) || b < 0 ? t.danger : t.text }} />
          </View>
          {card && a.creditLimit ? (
            <View style={{ gap: 6 }}>
              <Progress value={(owed / a.creditLimit) * 100} color={a.color} />
              <Txt variant="caption" muted>{fmt(Math.max(0, a.creditLimit - owed))} available of {fmt(a.creditLimit)}</Txt>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Add" icon="add" size="sm" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/transaction", params: { accountId: a.id } })} />
            <Button title={card ? "Pay card" : "Transfer"} icon="swap-horizontal" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/transaction", params: { type: "transfer", accountId: a.id } })} />
          </View>
        </Card>

        <SectionTitle>History</SectionTitle>
        {txs.length ? <List>{txs.slice(0, 100).map((x) => <TxRow key={x.id} tx={x} d={d} />)}</List> : <EmptyState icon="receipt-outline" title="No transactions yet" />}

        <Button title={a.archived ? "Unarchive" : "Archive"} variant="secondary" icon="archive-outline" onPress={() => commit((dd) => void (dd.accounts.find((x) => x.id === a.id)!.archived = !a.archived))} />
        <Button title="Delete account" variant="danger" icon="trash-outline" onPress={remove} />
      </Screen>
    </>
  );
}
