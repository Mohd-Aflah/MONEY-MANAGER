import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { monthKey, monthLabel, shiftMonthKey, todayISO } from "@shared/format";
import { useTheme } from "@/lib/theme";
import { tap } from "@/lib/haptics";
import { Txt } from "./ui";

export function MonthSwitcher({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const t = useTheme();
  const current = monthKey(todayISO());
  const btn = (dir: -1 | 1, disabled: boolean) => (
    <Pressable
      disabled={disabled}
      onPress={() => (tap(), onChange(shiftMonthKey(value, dir)))}
      accessibilityLabel={dir < 0 ? "Previous month" : "Next month"}
      hitSlop={8}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: t.card, opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={dir < 0 ? "chevron-back" : "chevron-forward"} size={18} color={t.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      {btn(-1, false)}
      <Pressable onPress={() => onChange(current)} disabled={value === current}>
        <Txt variant="heading">{monthLabel(value)}</Txt>
      </Pressable>
      {btn(1, value >= current)}
    </View>
  );
}
