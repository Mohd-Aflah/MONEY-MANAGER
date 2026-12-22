import { useState } from "react";
import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ID } from "@shared/types";
import { personName } from "@shared/finance";
import { parseAmount, round2, todayISO, uid } from "@shared/format";
import { ME, commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { success, warn } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Avatar, Badge, Button, Field, HeaderButton, Input, OptionPicker, Screen, Txt } from "@/components/ui";

export default function Settle() {
  const d = useData();
  const t = useTheme();
  const p = useLocalSearchParams<{ groupId?: string; from?: string; to?: string; amount?: string }>();
  const group = p.groupId ? d.groups.find((g) => g.id === p.groupId) : undefined;
  const pool: ID[] = group ? group.memberIds : [ME, ...d.people.map((x) => x.id)];
  const [from, setFrom] = useState<ID>(p.from ?? ME);
  const [to, setTo] = useState<ID>(p.to ?? pool.find((x) => x !== (p.from ?? ME)) ?? ME);
  const [amount, setAmount] = useState(p.amount ? String(round2(Number(p.amount))) : "");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameOf = (id: ID) => (id === ME ? "You" : personName(d, id));

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (from === to) return warn(), setError("Pick two different people.");
    if (!(amt > 0)) return warn(), setError("Enter an amount above zero.");
    commit((dd) => void dd.settlements.push({ id: uid(), groupId: group?.id ?? null, from, to, amount: amt, date, note: note.trim() || undefined, createdAt: new Date().toISOString() }));
    success();
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: "Record a payment", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingTop: 8 }}>
          <Avatar id={from} name={from === ME ? d.settings.userName : personName(d, from)} size={52} />
          <Ionicons name="arrow-forward" size={22} color={t.muted} />
          <Avatar id={to} name={to === ME ? d.settings.userName : personName(d, to)} size={52} />
        </View>
        <Txt muted style={{ textAlign: "center" }}>{nameOf(from)} paid {nameOf(to) === "You" ? "you" : nameOf(to)}</Txt>
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} autoFocus={!p.amount} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Field label="Who paid">
          <OptionPicker value={from} onChange={(v) => (setFrom(v), setError(null))} options={pool.map((x) => ({ value: x, label: nameOf(x) }))} />
        </Field>
        <Field label="Paid to">
          <OptionPicker value={to} onChange={(v) => (setTo(v), setError(null))} options={pool.map((x) => ({ value: x, label: nameOf(x) }))} />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
        <Field label="Note (optional)">
          <Input value={note} onChangeText={setNote} placeholder="e.g. Bank transfer" maxLength={60} />
        </Field>
        {group && <Badge label={`${group.emoji} ${group.name}`} tone="primary" />}
        <Button title="Record payment" icon="checkmark" onPress={save} />
      </Screen>
    </>
  );
}
