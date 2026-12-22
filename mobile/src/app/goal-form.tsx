import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { goalSaved } from "@shared/finance";
import { PALETTE, addMonths, formatDate, parseAmount, round2, todayISO, uid } from "@shared/format";
import { commit, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { success } from "@/lib/haptics";
import { confirmAction } from "@/lib/confirm";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, ColorPicker, Field, HeaderButton, Input, List, ListItem, Screen, SectionTitle, SwitchRow, Txt } from "@/components/ui";

export default function GoalForm() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const g0 = id ? d.goals.find((g) => g.id === id) : undefined;
  const [name, setName] = useState(g0?.name ?? "");
  const [target, setTarget] = useState(g0 ? String(g0.target) : "");
  const [color, setColor] = useState(g0?.color ?? PALETTE[3]);
  const [hasDate, setHasDate] = useState(!!g0?.targetDate);
  const [targetDate, setTargetDate] = useState(g0?.targetDate ?? addMonths(todayISO(), 6));
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amt = round2(parseAmount(target));
    if (!name.trim()) return setError("Give the goal a name.");
    if (!(amt > 0)) return setError("Enter a target above zero.");
    const fields = { name: name.trim(), target: amt, color, targetDate: hasDate ? targetDate : undefined };
    commit((dd) => {
      if (g0) Object.assign(dd.goals.find((g) => g.id === g0.id)!, fields);
      else dd.goals.push({ id: uid(), ...fields, entries: [], createdAt: new Date().toISOString() });
    });
    success();
    router.back();
  };

  const remove = async () => {
    if (!g0) return;
    const ok = await confirmAction({ title: `Delete ${g0.name}?`, message: goalSaved(g0) > 0 ? `Its ${fmt(goalSaved(g0))} saving history is removed. Your accounts aren't affected.` : undefined, confirmLabel: "Delete", destructive: true });
    if (!ok) return;
    router.back();
    commitWithUndo("Goal deleted", (dd) => void (dd.goals = dd.goals.filter((g) => g.id !== g0.id)));
  };

  return (
    <>
      <Stack.Screen options={{ title: g0 ? "Edit goal" : "New goal", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. Emergency fund, Japan trip" maxLength={40} autoFocus={!g0} />
        <Field label="Target">
          <AmountInput value={target} onChange={(v) => (setTarget(v), setError(null))} currency={d.settings.currency} />
        </Field>
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <List>
          <SwitchRow title="Target date" subtitle={hasDate ? formatDate(targetDate) : "No deadline"} value={hasDate} onChange={setHasDate} />
        </List>
        {hasDate && <DateField value={targetDate} onChange={setTargetDate} minimumDate={todayISO()} />}
        <Field label="Color">
          <ColorPicker value={color} colors={PALETTE} onChange={setColor} />
        </Field>
        <Button title={g0 ? "Save" : "Create goal"} onPress={save} />
        {g0 && g0.entries.length > 0 && (
          <>
            <SectionTitle>History</SectionTitle>
            <List>
              {g0.entries.slice(0, 30).map((e) => (
                <ListItem key={e.id} title={e.amount > 0 ? "Added" : "Withdrew"} subtitle={formatDate(e.date) + (e.note ? ` · ${e.note}` : "")} right={<Txt color={e.amount > 0 ? t.success : t.danger} style={{ fontWeight: "600" }}>{fmt(e.amount, { sign: true })}</Txt>} />
              ))}
            </List>
          </>
        )}
        {g0 && <Button title="Delete goal" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
