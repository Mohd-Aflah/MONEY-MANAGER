import { useState } from "react";
import { Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { computeShares, friendBalances, netBalances, personName } from "@shared/finance";
import { relativeDay } from "@shared/format";
import { ME, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Avatar, Button, Card, EmptyState, HeaderButton, List, ListItem, Screen, Segmented, Txt } from "@/components/ui";

type Tab = "friends" | "groups" | "activity";

export default function SplitHome() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const [tab, setTab] = useState<Tab>("friends");
  const bal = friendBalances(d);
  const owed = Object.values(bal).filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const owe = -Object.values(bal).filter((v) => v < 0).reduce((s, v) => s + v, 0);

  const activity = [
    ...d.splitExpenses.map((e) => ({ kind: "expense" as const, date: e.date, at: e.createdAt, e })),
    ...d.settlements.map((s) => ({ kind: "settle" as const, date: s.date, at: s.createdAt, s })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));

  const balanceText = (v: number) =>
    v > 0.004 ? { text: `owes you ${fmt(v)}`, color: t.success } : v < -0.004 ? { text: `you owe ${fmt(-v)}`, color: t.danger } : { text: "settled up", color: t.muted };

  return (
    <>
      <Stack.Screen
        options={{
          title: "Split",
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <HeaderButton icon="person-add-outline" label="Add friend" onPress={() => router.push("/friend-form")} />
              <HeaderButton icon="add" label="Add expense" onPress={() => router.push("/expense")} />
            </View>
          ),
        }}
      />
      <Screen>
        <Card style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" muted>You're owed</Txt>
            <Txt variant="title" color={t.success}>{fmt(owed)}</Txt>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" muted>You owe</Txt>
            <Txt variant="title" color={t.danger}>{fmt(owe)}</Txt>
          </View>
        </Card>
        <Button title="Add an expense" icon="receipt-outline" onPress={() => router.push("/expense")} />

        <Segmented<Tab> value={tab} onChange={setTab} options={[{ value: "friends", label: "Friends" }, { value: "groups", label: "Groups" }, { value: "activity", label: "Activity" }]} />

        {tab === "friends" &&
          (d.people.length ? (
            <List>
              {d.people.map((p) => {
                const b = balanceText(bal[p.id] ?? 0);
                return (
                  <ListItem key={p.id} title={p.name} left={<Avatar id={p.id} name={p.name} />} right={<Text style={{ color: b.color, fontSize: 14, fontWeight: "600" }}>{b.text}</Text>} chevron onPress={() => router.push({ pathname: "/split/friend/[id]", params: { id: p.id } })} />
                );
              })}
            </List>
          ) : (
            <EmptyState icon="people-outline" title="No friends yet" message="Add the people you share costs with — flatmates, travel buddies, colleagues." action="Add a friend" onAction={() => router.push("/friend-form")} />
          ))}

        {tab === "groups" && (
          <>
            {d.groups.length ? (
              <List>
                {d.groups.map((g) => {
                  const mine = netBalances(d, g.id)[ME] ?? 0;
                  const b = mine > 0.004 ? { text: `you're owed ${fmt(mine)}`, color: t.success } : mine < -0.004 ? { text: `you owe ${fmt(-mine)}`, color: t.danger } : { text: "settled up", color: t.muted };
                  return (
                    <ListItem
                      key={g.id}
                      title={g.name}
                      subtitle={`${g.memberIds.length} members`}
                      left={<View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.primarySoft, alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 22 }}>{g.emoji}</Text></View>}
                      right={<Text style={{ color: b.color, fontSize: 13, fontWeight: "600" }}>{b.text}</Text>}
                      chevron
                      onPress={() => router.push({ pathname: "/split/group/[id]", params: { id: g.id } })}
                    />
                  );
                })}
              </List>
            ) : (
              <EmptyState icon="people-circle-outline" title="No groups yet" message="Groups keep a trip, a flat or an event's costs together." />
            )}
            <Button title="New group" icon="add" variant="secondary" onPress={() => router.push("/group-form")} />
          </>
        )}

        {tab === "activity" &&
          (activity.length ? (
            <List>
              {activity.slice(0, 60).map((a) => {
                if (a.kind === "settle") {
                  const s = a.s;
                  return (
                    <ListItem
                      key={s.id}
                      title={`${personName(d, s.from)} paid ${personName(d, s.to)}`}
                      subtitle={relativeDay(s.date) + (s.note ? ` · ${s.note}` : "")}
                      left={<Avatar id={s.from} name={personName(d, s.from, d.settings.userName)} />}
                      right={<Txt variant="small" style={{ fontWeight: "600" }}>{fmt(s.amount)}</Txt>}
                    />
                  );
                }
                const e = a.e;
                const mine = computeShares(e)[ME] ?? 0;
                const net = (e.paidBy === ME ? e.amount : 0) - mine;
                const group = e.groupId ? d.groups.find((g) => g.id === e.groupId) : undefined;
                return (
                  <ListItem
                    key={e.id}
                    title={e.description}
                    subtitle={`${personName(d, e.paidBy)} paid ${fmt(e.amount)} · ${relativeDay(e.date)}${group ? ` · ${group.emoji} ${group.name}` : ""}`}
                    left={<Avatar id={e.paidBy} name={personName(d, e.paidBy, d.settings.userName)} />}
                    right={
                      Math.abs(net) > 0.004 ? (
                        <View style={{ alignItems: "flex-end" }}>
                          <Txt variant="caption" muted>{net > 0 ? "you lent" : "you borrowed"}</Txt>
                          <Txt variant="small" color={net > 0 ? t.success : t.danger} style={{ fontWeight: "600" }}>{fmt(Math.abs(net))}</Txt>
                        </View>
                      ) : (
                        <Txt variant="caption" muted>not involved</Txt>
                      )
                    }
                    onPress={() => router.push({ pathname: "/expense", params: { id: e.id } })}
                  />
                );
              })}
            </List>
          ) : (
            <EmptyState icon="time-outline" title="No activity yet" message="Shared expenses and payments will show up here." />
          ))}
      </Screen>
    </>
  );
}
