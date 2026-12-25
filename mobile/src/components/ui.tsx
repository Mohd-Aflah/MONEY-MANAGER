import { type ReactNode, useRef, useState } from "react";
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type PressableProps, type ScrollViewProps, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colorFor, initials, parseAmount } from "@shared/format";
import { useTheme, radius, type Theme } from "@/lib/theme";
import { iconFor, type IconName } from "@/lib/icons";
import { useMoney } from "@/lib/store";
import { tap } from "@/lib/haptics";

/* ───────── Layout ───────── */

/** Scrollable screen body that sits under the native (large-title) header. */
export function Screen({ children, style, ...rest }: ScrollViewProps & { children: ReactNode }) {
  const t = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={[{ padding: 16, paddingBottom: 48, gap: 16 }, style as ViewStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.card, borderRadius: radius.lg, borderCurve: "continuous", overflow: "hidden" }, padded && { padding: 16 }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4, marginBottom: -6 }}>
      <Txt variant="label" style={{ color: t.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>{children}</Txt>
      {action && (
        <Pressable onPress={onAction} hitSlop={10}>
          <Txt variant="label" style={{ color: t.primary }}>{action}</Txt>
        </Pressable>
      )}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginLeft: inset }} />;
}

/* ───────── Text ───────── */

const VARIANTS: Record<string, TextStyle> = {
  hero: { fontSize: 34, fontWeight: "700", letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: "700" },
  heading: { fontSize: 17, fontWeight: "600" },
  body: { fontSize: 16 },
  small: { fontSize: 14 },
  label: { fontSize: 13, fontWeight: "600" },
  caption: { fontSize: 12 },
};

export function Txt({ variant = "body", muted, color, style, children, numberOfLines, selectable }: {
  variant?: keyof typeof VARIANTS; muted?: boolean; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; selectable?: boolean;
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} selectable={selectable} style={[{ color: color ?? (muted ? t.muted : t.text) }, VARIANTS[variant], style]}>
      {children}
    </Text>
  );
}

export function Money({ value, sign, compact, colored, variant = "body", style }: {
  value: number; sign?: boolean; compact?: boolean; colored?: boolean; variant?: keyof typeof VARIANTS; style?: StyleProp<TextStyle>;
}) {
  const t = useTheme();
  const fmt = useMoney();
  const color = colored ? (value > 0.004 ? t.success : value < -0.004 ? t.danger : undefined) : undefined;
  return (
    <Txt variant={variant} color={color} style={[{ fontVariant: ["tabular-nums"] }, style]}>
      {fmt(value, { sign, compact })}
    </Txt>
  );
}

/* ───────── Decorations ───────── */

export function IconBadge({ icon, color, size = 40 }: { icon: string; color: string; size?: number }) {
  // Category ids map to Ionicons; plain Ionicons names are accepted too.
  const mapped = iconFor(icon);
  const name = (mapped === "ellipse" && icon in Ionicons.glyphMap ? icon : mapped) as IconName;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, borderCurve: "continuous", backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

export function Avatar({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const c = colorFor(id);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c + "26", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: c, fontWeight: "700", fontSize: size * 0.38 }}>{initials(name)}</Text>
    </View>
  );
}

export function Progress({ value, color, height = 8 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: t.track, overflow: "hidden" }}>
      <View style={{ width: `${pct}%`, height: "100%", borderRadius: height, backgroundColor: color ?? t.primary }} />
    </View>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "success" | "danger" | "warning" | "primary" }) {
  const t = useTheme();
  const c = { neutral: t.muted, success: t.success, danger: t.danger, warning: t.warning, primary: t.primary }[tone];
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: c + "22" }}>
      <Text style={{ color: c, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, message, action, onAction }: { icon: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: t.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
        <Ionicons name={icon} size={30} color={t.primary} />
      </View>
      <Txt variant="heading" style={{ textAlign: "center" }}>{title}</Txt>
      {message && <Txt muted variant="small" style={{ textAlign: "center" }}>{message}</Txt>}
      {action && <Button title={action} onPress={onAction} style={{ marginTop: 8 }} />}
    </View>
  );
}

/* ───────── Controls ───────── */

export function Button({ title, onPress, variant = "primary", icon, disabled, loading, style, size = "md" }: {
  title: string; onPress?: () => void; variant?: "primary" | "secondary" | "ghost" | "danger"; icon?: IconName;
  disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; size?: "sm" | "md";
}) {
  const t = useTheme();
  const bg = { primary: t.primary, secondary: t.primarySoft, ghost: "transparent", danger: t.danger + "1f" }[variant];
  const fg = { primary: t.onPrimary, secondary: t.primary, ghost: t.primary, danger: t.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
          height: size === "sm" ? 36 : 50, paddingHorizontal: size === "sm" ? 14 : 20,
          borderRadius: size === "sm" ? 10 : radius.md, borderCurve: "continuous", backgroundColor: bg,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon && <Ionicons name={icon} size={size === "sm" ? 16 : 19} color={fg} />}
      <Text numberOfLines={1} style={{ color: fg, fontSize: size === "sm" ? 14 : 16, fontWeight: "600", flexShrink: 1 }}>{title}</Text>
    </Pressable>
  );
}

export function HeaderButton({ icon, onPress, label, color }: { icon?: IconName; onPress: () => void; label?: string; color?: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1, paddingHorizontal: 6 })}>
      {icon ? <Ionicons name={icon} size={24} color={color ?? t.primary} /> : <Text style={{ color: color ?? t.primary, fontSize: 17, fontWeight: "600" }}>{label}</Text>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color, icon }: { label: string; selected?: boolean; onPress?: () => void; color?: string; icon?: IconName }) {
  const t = useTheme();
  const c = color ?? t.primary;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 999,
        backgroundColor: selected ? c : t.card, borderWidth: StyleSheet.hairlineWidth, borderColor: selected ? c : t.border, opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon && <Ionicons name={icon} size={15} color={selected ? "#fff" : c} />}
      <Text style={{ color: selected ? "#fff" : t.text, fontSize: 14, fontWeight: "500" }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16, flexGrow: 0 }}>
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", backgroundColor: t.track, borderRadius: 10, padding: 2 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={{ flex: 1, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: on ? t.elevated : "transparent", boxShadow: on ? "0 1px 3px rgba(0,0,0,0.12)" : undefined }}
          >
            <Text style={{ color: t.text, fontSize: 13, fontWeight: on ? "600" : "500" }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────── Lists (grouped, iOS-settings style) ───────── */

export function ListItem({ title, subtitle, left, right, value, onPress, chevron, destructive, onLongPress }: {
  title: string; subtitle?: string; left?: ReactNode; right?: ReactNode; value?: string; onPress?: () => void; chevron?: boolean; destructive?: boolean; onLongPress?: PressableProps["onLongPress"];
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 52, backgroundColor: pressed ? t.track : "transparent" })}
    >
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt numberOfLines={1} color={destructive ? t.danger : undefined}>{title}</Txt>
        {subtitle ? <Txt variant="small" muted numberOfLines={1}>{subtitle}</Txt> : null}
      </View>
      {value ? <Txt muted>{value}</Txt> : null}
      {right}
      {chevron && <Ionicons name="chevron-forward" size={18} color={t.faint} />}
    </Pressable>
  );
}

export function List({ children }: { children: ReactNode }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <Card padded={false}>
      {items.map((c, i) => (
        <View key={i}>
          {i > 0 && <Divider inset={16} />}
          {c}
        </View>
      ))}
    </Card>
  );
}

export function SwitchRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return <ListItem title={title} subtitle={subtitle} right={<Switch value={value} onValueChange={onChange} trackColor={{ true: t.primary }} />} />;
}

/* ───────── Form fields ───────── */

/** Browsers draw their own focus ring on inputs; we show a themed border instead. */
const noWebOutline: TextStyle | null = Platform.OS === "web" ? { outlineWidth: 0 } : null;

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string | null }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label" muted>{label}</Txt>
      {children}
      {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : hint ? <Txt variant="caption" muted>{hint}</Txt> : null}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor={t.faint}
      {...props}
      onFocus={(e) => (setFocus(true), props.onFocus?.(e))}
      onBlur={(e) => (setFocus(false), props.onBlur?.(e))}
      style={[
        { height: props.multiline ? 88 : 48, paddingHorizontal: 14, paddingTop: props.multiline ? 12 : 0, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: t.input, color: t.text, fontSize: 16, borderWidth: 1.5, borderColor: focus ? t.primary : "transparent", textAlignVertical: props.multiline ? "top" : "center" },
        noWebOutline,
        props.style,
      ]}
    />
  );
}

/** Typing keeps the raw text; a pasted amount such as "1,234.50" is read as a whole. */
function cleanAmount(v: string, before: string): string {
  const pasted = v.length > before.length + 1 ? parseAmount(v.replace(/[^0-9.,]/g, "")) : NaN;
  if (Number.isFinite(pasted)) return String(pasted);
  return v.replace(",", ".").replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
}

/** Big currency amount input. Keeps the raw text so "12." can be typed. */
export function AmountInput({ value, onChange, autoFocus, color, currency }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; color?: string; currency: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 8 }}>
      <Text style={{ color: t.muted, fontSize: 22, fontWeight: "600" }}>{currency}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(cleanAmount(v, value))}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={t.faint}
        autoFocus={autoFocus}
        accessibilityLabel="Amount"
        style={[{ color: color ?? t.text, fontSize: 44, fontWeight: "700", minWidth: 80, maxWidth: "80%", textAlign: "center", fontVariant: ["tabular-nums"], padding: 0 }, noWebOutline]}
      />
    </View>
  );
}

/** A horizontal picker of options (accounts, categories…) as chips. */
export function OptionPicker<T extends string>({ value, options, onChange }: { value: T | undefined; options: { value: T; label: string; color?: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16, flexGrow: 0 }}>
      {options.map((o) => (
        <View
          key={o.value}
          // Bring a pre-selected option that starts off-screen into view once.
          onLayout={(e) => {
            if (o.value !== value || scrolled.current) return;
            scrolled.current = true;
            const x = e.nativeEvent.layout.x;
            if (x > 200) ref.current?.scrollTo({ x: x - 40, animated: false });
          }}
        >
          <Chip label={o.label} icon={o.icon} color={o.color} selected={o.value === value} onPress={() => onChange(o.value)} />
        </View>
      ))}
    </ScrollView>
  );
}

export function ColorPicker({ value, colors, onChange }: { value: string; colors: string[]; onChange: (c: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {colors.map((c) => (
        <Pressable key={c} onPress={() => (tap(), onChange(c))} accessibilityLabel={`Color ${c}`} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c, borderWidth: 3, borderColor: value === c ? t.text : "transparent" }} />
      ))}
    </View>
  );
}

export function useStyles<T>(make: (t: Theme) => T): T {
  return make(useTheme());
}
