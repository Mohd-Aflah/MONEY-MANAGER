import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { goalSaved } from "@shared/finance";
import { parseAmount, round2, todayISO, uid } from "@shared/format";
import { commit, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { showToast } from "@/lib/toast";
import { success } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, EmptyState, Field, HeaderButton, Input, Progress, Screen, Segmented, Txt } from "@/components/ui";

export default function GoalEntry() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const p = useLocalSearchParams<{ id: string; dir?: "in" | "out" }>();
  const goal = d.goals.find((g) => g.id === p.id);
  const [dir, setDir] = useState<"in" | "out">(p.dir ?? "in");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!goal) return <Screen><EmptyState icon="help-circle-outline" title="Goal not found" /></Screen>;
  const saved = goalSaved(goal);

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter an amount above zero.");
    if (dir === "out" && amt > saved + 0.004) return setError(`You can withdraw up to ${fmt(saved)}.`);
    commit((dd) => void dd.goals.find((g) => g.id === goal.id)!.entries.unshift({ id: uid(), date, amount: dir === "in" ? amt : -amt, note: note.trim() || undefined }));
    success();
    if (dir === "in" && saved < goal.target && saved + amt >= goal.target) showToast(`🎉 You reached your ${goal.name} goal!`);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: goal.name, headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Segmented value={dir} onChange={(v) => (setDir(v), setError(null))} options={[{ value: "in", label: "Add money" }, { value: "out", label: "Withdraw" }]} />
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} autoFocus color={dir === "in" ? t.success : t.danger} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Progress value={(saved / goal.target) * 100} color={goal.color} />
        <Txt variant="small" muted style={{ textAlign: "center" }}>{fmt(saved)} saved of {fmt(goal.target)}</Txt>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
        <Field label="Note (optional)">
          <Input value={note} onChangeText={setNote} placeholder="e.g. Bonus" maxLength={60} />
        </Field>
        <Button title={dir === "in" ? "Add to goal" : "Withdraw"} onPress={save} />
        <Txt variant="caption" muted style={{ textAlign: "center" }}>Goals track money you've set aside; they don't move money between accounts.</Txt>
      </Screen>
    </>
  );
}
