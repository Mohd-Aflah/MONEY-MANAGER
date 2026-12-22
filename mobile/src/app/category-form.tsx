import { useState } from "react";
import { Pressable, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CategoryType } from "@shared/types";
import { PALETTE, uid } from "@shared/format";
import { commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ICON_CHOICES, iconFor } from "@/lib/icons";
import { confirmAction } from "@/lib/confirm";
import { Button, ColorPicker, Field, HeaderButton, IconBadge, Input, Screen } from "@/components/ui";

export default function CategoryForm() {
  const d = useData();
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; type?: CategoryType }>();
  const cat = p.id ? d.categories.find((c) => c.id === p.id) : undefined;
  const type = cat?.type ?? p.type ?? "expense";
  const [name, setName] = useState(cat?.name ?? "");
  const [color, setColor] = useState(cat?.color ?? PALETTE[0]);
  const [icon, setIcon] = useState(cat?.icon ?? "circle");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const n = name.trim();
    if (!n) return setError("Enter a name.");
    if (d.categories.some((c) => c.id !== cat?.id && c.type === type && c.name.toLowerCase() === n.toLowerCase())) return setError("A category with that name already exists.");
    commit((dd) => {
      if (cat) Object.assign(dd.categories.find((c) => c.id === cat.id)!, { name: n, color, icon });
      else dd.categories.push({ id: uid(), name: n, type, color, icon });
    });
    router.back();
  };

  const remove = async () => {
    if (!cat) return;
    const used = d.transactions.filter((x) => x.categoryId === cat.id).length;
    const ok = await confirmAction({ title: `Delete “${cat.name}”?`, message: used ? `${used} transaction${used > 1 ? "s" : ""} will become uncategorized, and any budget for it is removed.` : undefined, confirmLabel: "Delete", destructive: true });
    if (!ok) return;
    commit((dd) => {
      dd.categories = dd.categories.filter((c) => c.id !== cat.id);
      for (const x of dd.transactions) if (x.categoryId === cat.id) x.categoryId = undefined;
      for (const b of dd.bills) if (b.categoryId === cat.id) b.categoryId = undefined;
      dd.budgets = dd.budgets.filter((b) => b.categoryId !== cat.id);
    });
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: cat ? "Edit category" : `New ${type === "expense" ? "spending" : "income"} category`, headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
          <IconBadge icon={icon} color={color} size={48} />
          <View style={{ flex: 1 }}>
            <Field label="Name" error={error}>
              <Input value={name} onChangeText={(v) => (setName(v), setError(null))} maxLength={30} autoFocus={!cat} />
            </Field>
          </View>
        </View>
        <Field label="Color">
          <ColorPicker value={color} colors={PALETTE} onChange={setColor} />
        </Field>
        <Field label="Icon">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {ICON_CHOICES.map((k) => (
              <Pressable key={k} onPress={() => setIcon(k)} accessibilityLabel={k} style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: icon === k ? t.primarySoft : t.card, borderWidth: 1.5, borderColor: icon === k ? t.primary : "transparent" }}>
                <Ionicons name={iconFor(k)} size={20} color={icon === k ? t.primary : t.muted} />
              </Pressable>
            ))}
          </View>
        </Field>
        <Button title="Save" onPress={save} />
        {cat && <Button title="Delete category" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
