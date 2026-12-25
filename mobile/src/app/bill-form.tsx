import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { Frequency } from "@shared/types";
import { undoLastBillPayment } from "@shared/finance";
import { FREQUENCY_LABEL, dayOfMonth, formatDate, parseAmount, round2, todayISO, uid } from "@shared/format";
import { commit, commitWithUndo, useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON, iconFor } from "@/lib/icons";
import { success } from "@/lib/haptics";
import { confirmAction } from "@/lib/confirm";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, Field, HeaderButton, Input, List, ListItem, OptionPicker, Screen, SectionTitle, Txt } from "@/components/ui";

const NONE = "__none";

export default function BillForm() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const bill = id ? d.bills.find((b) => b.id === id) : undefined;
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [dueDate, setDueDate] = useState(bill?.dueDate ?? todayISO());
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? "monthly");
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? d.categories.find((c) => c.id === "cat_utilities")?.id ?? NONE);
  const [accountId, setAccountId] = useState(bill?.accountId ?? NONE);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!name.trim()) return setError("Give the bill a name.");
    if (!(amt > 0)) return setError("Enter an amount above zero.");
    const fields = {
      name: name.trim(), amount: amt, dueDate, frequency,
      categoryId: categoryId !== NONE && d.categories.some((c) => c.id === categoryId) ? categoryId : undefined,
      accountId: accountId === NONE ? undefined : accountId,
    };
    commit((dd) => {
      if (bill) Object.assign(dd.bills.find((b) => b.id === bill.id)!, fields, { active: bill.active || dueDate !== bill.dueDate }, dueDate !== bill.dueDate && { anchorDay: dayOfMonth(dueDate) });
      else dd.bills.push({ id: uid(), ...fields, anchorDay: dayOfMonth(dueDate), active: true, history: [], createdAt: new Date().toISOString() });
    });
    success();
    router.back();
  };

  const remove = async () => {
    if (!bill) return;
    const ok = await confirmAction({ title: `Delete ${bill.name}?`, message: "Its payment history is removed too. Transactions already recorded stay in your accounts.", confirmLabel: "Delete", destructive: true });
    if (!ok) return;
    router.back();
    commitWithUndo("Bill deleted", (dd) => void (dd.bills = dd.bills.filter((b) => b.id !== bill.id)));
  };

  return (
    <>
      <Stack.Screen options={{ title: bill ? "Edit bill" : "New bill", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. Rent, Netflix, Electricity" maxLength={40} autoFocus={!bill} />
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Field label={bill?.active === false ? "Due date (change it to reopen this bill)" : "Next due date"}>
          <DateField value={dueDate} onChange={setDueDate} />
        </Field>
        <Field label="Repeats">
          <OptionPicker value={frequency} onChange={setFrequency} options={(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }))} />
        </Field>
        <Field label="Category">
          <OptionPicker value={categoryId} onChange={setCategoryId} options={[{ value: NONE, label: "None" }, ...d.categories.filter((c) => c.type === "expense").map((c) => ({ value: c.id, label: c.name, color: c.color, icon: iconFor(c.icon) }))]} />
        </Field>
        <Field label="Usually paid from">
          <OptionPicker value={accountId} onChange={setAccountId} options={[{ value: NONE, label: "Ask each time" }, ...d.accounts.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] }))]} />
        </Field>
        <Button title={bill ? "Save" : "Add bill"} onPress={save} />

        {bill && bill.history.length > 0 && (
          <>
            <SectionTitle action="Undo last" onAction={() => commitWithUndo("Payment undone", (dd) => undoLastBillPayment(dd, bill.id))}>Payment history</SectionTitle>
            <List>
              {bill.history.slice(0, 24).map((h) => (
                <ListItem key={h.id} title={formatDate(h.date)} subtitle={`For due date ${formatDate(h.dueDate)}${h.txId ? "" : " · not recorded"}`} value={fmt(h.amount)} />
              ))}
            </List>
          </>
        )}
        {bill && <Button title="Delete bill" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
