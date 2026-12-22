import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { parseAmount, round2, uid } from "@shared/format";
import { commit, commitWithUndo, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { iconFor } from "@/lib/icons";
import { success } from "@/lib/haptics";
import { AmountInput, Button, Field, HeaderButton, OptionPicker, Screen, Txt } from "@/components/ui";

const OVERALL = "__overall";

export default function BudgetForm() {
  const d = useData();
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const b0 = p.id ? d.budgets.find((b) => b.id === p.id) : undefined;
  const [cat, setCat] = useState<string>(b0 ? b0.categoryId ?? OVERALL : p.categoryId ?? OVERALL);
  const [amount, setAmount] = useState(b0 ? String(b0.amount) : "");
  const [error, setError] = useState<string | null>(null);
  const taken = new Set(d.budgets.filter((b) => b.id !== b0?.id).map((b) => b.categoryId ?? OVERALL));
  const options = [{ value: OVERALL, label: "All spending" }, ...d.categories.filter((c) => c.type === "expense").map((c) => ({ value: c.id, label: c.name, color: c.color, icon: iconFor(c.icon) }))].filter((o) => !taken.has(o.value) || o.value === cat);

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter a monthly limit above zero.");
    if (taken.has(cat)) return setError("That category already has a budget.");
    commit((dd) => {
      const categoryId = cat === OVERALL ? null : cat;
      if (b0) Object.assign(dd.budgets.find((b) => b.id === b0.id)!, { categoryId, amount: amt });
      else dd.budgets.push({ id: uid(), categoryId, amount: amt });
    });
    success();
    router.back();
  };

  const remove = () => {
    if (!b0) return;
    commitWithUndo("Budget deleted", (dd) => void (dd.budgets = dd.budgets.filter((b) => b.id !== b0.id)));
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: b0 ? "Edit budget" : "New budget", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Field label="Monthly limit">
          <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} autoFocus={!b0} currency={d.settings.currency} />
        </Field>
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Field label="For">
          <OptionPicker value={cat} onChange={(v) => (setCat(v), setError(null))} options={options} />
        </Field>
        <Button title={b0 ? "Save" : "Create budget"} onPress={save} />
        {b0 && <Button title="Delete budget" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
