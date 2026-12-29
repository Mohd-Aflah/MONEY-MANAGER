import { Stack, router, type Href } from "expo-router";
import { accountBalances, budgetProgress, billStatus, netWorth } from "@shared/finance";
import { monthKey, todayISO } from "@shared/format";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { IconBadge, List, ListItem, Screen } from "@/components/ui";

export default function More() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const worth = netWorth(d, accountBalances(d));
  const over = budgetProgress(d, monthKey(todayISO())).filter((b) => b.status === "over").length;
  const due = d.bills.filter((b) => ["overdue", "due-soon"].includes(billStatus(b, d.settings.reminderDays))).length;
  const item = (title: string, icon: string, color: string, href: Href, value?: string) => (
    <ListItem key={title} title={title} value={value} left={<IconBadge icon={icon} color={color} size={32} />} chevron onPress={() => router.push(href)} />
  );
  return (
    <>
      <Stack.Screen options={{ title: "More" }} />
      <Screen>
        <List>{item("Ask your money", "chatbubble-ellipses", t.primary, "/ask")}</List>
        <List>
          {item("Accounts", "wallet", "#6366f1", "/more/accounts", fmt(worth.net, { compact: true }))}
          {item("Budgets", "pie-chart", "#f59e0b", "/more/budgets", over ? `${over} over` : `${d.budgets.length}`)}
          {item("Bills", "receipt", "#ef4444", "/more/bills", due ? `${due} due` : `${d.bills.filter((b) => b.active).length}`)}
          {item("Repeating", "repeat", "#3b82f6", "/more/recurring", `${d.recurring.length}`)}
          {item("Savings goals", "flag", "#10b981", "/more/goals", `${d.goals.length}`)}
          {item("Reports", "bar-chart", "#06b6d4", "/more/reports")}
        </List>
        <List>
          {item("Notifications", "notifications", "#ec4899", "/more/notifications")}
          {item("Categories", "pricetags", "#a855f7", "/more/categories", `${d.categories.length}`)}
          {item("Settings", "settings", t.muted, "/more/settings")}
        </List>
      </Screen>
    </>
  );
}
