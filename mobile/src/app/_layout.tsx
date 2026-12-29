import { useEffect } from "react";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { LockScreen } from "@/components/lock-screen";
import { ToastHost } from "@/components/toast-host";
import { Button, EmptyState } from "@/components/ui";
import { useAppLock, useAppLockWatcher } from "@/lib/app-lock";
import { useReminderSync } from "@/lib/reminders";
import { recordDue } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { useScheme } from "@/lib/theme-choice";
import { useUpdateCheck } from "@/lib/updates";

const FORMS: { name: string; title: string }[] = [
  { name: "transaction", title: "Transaction" },
  { name: "account-form", title: "Account" },
  { name: "budget-form", title: "Budget" },
  { name: "bill-form", title: "Bill" },
  { name: "pay-bill", title: "Pay bill" },
  { name: "goal-form", title: "Goal" },
  { name: "goal-entry", title: "Add money" },
  { name: "expense", title: "Split expense" },
  { name: "settle", title: "Settle up" },
  { name: "friend-form", title: "Friend" },
  { name: "group-form", title: "Group" },
  { name: "recurring-form", title: "Repeating" },
  { name: "import-csv", title: "Import transactions" },
  { name: "category-form", title: "Category" },
  { name: "ask", title: "Ask your money" },
  { name: "profile-form", title: "New profile" },
];

/** Shown instead of a white screen if a page crashes. Data is safe: it is only written on save. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", backgroundColor: t.bg, padding: 24 }}>
      <EmptyState icon="alert-circle-outline" title="Something went wrong" message="Your data is still saved on this phone. Try again, and if it keeps happening, close and reopen the app." />
      <Button title="Try again" onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const scheme = useScheme();
  const { locked } = useAppLock();
  const t = useTheme();
  useUpdateCheck();
  useAppLockWatcher();
  useReminderSync();
  useEffect(() => {
    recordDue();
    const sub = AppState.addEventListener("change", (s) => s === "active" && recordDue());
    return () => sub.remove();
  }, []);
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: t.primary, background: t.bg, card: t.card, text: t.text, border: t.border } };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <View style={{ flex: 1 }} importantForAccessibility={locked ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={locked}>
          <Stack screenOptions={{ headerTintColor: t.primary, headerTitleStyle: { color: t.text }, contentStyle: { backgroundColor: t.bg } }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            {FORMS.map((f) => (
              <Stack.Screen key={f.name} name={f.name} options={{ presentation: "modal", title: f.title, headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false }} />
            ))}
          </Stack>
          </View>
          <ToastHost />
          <LockScreen />
        </View>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
