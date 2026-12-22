import { Stack } from "expo-router";
import { useTheme } from "@/lib/theme";

/** Stack used inside each tab: large collapsing titles on iOS, plain headers elsewhere. */
export function TabStack({ children }: { children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerLargeTitleShadowVisible: false,
        headerShadowVisible: false,
        headerLargeStyle: { backgroundColor: t.bg },
        headerStyle: { backgroundColor: t.bg },
        headerTintColor: t.primary,
        headerTitleStyle: { color: t.text },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: t.bg },
      }}
    >
      {children}
    </Stack>
  );
}
