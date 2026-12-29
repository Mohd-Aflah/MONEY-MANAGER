import { useMemo } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { accountBalances, budgetProgress, billStatus, computeNotifications, friendBalances, goalSaved, monthTotals, netWorth, trend } from "@shared/finance";
import { daysUntil, monthKey, todayISO } from "@shared/format";
import { ME, commit, emptyDataFor, useData, togglePrivacy, usePrivacy, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { confirmAction } from "@/lib/confirm";
import { CashFlowBars } from "@/components/charts";
import { Insights } from "@/components/insights";
import { TxRow } from "@/components/tx-row";
import { Avatar, Badge, Button, Card, HeaderButton, IconBadge, List, ListItem, Money, Progress, Screen, SectionTitle, Txt } from "@/components/ui";

export default function Home() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const hidden = usePrivacy();
  const key = monthKey(todayISO());

  const balances = useMemo(() => accountBalances(d), [d]);
  const worth = netWorth(d, balances);
  const totals = monthTotals(d, key);
  const flow = useMemo(() => trend(d, 6), [d]);
  const budgets = budgetProgress(d, key).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const bills = d.bills.filter((b) => b.active).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const goals = d.goals.slice(0, 2);
  const recent = [...d.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const friends = Object.values(friendBalances(d));
  const owed = friends.filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const owe = -friends.filter((v) => v < 0).reduce((s, v) => s + v, 0);
  const alerts = computeNotifications(d).length;
  const first = d.settings.userName && d.settings.userName !== "You" ? d.settings.userName.split(" ")[0] : null;

  const startFresh = async () => {
    const ok = await confirmAction({ title: "Remove the demo data?", message: "This clears the sample accounts and transactions in this profile so you can add your own. Your currency and name are kept.", confirmLabel: "Start fresh", destructive: true });
    if (ok) commit((dd) => Object.assign(dd, emptyDataFor(dd.settings)));
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: first ? `Hi, ${first}` : "Overview",
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <HeaderButton icon={hidden ? "eye-off-outline" : "eye-outline"} label={hidden ? "Show amounts" : "Hide amounts"} onPress={togglePrivacy} />
              <View>
                <HeaderButton icon="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
                {alerts > 0 && <View style={{ position: "absolute", right: 4, top: 0, width: 9, height: 9, borderRadius: 5, backgroundColor: t.danger }} />}
              </View>
            </View>
          ),
        }}
      />
      <Screen>
        {d.settings.isDemo && (
          <Card style={{ backgroundColor: t.primarySoft, gap: 10 }}>
            <Txt variant="heading">You're looking at sample data</Txt>
            <Txt variant="small" muted>Explore freely. When you're ready, clear it and add your own accounts.</Txt>
            <Button title="Start fresh" size="sm" variant="primary" onPress={startFresh} style={{ alignSelf: "flex-start" }} />
          </Card>
        )}

        <Card style={{ gap: 14 }}>
          <View style={{ gap: 2 }}>
            <Txt variant="label" muted>NET WORTH</Txt>
            <Money value={worth.net} variant="hero" />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Stat label="Income this month" value={fmt(totals.income)} color={t.success} />
            <Stat label="Spent this month" value={fmt(totals.expense)} color={t.danger} />
          </View>
          <Button title="Add transaction" icon="add" onPress={() => router.push("/transaction")} />
          <Button title="Ask your money" icon="chatbubble-ellipses-outline" variant="secondary" onPress={() => router.push("/ask")} />
        </Card>

        <Insights />

        <SectionTitle action="Reports" onAction={() => router.push("/more/reports")}>Cash flow</SectionTitle>
        <Card>
          <CashFlowBars data={flow} />
        </Card>

        {budgets.length > 0 && (
          <>
            <SectionTitle action="All" onAction={() => router.push("/more/budgets")}>Budgets</SectionTitle>
            <Card style={{ gap: 16 }}>
              {budgets.map((b) => (
                <View key={b.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Txt>{b.name}</Txt>
                    <Txt variant="small" muted>{fmt(b.spent)} / {fmt(b.amount)}</Txt>
                  </View>
                  <Progress value={b.pct} color={b.status === "over" ? t.danger : b.status === "warn" ? t.warning : b.color} />
                </View>
              ))}
            </Card>
          </>
        )}

        {bills.length > 0 && (
          <>
            <SectionTitle action="All" onAction={() => router.push("/more/bills")}>Upcoming bills</SectionTitle>
            <List>
              {bills.map((b) => {
                const st = billStatus(b, d.settings.reminderDays);
                const n = daysUntil(b.dueDate);
                const cat = d.categories.find((c) => c.id === b.categoryId);
                return (
                  <ListItem
                    key={b.id}
                    title={b.name}
                    subtitle={n < 0 ? `${-n} day${n === -1 ? "" : "s"} overdue` : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : `Due in ${n} days`}
                    left={<IconBadge icon={cat?.icon ?? "receipt"} color={cat?.color ?? t.muted} />}
                    right={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <Money value={b.amount} style={{ fontWeight: "600" }} />
                        {st === "overdue" ? <Badge label="Overdue" tone="danger" /> : st === "due-soon" ? <Badge label="Soon" tone="warning" /> : null}
                      </View>
                    }
                    onPress={() => router.push({ pathname: "/pay-bill", params: { id: b.id } })}
                  />
                );
              })}
            </List>
          </>
        )}

        {(owed > 0 || owe > 0) && (
          <>
            <SectionTitle action="Split" onAction={() => router.push("/split")}>Shared expenses</SectionTitle>
            <Card style={{ flexDirection: "row", gap: 12 }}>
              <Stat label="You're owed" value={fmt(owed)} color={t.success} />
              <Stat label="You owe" value={fmt(owe)} color={t.danger} />
            </Card>
          </>
        )}

        {goals.length > 0 && (
          <>
            <SectionTitle action="All" onAction={() => router.push("/more/goals")}>Goals</SectionTitle>
            <Card style={{ gap: 16 }}>
              {goals.map((g) => {
                const saved = goalSaved(g);
                return (
                  <View key={g.id} style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Txt>{g.name}</Txt>
                      <Txt variant="small" muted>{Math.min(100, Math.floor((saved / g.target) * 100))}%</Txt>
                    </View>
                    <Progress value={(saved / g.target) * 100} color={g.color} />
                  </View>
                );
              })}
            </Card>
          </>
        )}

        <SectionTitle action="See all" onAction={() => router.push("/activity")}>Recent</SectionTitle>
        {recent.length ? (
          <List>{recent.map((tx) => <TxRow key={tx.id} tx={tx} d={d} />)}</List>
        ) : (
          <Card>
            <Txt muted style={{ textAlign: "center" }}>No transactions yet.</Txt>
          </Card>
        )}

        {d.people.length === 0 && d.accounts.length === 0 && (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar id={ME} name={d.settings.userName} />
            <Txt variant="small" muted style={{ flex: 1 }}>Add an account under More → Accounts to start tracking balances.</Txt>
          </Card>
        )}
      </Screen>
    </>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: t.bg, gap: 2 }}>
      <Txt variant="caption" muted>{label}</Txt>
      <Txt variant="heading" color={color} style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1}>{value}</Txt>
    </View>
  );
}
