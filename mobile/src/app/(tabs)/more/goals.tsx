import { View } from "react-native";
import { Stack, router } from "expo-router";
import { goalMonthlyNeeded, goalSaved } from "@shared/finance";
import { daysUntil, formatDate } from "@shared/format";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Badge, Button, Card, EmptyState, HeaderButton, IconBadge, Progress, Screen, Txt } from "@/components/ui";

export default function Goals() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const totalSaved = d.goals.reduce((s, g) => s + goalSaved(g), 0);

  return (
    <>
      <Stack.Screen options={{ title: "Goals", headerRight: () => <HeaderButton icon="add" label="New goal" onPress={() => router.push("/goal-form")} /> }} />
      <Screen>
        {d.goals.length === 0 ? (
          <EmptyState icon="flag-outline" title="No savings goals yet" message="Save towards a trip, an emergency fund or a new phone and track how close you are." action="New goal" onAction={() => router.push("/goal-form")} />
        ) : (
          <>
            <Card style={{ gap: 2 }}>
              <Txt variant="caption" muted>Saved across {d.goals.length} goal{d.goals.length === 1 ? "" : "s"}</Txt>
              <Txt variant="title">{fmt(totalSaved)}</Txt>
            </Card>
            {d.goals.map((g) => {
              const saved = goalSaved(g);
              const pct = g.target > 0 ? (saved / g.target) * 100 : 0;
              const done = saved >= g.target;
              const monthly = goalMonthlyNeeded(g);
              const days = g.targetDate ? daysUntil(g.targetDate) : null;
              return (
                <Card key={g.id} style={{ gap: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <IconBadge icon="flag" color={g.color} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="heading" numberOfLines={1}>{g.name}</Txt>
                      <Txt variant="small" muted>{fmt(saved)} of {fmt(g.target)}</Txt>
                    </View>
                    {done ? <Badge label="Reached 🎉" tone="success" /> : <Txt variant="heading" color={g.color}>{Math.floor(pct)}%</Txt>}
                  </View>
                  <Progress value={pct} color={g.color} height={10} />
                  {!done && (g.targetDate || monthly) ? (
                    <Txt variant="caption" muted>
                      {g.targetDate ? (days! < 0 ? `Target date passed (${formatDate(g.targetDate)})` : `By ${formatDate(g.targetDate)}`) : ""}
                      {monthly && days! >= 0 ? ` · save ${fmt(monthly)}/month` : ""}
                    </Txt>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Button title="Add" icon="add" size="sm" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/goal-entry", params: { id: g.id } })} />
                    <Button title="Withdraw" size="sm" variant="secondary" disabled={saved <= 0} style={{ flex: 1 }} onPress={() => router.push({ pathname: "/goal-entry", params: { id: g.id, dir: "out" } })} />
                    <Button title="Edit" size="sm" variant="ghost" onPress={() => router.push({ pathname: "/goal-form", params: { id: g.id } })} />
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </Screen>
    </>
  );
}
