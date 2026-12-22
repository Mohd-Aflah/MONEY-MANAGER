import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { advanceByFrequency, formatDate, parseAmount, round2, todayISO } from "@shared/format";
import { payBill, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { success } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, EmptyState, Field, HeaderButton, OptionPicker, Screen, Txt } from "@/components/ui";

const NONE = "__none";

export default function PayBill() {
  const d = useData();
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bill = d.bills.find((b) => b.id === id);
  const accounts = d.accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(bill?.accountId && accounts.some((a) => a.id === bill.accountId) ? bill.accountId : accounts[0]?.id ?? NONE);
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  if (!bill) return <Screen><EmptyState icon="help-circle-outline" title="Bill not found" /></Screen>;

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return setError("Enter the amount you paid.");
    payBill(bill.id, { accountId: accountId === NONE ? undefined : accountId, amount: amt, date });
    success();
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: `Pay ${bill.name}`, headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Paid" onPress={save} /> }} />
      <Screen>
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Field label="Paid from" hint={accountId === NONE ? "Only the bill is updated; your balances won't change." : "Records an expense in this account."}>
          <OptionPicker value={accountId} onChange={setAccountId} options={[...accounts.map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] })), { value: NONE, label: "Don't record" }]} />
        </Field>
        <Field label="Paid on">
          <DateField value={date} onChange={setDate} />
        </Field>
        <Button title="Mark as paid" icon="checkmark" onPress={save} />
        <Txt variant="small" muted style={{ textAlign: "center" }}>
          {bill.frequency === "once" ? "This one-time bill will be closed." : `Next due date moves to ${formatDate(advanceByFrequency(bill.dueDate, bill.frequency))}.`}
        </Txt>
      </Screen>
    </>
  );
}
