import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ToastHost } from "@/components/toast-host";
import { useTheme } from "@/lib/theme";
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
  { name: "category-form", title: "Category" },
  { name: "profile-form", title: "New profile" },
];

export default function RootLayout() {
  const scheme = useColorScheme();
  const t = useTheme();
  useUpdateCheck();
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, primary: t.primary, background: t.bg, card: t.card, text: t.text, border: t.border } };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <Stack screenOptions={{ headerTintColor: t.primary, contentStyle: { backgroundColor: t.bg } }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            {FORMS.map((f) => (
              <Stack.Screen key={f.name} name={f.name} options={{ presentation: "modal", title: f.title, headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false }} />
            ))}
          </Stack>
          <ToastHost />
        </View>
        <StatusBar style="auto" />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
