import { Platform, Pressable, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate, parseDate, toISODate } from "@shared/format";
import { useTheme, radius } from "@/lib/theme";

/** Native date picker bound to a local YYYY-MM-DD string. */
export function DateField({ value, onChange, minimumDate }: { value: string; onChange: (iso: string) => void; minimumDate?: string }) {
  const t = useTheme();
  const date = parseDate(value);
  const min = minimumDate ? parseDate(minimumDate) : undefined;

  if (Platform.OS === "ios") {
    return (
      <View style={{ alignItems: "flex-start" }}>
        <DateTimePicker value={date} mode="date" display="compact" minimumDate={min} accentColor={t.primary} onChange={(_, d) => d && onChange(toISODate(d))} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Date, ${formatDate(value)}`}
      onPress={() => DateTimePickerAndroid.open({ value: date, mode: "date", minimumDate: min, onChange: (e, d) => e.type === "set" && d && onChange(toISODate(d)) })}
      style={{ height: 48, borderRadius: radius.md, backgroundColor: t.input, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 }}
    >
      <Ionicons name="calendar-outline" size={18} color={t.muted} />
      <Text style={{ color: t.text, fontSize: 16 }}>{formatDate(value, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</Text>
    </Pressable>
  );
}
