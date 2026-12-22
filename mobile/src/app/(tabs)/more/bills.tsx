import { View } from "react-native";
import { Stack, router } from "expo-router";
import { billStatus } from "@shared/finance";
import { FREQUENCY_LABEL, daysUntil, formatDate } from "@shared/format";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Badge, Button, Card, EmptyState, HeaderButton, IconBadge, List, ListItem, Money, Screen, SectionTitle, Txt } from "@/components/ui";

export default function Bills() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const active = d.bills.filter((b) => b.active).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = d.bills.filter((b) => !b.active);
  const monthlyTotal = active.reduce((s, b) => s + b.amount * ({ once: 0, weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[b.frequency]), 0);
  const dueLabel = (iso: string) => {
    const n = daysUntil(iso);
    return n < 0 ? `${-n} day${n === -1 ? "" : "s"} overdue` : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : n <= 14 ? `Due in ${n} days` : `Due ${formatDate(iso, { day: "numeric", month: "short" })}`;
  };

  return (
    <>
      <Stack.Screen options={{ title: "Bills", headerRight: () => <HeaderButton icon="add" label="New bill" onPress={() => router.push("/bill-form")} /> }} />
      <Screen>
        {active.length > 0 && (
          <Card style={{ gap: 2 }}>
            <Txt variant="caption" muted>Recurring bills, per month</Txt>
            <Txt variant="title">{fmt(monthlyTotal)}</Txt>
          </Card>
        )}
        {active.length === 0 ? (
          <EmptyState icon="receipt-outline" title="No bills yet" message="Add rent, subscriptions and utilities to get reminders before they're due." action="New bill" onAction={() => router.push("/bill-form")} />
        ) : (
          <List>
            {active.map((b) => {
              const st = billStatus(b, d.settings.reminderDays);
              const cat = d.categories.find((c) => c.id === b.categoryId);
              return (
                <View key={b.id}>
                  <ListItem
                    title={b.name}
                    subtitle={`${dueLabel(b.dueDate)} · ${FREQUENCY_LABEL[b.frequency]}`}
                    left={<IconBadge icon={cat?.icon ?? "receipt"} color={cat?.color ?? t.muted} />}
                    right={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <Money value={b.amount} style={{ fontWeight: "600" }} />
                        {st === "overdue" ? <Badge label="Overdue" tone="danger" /> : st === "due-soon" ? <Badge label="Due soon" tone="warning" /> : null}
                      </View>
                    }
                    onPress={() => router.push({ pathname: "/bill-form", params: { id: b.id } })}
                  />
                  <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 12, paddingLeft: 68 }}>
                    <Button title="Mark paid" size="sm" icon="checkmark" variant={st === "overdue" || st === "due-soon" ? "primary" : "secondary"} onPress={() => router.push({ pathname: "/pay-bill", params: { id: b.id } })} />
                  </View>
                </View>
              );
            })}
          </List>
        )}
        {done.length > 0 && (
          <>
            <SectionTitle>Paid one-time bills</SectionTitle>
            <List>
              {done.map((b) => (
                <ListItem key={b.id} title={b.name} subtitle={b.history[0] ? `Paid ${formatDate(b.history[0].date)}` : "Paid"} value={fmt(b.amount)} onPress={() => router.push({ pathname: "/bill-form", params: { id: b.id } })} />
              ))}
            </List>
          </>
        )}
      </Screen>
    </>
  );
}
