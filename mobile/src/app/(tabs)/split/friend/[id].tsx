import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { computeShares, friendBalances, personName } from "@shared/finance";
import { relativeDay } from "@shared/format";
import { ME, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { confirmAction, notify } from "@/lib/confirm";
import { Avatar, Button, Card, EmptyState, HeaderButton, List, ListItem, Screen, SectionTitle, Txt } from "@/components/ui";

export default function FriendDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const p = d.people.find((x) => x.id === id);
  if (!p) return <Screen><EmptyState icon="help-circle-outline" title="Friend not found" message="They may have been removed." /></Screen>;

  const bal = friendBalances(d)[p.id] ?? 0;
  const groups = d.groups.filter((g) => g.memberIds.includes(p.id));
  const perGroup = [null, ...groups.map((g) => g.id)].map((gid) => ({ gid, v: friendBalances(d, gid)[p.id] ?? 0 })).filter((x) => Math.abs(x.v) > 0.004);
  const expenses = d.splitExpenses.filter((e) => e.paidBy === p.id || p.id in e.shares).sort((a, b) => b.date.localeCompare(a.date));
  const settlements = d.settlements.filter((s) => s.from === p.id || s.to === p.id);

  const remove = async () => {
    if (expenses.length || settlements.length) return notify(`${p.name} has shared expenses`, "Delete those expenses first, or keep them as a friend.");
    const ok = await confirmAction({ title: `Remove ${p.name}?`, message: groups.length ? `They'll also be removed from ${groups.length} group${groups.length > 1 ? "s" : ""}.` : undefined, confirmLabel: "Remove", destructive: true });
    if (!ok) return;
    router.back();
    commitWithUndo(`${p.name} removed`, (dd) => {
      dd.people = dd.people.filter((x) => x.id !== p.id);
      for (const g of dd.groups) g.memberIds = g.memberIds.filter((m) => m !== p.id);
    });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: p.name,
          headerLargeTitleEnabled: false,
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <HeaderButton icon="trash-outline" label="Remove friend" onPress={remove} />
              <HeaderButton icon="create-outline" label="Edit friend" onPress={() => router.push({ pathname: "/friend-form", params: { id: p.id } })} />
            </View>
          ),
        }}
      />
      <Screen>
        <Card style={{ alignItems: "center", gap: 8 }}>
          <Avatar id={p.id} name={p.name} size={64} />
          <Txt variant="title">{p.name}</Txt>
          {p.contact ? <Txt variant="small" muted selectable>{p.contact}</Txt> : null}
          <Txt variant="heading" color={bal > 0.004 ? t.success : bal < -0.004 ? t.danger : t.muted}>
            {bal > 0.004 ? `Owes you ${fmt(bal)}` : bal < -0.004 ? `You owe ${fmt(-bal)}` : "All settled up"}
          </Txt>
        </Card>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Add expense" icon="add" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/expense", params: { with: p.id } })} />
          <Button
            title="Settle up"
            icon="swap-horizontal"
            variant="secondary"
            style={{ flex: 1 }}
            disabled={Math.abs(bal) < 0.005}
            onPress={() => router.push({ pathname: "/settle", params: { from: bal < 0 ? ME : p.id, to: bal < 0 ? p.id : ME, amount: String(Math.abs(bal)) } })}
          />
        </View>

        {perGroup.length > 1 && (
          <>
            <SectionTitle>Breakdown</SectionTitle>
            <List>
              {perGroup.map(({ gid, v }) => {
                const g = gid ? d.groups.find((x) => x.id === gid) : undefined;
                return <ListItem key={gid ?? "none"} title={g ? `${g.emoji} ${g.name}` : "Not in a group"} right={<Txt variant="small" color={v > 0 ? t.success : t.danger} style={{ fontWeight: "600" }}>{v > 0 ? "owes you " : "you owe "}{fmt(Math.abs(v))}</Txt>} />;
              })}
            </List>
          </>
        )}

        <SectionTitle>Shared expenses</SectionTitle>
        {expenses.length ? (
          <List>
            {expenses.map((e) => {
              const shares = computeShares(e);
              const effect = e.paidBy === ME ? shares[p.id] ?? 0 : e.paidBy === p.id ? -(shares[ME] ?? 0) : 0;
              return (
                <ListItem
                  key={e.id}
                  title={e.description}
                  subtitle={`${personName(d, e.paidBy)} paid ${fmt(e.amount)} · ${relativeDay(e.date)}`}
                  right={Math.abs(effect) > 0.004 ? <Txt variant="small" color={effect > 0 ? t.success : t.danger} style={{ fontWeight: "600" }}>{effect > 0 ? "+" : "−"}{fmt(Math.abs(effect))}</Txt> : undefined}
                  onPress={() => router.push({ pathname: "/expense", params: { id: e.id } })}
                />
              );
            })}
          </List>
        ) : (
          <EmptyState icon="receipt-outline" title="Nothing shared yet" message={`Add something you split with ${p.name}.`} />
        )}
      </Screen>
    </>
  );
}
