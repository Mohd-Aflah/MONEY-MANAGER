import { View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { computeNotifications, type AppNotification } from "@shared/finance";
import { commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Card, EmptyState, HeaderButton, Screen, Txt, Button } from "@/components/ui";

/** Notification links are web paths; on mobile those pages live under the More tab. */
const ROUTE: Record<string, Href> = { "/bills": "/more/bills", "/budgets": "/more/budgets", "/goals": "/more/goals", "/split": "/split" };

export default function Notifications() {
  const d = useData();
  const t = useTheme();
  const list = computeNotifications(d);
  const dismissedCount = d.settings.dismissedNotifications.length;
  const style: Record<AppNotification["severity"], { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
    danger: { icon: "alert-circle", color: t.danger },
    warning: { icon: "warning", color: t.warning },
    info: { icon: "information-circle", color: t.info },
    success: { icon: "trophy", color: t.success },
  };
  const dismiss = (ids: string[]) => commit((dd) => void (dd.settings.dismissedNotifications = [...new Set([...dd.settings.dismissedNotifications, ...ids])].slice(-300)));

  return (
    <>
      <Stack.Screen options={{ title: "Notifications", headerLargeTitleEnabled: false, headerRight: list.length ? () => <HeaderButton label="Clear all" onPress={() => dismiss(list.map((n) => n.id))} /> : undefined }} />
      <Screen>
        {!d.settings.notifications ? (
          <EmptyState icon="notifications-off-outline" title="Notifications are off" message="Turn them on in Settings to get bill, budget and goal alerts." action="Open Settings" onAction={() => router.push("/more/settings")} />
        ) : list.length === 0 ? (
          <EmptyState icon="checkmark-done-circle-outline" title="You're all caught up" message="Bill reminders, budget alerts and goal milestones show up here." />
        ) : (
          list.map((n) => {
            const s = style[n.severity];
            return (
              <Card key={n.id} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                <Ionicons name={s.icon} size={24} color={s.color} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="heading">{n.title}</Txt>
                  <Txt variant="small" muted>{n.message}</Txt>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                    {ROUTE[n.href] && <Button title="Open" size="sm" variant="secondary" onPress={() => router.push(ROUTE[n.href])} />}
                    <Button title="Dismiss" size="sm" variant="ghost" onPress={() => dismiss([n.id])} />
                  </View>
                </View>
              </Card>
            );
          })
        )}
        {dismissedCount > 0 && d.settings.notifications && (
          <Button title={`Restore ${dismissedCount} dismissed`} variant="ghost" size="sm" icon="refresh" onPress={() => commit((dd) => void (dd.settings.dismissedNotifications = []))} />
        )}
      </Screen>
    </>
  );
}
