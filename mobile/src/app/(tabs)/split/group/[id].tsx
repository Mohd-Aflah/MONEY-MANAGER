import { Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { computeShares, netBalances, personName, simplifyDebts } from "@shared/finance";
import { relativeDay } from "@shared/format";
import { ME, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { confirmAction } from "@/lib/confirm";
import { Avatar, Button, Card, EmptyState, HeaderButton, List, ListItem, Screen, SectionTitle, Txt } from "@/components/ui";

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const g = d.groups.find((x) => x.id === id);
  if (!g) return <Screen><EmptyState icon="help-circle-outline" title="Group not found" message="It may have been deleted." /></Screen>;

  const net = netBalances(d, g.id);
  const plan = simplifyDebts(net);
  const expenses = d.splitExpenses.filter((e) => e.groupId === g.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const settlements = d.settlements.filter((s) => s.groupId === g.id);
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const name = (pid: string) => personName(d, pid);

  const settleUp = () => {
    const p = plan.find((x) => x.from === ME || x.to === ME) ?? plan[0];
    router.push({ pathname: "/settle", params: p ? { groupId: g.id, from: p.from, to: p.to, amount: String(p.amount) } : { groupId: g.id, from: ME, to: g.memberIds.find((m) => m !== ME) ?? ME } });
  };

  const remove = async () => {
    const unsettled = Object.values(net).some((v) => Math.abs(v) > 0.004);
    const ok = await confirmAction({
      title: `Delete ${g.name}?`,
      message: `${unsettled ? "This group still has unsettled balances. " : ""}All ${expenses.length} expenses and ${settlements.length} payments in it will be deleted.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    router.back();
    commitWithUndo(`${g.name} deleted`, (dd) => {
      dd.groups = dd.groups.filter((x) => x.id !== g.id);
      dd.splitExpenses = dd.splitExpenses.filter((e) => e.groupId !== g.id);
      dd.settlements = dd.settlements.filter((s) => s.groupId !== g.id);
    });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `${g.emoji} ${g.name}`,
          headerLargeTitleEnabled: false,
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <HeaderButton icon="trash-outline" label="Delete group" onPress={remove} />
              <HeaderButton icon="create-outline" label="Edit group" onPress={() => router.push({ pathname: "/group-form", params: { id: g.id } })} />
            </View>
          ),
        }}
      />
      <Screen>
        <Card style={{ gap: 4 }}>
          <Txt variant="caption" muted>Total spent · {g.memberIds.length} members</Txt>
          <Txt variant="title">{fmt(total)}</Txt>
        </Card>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Add expense" icon="add" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/expense", params: { groupId: g.id } })} />
          <Button title="Settle up" icon="swap-horizontal" variant="secondary" style={{ flex: 1 }} onPress={settleUp} />
        </View>

        <SectionTitle>Balances</SectionTitle>
        <List>
          {g.memberIds.map((m) => {
            const v = net[m] ?? 0;
            return (
              <ListItem
                key={m}
                title={m === ME ? (d.settings.userName && d.settings.userName !== "You" ? `${d.settings.userName} (you)` : "You") : name(m)}
                left={<Avatar id={m} name={personName(d, m, d.settings.userName)} size={36} />}
                right={<Text style={{ color: v > 0.004 ? t.success : v < -0.004 ? t.danger : t.muted, fontWeight: "600" }}>{v > 0.004 ? `gets back ${fmt(v)}` : v < -0.004 ? `owes ${fmt(-v)}` : "settled"}</Text>}
              />
            );
          })}
        </List>

        {plan.length > 0 && (
          <>
            <SectionTitle>Suggested payments</SectionTitle>
            <List>
              {plan.map((p) => (
                <ListItem
                  key={p.from + p.to}
                  title={`${name(p.from)} → ${name(p.to)}`}
                  subtitle={fmt(p.amount)}
                  right={<Button title="Record" size="sm" variant="secondary" onPress={() => router.push({ pathname: "/settle", params: { groupId: g.id, from: p.from, to: p.to, amount: String(p.amount) } })} />}
                />
              ))}
            </List>
          </>
        )}

        <SectionTitle>Expenses</SectionTitle>
        {expenses.length ? (
          <List>
            {expenses.map((e) => {
              const mine = computeShares(e)[ME] ?? 0;
              const lent = (e.paidBy === ME ? e.amount : 0) - mine;
              return (
                <ListItem
                  key={e.id}
                  title={e.description}
                  subtitle={`${name(e.paidBy)} paid ${fmt(e.amount)} · ${relativeDay(e.date)}`}
                  left={<Avatar id={e.paidBy} name={personName(d, e.paidBy, d.settings.userName)} size={36} />}
                  right={Math.abs(lent) > 0.004 ? <Txt variant="small" color={lent > 0 ? t.success : t.danger} style={{ fontWeight: "600" }}>{lent > 0 ? "+" : "−"}{fmt(Math.abs(lent))}</Txt> : undefined}
                  onPress={() => router.push({ pathname: "/expense", params: { id: e.id } })}
                />
              );
            })}
          </List>
        ) : (
          <EmptyState icon="receipt-outline" title="No expenses yet" message="Add the first shared cost for this group." />
        )}
      </Screen>
    </>
  );
}
