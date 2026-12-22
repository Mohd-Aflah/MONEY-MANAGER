import { useMemo, useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { categorySpending, monthTotals, trend } from "@shared/finance";
import { monthKey, monthLabel, shiftMonthKey, todayISO } from "@shared/format";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { CashFlowBars, ShareBar } from "@/components/charts";
import { MonthSwitcher } from "@/components/month-switcher";
import { Badge, Card, EmptyState, IconBadge, List, ListItem, Screen, SectionTitle, Segmented, Txt } from "@/components/ui";

export default function Reports() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const totals = monthTotals(d, month);
  const prev = monthTotals(d, shiftMonthKey(month, -1));
  const cats = categorySpending(d, month, kind);
  const prevCats = new Map(categorySpending(d, shiftMonthKey(month, -1), kind).map((c) => [c.id, c.amount]));
  const flow = useMemo(() => trend(d, 6, month), [d, month]);
  const rate = totals.income > 0 ? Math.round((totals.net / totals.income) * 100) : null;
  const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
  const spendChange = change(totals.expense, prev.expense);

  return (
    <>
      <Stack.Screen options={{ title: "Reports" }} />
      <Screen>
        <MonthSwitcher value={month} onChange={setMonth} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" muted>Income</Txt>
            <Txt variant="heading" color={t.success}>{fmt(totals.income)}</Txt>
          </Card>
          <Card style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" muted>Spending</Txt>
            <Txt variant="heading" color={t.danger}>{fmt(totals.expense)}</Txt>
            {spendChange ? <Txt variant="caption" color={spendChange > 0 ? t.danger : t.success}>{spendChange > 0 ? "▲" : "▼"} {Math.abs(spendChange)}% vs {monthLabel(shiftMonthKey(month, -1), "short")}</Txt> : null}
          </Card>
        </View>
        <Card style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View>
            <Txt variant="caption" muted>Saved this month</Txt>
            <Txt variant="title" color={totals.net < 0 ? t.danger : t.text}>{fmt(totals.net, { sign: true })}</Txt>
          </View>
          {rate !== null && <Badge label={`${rate}% savings rate`} tone={rate >= 20 ? "success" : rate >= 0 ? "warning" : "danger"} />}
        </Card>

        <SectionTitle>Last 6 months</SectionTitle>
        <Card>
          <CashFlowBars data={flow} />
        </Card>

        <SectionTitle>By category</SectionTitle>
        <Segmented value={kind} onChange={setKind} options={[{ value: "expense", label: "Spending" }, { value: "income", label: "Income" }]} />
        {cats.length === 0 ? (
          <EmptyState icon="pie-chart-outline" title={`No ${kind === "expense" ? "spending" : "income"} in ${monthLabel(month)}`} />
        ) : (
          <>
            <ShareBar items={cats} />
            <List>
              {cats.map((c) => {
                const ch = change(c.amount, prevCats.get(c.id) ?? 0);
                return (
                  <ListItem
                    key={c.id}
                    title={c.name}
                    subtitle={`${Math.round(c.pct)}%${ch ? ` · ${ch > 0 ? "+" : ""}${ch}% vs last month` : ""}`}
                    left={<IconBadge icon={c.icon} color={c.color} size={34} />}
                    value={fmt(c.amount)}
                    onPress={c.id === "__none" ? undefined : () => router.push({ pathname: "/activity", params: { category: c.id } })}
                  />
                );
              })}
            </List>
          </>
        )}
      </Screen>
    </>
  );
}
