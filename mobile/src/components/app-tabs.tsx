import { NativeTabs } from "expo-router/native-tabs";
import { computeNotifications } from "@shared/finance";
import { useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";

/** Platform tab bar: UITabBar (liquid glass on iOS 26) / Material 3 bottom navigation on Android. */
export default function AppTabs() {
  const t = useTheme();
  const alerts = computeNotifications(useData()).filter((n) => n.severity === "danger" || n.severity === "warning").length;
  return (
    <NativeTabs tintColor={t.primary} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        {alerts > 0 ? <NativeTabs.Trigger.Badge>{String(alerts)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="activity">
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="receipt_long" />
        <NativeTabs.Trigger.Label>Activity</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="split">
        <NativeTabs.Trigger.Icon sf={{ default: "person.2", selected: "person.2.fill" }} md="group" />
        <NativeTabs.Trigger.Label>Split</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Icon sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }} md="apps" />
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
