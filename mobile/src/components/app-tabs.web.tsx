import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { computeNotifications } from "@shared/finance";
import { useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";

/** Web fallback: JS bottom tabs (native tabs are iOS/Android only). */
export default function AppTabs() {
  const t = useTheme();
  const alerts = computeNotifications(useData()).filter((n) => n.severity === "danger" || n.severity === "warning").length;
  const icon = (name: "home" | "receipt" | "people" | "grid") => ({ color, focused }: { color: unknown; focused: boolean }) => (
    <Ionicons name={focused ? name : `${name}-outline`} size={22} color={String(color)} />
  );
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.primary, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border } }}>
      <Tabs.Screen name="(home)" options={{ title: "Home", tabBarIcon: icon("home"), tabBarBadge: alerts || undefined }} />
      <Tabs.Screen name="activity" options={{ title: "Activity", tabBarIcon: icon("receipt") }} />
      <Tabs.Screen name="split" options={{ title: "Split", tabBarIcon: icon("people") }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon("grid") }} />
    </Tabs>
  );
}
