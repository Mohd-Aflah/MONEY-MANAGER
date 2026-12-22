import { useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { budgetProgress, categorySpending } from "@shared/finance";
import { daysUntil, monthKey, parseDate, todayISO } from "@shared/format";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { MonthSwitcher } from "@/components/month-switcher";
import { Card, EmptyState, HeaderButton, IconBadge, List, ListItem, Progress, Screen, SectionTitle, Txt } from "@/components/ui";

export default function Budgets() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const [month, setMonth] = useState(monthKey(todayISO()));
  const list = budgetProgress(d, month).sort((a, b) => (a.categoryId === null ? -1 : b.categoryId === null ? 1 : b.pct - a.pct));
  const isCurrent = month === monthKey(todayISO());
  const end = parseDate(`${month}-01`);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  const daysLeft = isCurrent ? Math.max(1, daysUntil(`${month}-${String(lastDay).padStart(2, "0")}`) + 1) : 0;
  const budgeted = new Set(d.budgets.map((b) => b.categoryId));
  const unbudgeted = categorySpending(d, month).filter((c) => c.id !== "__none" && !budgeted.has(c.id));

  return (
    <>
      <Stack.Screen options={{ title: "Budgets", headerRight: () => <HeaderButton icon="add" label="New budget" onPress={() => router.push("/budget-form")} /> }} />
      <Screen>
        <MonthSwitcher value={month} onChange={setMonth} />
        {list.length === 0 ? (
          <EmptyState icon="pie-chart-outline" title="No budgets yet" message="Set a monthly limit for a category, or one overall cap for all spending." action="New budget" onAction={() => router.push("/budget-form")} />
        ) : (
          list.map((b) => {
            const c = b.status === "over" ? t.danger : b.status === "warn" ? t.warning : b.color;
            return (
              <Card key={b.id} style={{ gap: 10 }}>
                <ListItemHeader icon={b.icon} color={b.color} name={b.name} onPress={() => router.push({ pathname: "/budget-form", params: { id: b.id } })} />
                <Progress value={b.pct} color={c} height={10} />
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Txt variant="small" muted>{fmt(b.spent)} of {fmt(b.amount)}</Txt>
                  <Txt variant="small" color={b.remaining < 0 ? t.danger : t.muted} style={{ fontWeight: "600" }}>
                    {b.remaining < 0 ? `${fmt(-b.remaining)} over` : `${fmt(b.remaining)} left`}
                  </Txt>
                </View>
                {isCurrent && b.remaining > 0 && <Txt variant="caption" muted>About {fmt(b.remaining / daysLeft)} a day for the rest of the month</Txt>}
              </Card>
            );
          })
        )}
        {unbudgeted.length > 0 && (
          <>
            <SectionTitle>Spending without a budget</SectionTitle>
            <List>
              {unbudgeted.map((c) => (
                <ListItem key={c.id} title={c.name} left={<IconBadge icon={c.icon} color={c.color} size={32} />} value={fmt(c.amount)} onPress={() => router.push({ pathname: "/budget-form", params: { categoryId: c.id } })} />
              ))}
            </List>
          </>
        )}
      </Screen>
    </>
  );
}

function ListItemHeader({ icon, color, name, onPress }: { icon: string; color: string; name: string; onPress: () => void }) {
  return (
    <View style={{ marginHorizontal: -16, marginTop: -12 }}>
      <ListItem title={name} left={<IconBadge icon={icon} color={color} size={34} />} chevron onPress={onPress} />
    </View>
  );
}
