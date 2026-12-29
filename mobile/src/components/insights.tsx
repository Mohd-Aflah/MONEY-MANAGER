import { router, type Href } from "expo-router";
import { computeInsights, type Insight } from "@shared/smart/insights";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { IconBadge, List, SectionTitle, Txt } from "./ui";
import { Pressable, View } from "react-native";

const HREF: Record<Insight["href"], Href> = { "/budgets": "/more/budgets", "/transactions": "/activity", "/reports": "/more/reports" };

export function Insights() {
  const d = useData();
  const t = useTheme();
  const list = computeInsights(d, useMoney());
  if (!list.length) return null;
  return (
    <>
      <SectionTitle>Insights</SectionTitle>
      <List>
        {list.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => router.push(HREF[x.href])} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
            <IconBadge icon={x.tone === "warning" ? "alert-circle" : "bulb"} color={x.tone === "warning" ? t.warning : t.primary} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt style={{ fontWeight: "500" }}>{x.title}</Txt>
              <Txt variant="small" muted>{x.message}</Txt>
            </View>
          </Pressable>
        ))}
      </List>
    </>
  );
}
