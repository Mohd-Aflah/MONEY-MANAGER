import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ID, SplitExpense, SplitMethod } from "@shared/types";
import { computeShares, personName, validateSplit } from "@shared/finance";
import { parseAmount, round2, todayISO, uid } from "@shared/format";
import { ME, commit, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme, radius } from "@/lib/theme";
import { success, warn } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Avatar, Button, Card, Divider, EmptyState, Field, HeaderButton, Input, OptionPicker, Screen, Segmented, Txt } from "@/components/ui";

export default function ExpenseForm() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const p = useLocalSearchParams<{ id?: string; groupId?: string; with?: string }>();
  const e0 = p.id ? d.splitExpenses.find((x) => x.id === p.id) : undefined;

  const [description, setDescription] = useState(e0?.description ?? "");
  const [amount, setAmount] = useState(e0 ? String(e0.amount) : "");
  const [date, setDate] = useState(e0?.date ?? todayISO());
  const [groupId, setGroupId] = useState<ID>(e0 ? e0.groupId ?? "" : p.groupId ?? "");
  const group = d.groups.find((g) => g.id === groupId);
  const pool: ID[] = group ? group.memberIds : [ME, ...d.people.map((x) => x.id)];
  const [participants, setParticipants] = useState<ID[]>(() => (e0 ? Object.keys(e0.shares) : group ? group.memberIds : p.with ? [ME, p.with] : [ME]));
  const [paidBy, setPaidBy] = useState<ID>(e0?.paidBy ?? ME);
  const [method, setMethod] = useState<SplitMethod>(e0?.method ?? "equal");
  const [values, setValues] = useState<Record<ID, string>>(() => (e0 && e0.method !== "equal" ? Object.fromEntries(Object.entries(e0.shares).map(([k, v]) => [k, String(v)])) : {}));
  const [error, setError] = useState<string | null>(null);

  if (d.people.length === 0) {
    return (
      <Screen>
        <Stack.Screen options={{ title: "Split expense", headerLeft: () => <HeaderButton label="Close" onPress={() => router.back()} /> }} />
        <EmptyState icon="people-outline" title="Add a friend first" message="Split expenses are shared with friends. Add someone to get started." action="Add a friend" onAction={() => router.replace("/friend-form")} />
      </Screen>
    );
  }

  const amt = round2(parseAmount(amount) || 0);
  const active = participants.filter((x) => pool.includes(x));
  const shares: Record<ID, number> = Object.fromEntries(active.map((x) => [x, method === "equal" ? 1 : parseAmount(values[x] ?? "") || 0]));
  const draft = { amount: amt, method, shares };
  const preview = computeShares(draft);
  const problem = validateSplit(draft);
  const sum = round2(Object.values(shares).reduce((s, v) => s + v, 0));
  const nameOf = (id: ID) => (id === ME ? "You" : personName(d, id));

  const changeGroup = (gid: ID) => {
    setGroupId(gid);
    const g = d.groups.find((x) => x.id === gid);
    setParticipants(g ? g.memberIds : [ME]);
    if (g && !g.memberIds.includes(paidBy)) setPaidBy(ME);
  };
  const toggle = (id: ID) => setParticipants((ps) => (ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id]));

  const fail = (m: string) => (warn(), setError(m));
  const save = () => {
    if (!description.trim()) return fail("Add a description.");
    if (problem) return fail(problem);
    if (!groupId && !active.includes(ME) && paidBy !== ME) return fail("You need to be involved — either paying or sharing.");
    if (!active.some((x) => x !== paidBy)) return fail("Add someone besides the payer to split with.");
    const exp: SplitExpense = { id: e0?.id ?? uid(), groupId: groupId || null, description: description.trim(), amount: amt, paidBy, method, shares, date, createdAt: e0?.createdAt ?? new Date().toISOString() };
    commit((dd) => {
      const i = dd.splitExpenses.findIndex((x) => x.id === exp.id);
      if (i >= 0) dd.splitExpenses[i] = exp;
      else dd.splitExpenses.push(exp);
    });
    success();
    router.back();
  };

  const remove = () => {
    if (!e0) return;
    commitWithUndo("Expense deleted", (dd) => void (dd.splitExpenses = dd.splitExpenses.filter((x) => x.id !== e0.id)));
    router.back();
  };

  const evenly = () => {
    if (!active.length) return;
    if (method === "percent") setValues(Object.fromEntries(active.map((x, i) => [x, String(i === 0 ? round2(100 - round2(100 / active.length) * (active.length - 1)) : round2(100 / active.length))])));
    if (method === "exact") {
      const eq = computeShares({ amount: amt, method: "equal", shares: Object.fromEntries(active.map((x) => [x, 1])) });
      setValues(Object.fromEntries(active.map((x) => [x, String(eq[x] ?? 0)])));
    }
    if (method === "shares") setValues(Object.fromEntries(active.map((x) => [x, "1"])));
  };

  return (
    <>
      <Stack.Screen options={{ title: e0 ? "Edit expense" : "Split expense", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Input value={description} onChangeText={(v) => (setDescription(v), setError(null))} placeholder="What was it for? e.g. Dinner, Taxi" maxLength={60} autoFocus={!e0} />
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}

        {d.groups.length > 0 && (
          <Field label="Group">
            <OptionPicker value={groupId} onChange={changeGroup} options={[{ value: "", label: "No group" }, ...d.groups.map((g) => ({ value: g.id, label: `${g.emoji} ${g.name}` }))]} />
          </Field>
        )}
        <Field label="Paid by">
          <OptionPicker value={paidBy} onChange={setPaidBy} options={pool.map((x) => ({ value: x, label: nameOf(x) }))} />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>

        <Field label="Split">
          <Segmented<SplitMethod> value={method} onChange={(m) => (setMethod(m), setError(null))} options={[{ value: "equal", label: "Equally" }, { value: "exact", label: "Amounts" }, { value: "percent", label: "%" }, { value: "shares", label: "Shares" }]} />
        </Field>
        <Card padded={false}>
          {pool.map((x, i) => {
            const on = participants.includes(x);
            return (
              <View key={x}>
                {i > 0 && <Divider inset={60} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 56 }}>
                  <Pressable onPress={() => (toggle(x), setError(null))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? t.primary : t.faint} />
                    <Avatar id={x} name={x === ME ? d.settings.userName : personName(d, x)} size={32} />
                    <Txt numberOfLines={1} style={{ flex: 1 }}>{nameOf(x)}</Txt>
                  </Pressable>
                  {on && method !== "equal" && (
                    <TextInput
                      value={values[x] ?? ""}
                      onChangeText={(v) => (setValues((s) => ({ ...s, [x]: v.replace(",", ".").replace(/[^0-9.]/g, "") })), setError(null))}
                      keyboardType="decimal-pad"
                      placeholder={method === "percent" ? "%" : method === "shares" ? "1" : "0.00"}
                      placeholderTextColor={t.faint}
                      accessibilityLabel={`${nameOf(x)} ${method}`}
                      style={{ width: 84, height: 38, borderRadius: radius.sm, backgroundColor: t.input, color: t.text, textAlign: "right", paddingHorizontal: 10, fontSize: 16 }}
                    />
                  )}
                  {on && <Txt variant="small" muted style={{ width: 78, textAlign: "right", fontVariant: ["tabular-nums"] }}>{fmt(preview[x] ?? 0)}</Txt>}
                </View>
              </View>
            );
          })}
        </Card>
        {method !== "equal" && (
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 }}>
            <Txt variant="small" color={problem ? t.danger : t.muted}>
              {method === "exact" ? `${fmt(sum)} of ${fmt(amt)}` : method === "percent" ? `${sum}% of 100%` : `${sum} shares`}
            </Txt>
            <Button title="Split evenly" size="sm" variant="ghost" onPress={evenly} />
          </View>
        )}

        <Button title={e0 ? "Save changes" : "Add expense"} onPress={save} />
        {e0 && <Button title="Delete expense" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
