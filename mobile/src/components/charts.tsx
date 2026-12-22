import { View } from "react-native";
import { monthLabel } from "@shared/format";
import { useTheme } from "@/lib/theme";
import { Txt } from "./ui";

/** Paired income/expense bars per month. Plain views: no chart library needed. */
export function CashFlowBars({ data, height = 140 }: { data: { key: string; income: number; expense: number }[]; height?: number }) {
  const t = useTheme();
  const max = Math.max(1, ...data.flatMap((m) => [m.income, m.expense]));
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height, gap: 8 }}>
        {data.map((m) => (
          <View key={m.key} style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 3, height: "100%" }} accessibilityLabel={`${monthLabel(m.key)}: income ${m.income}, spending ${m.expense}`}>
            <View style={{ width: "38%", maxWidth: 14, height: `${(m.income / max) * 100}%`, minHeight: m.income ? 3 : 0, backgroundColor: t.success, borderRadius: 4 }} />
            <View style={{ width: "38%", maxWidth: 14, height: `${(m.expense / max) * 100}%`, minHeight: m.expense ? 3 : 0, backgroundColor: t.danger, borderRadius: 4 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
        {data.map((m) => (
          <Txt key={m.key} variant="caption" muted style={{ flex: 1, textAlign: "center" }}>{monthLabel(m.key, "short").split(" ")[0]}</Txt>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 16, marginTop: 10, justifyContent: "center" }}>
        <Legend color={t.success} label="Income" />
        <Legend color={t.danger} label="Spending" />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Txt variant="caption" muted>{label}</Txt>
    </View>
  );
}

/** One horizontal stacked bar showing each category's share. */
export function ShareBar({ items }: { items: { id: string; color: string; pct: number }[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", backgroundColor: t.track, gap: 2 }}>
      {items.map((i) => (
        <View key={i.id} style={{ width: `${i.pct}%`, backgroundColor: i.color }} />
      ))}
    </View>
  );
}
