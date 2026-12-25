import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { Recurring, TxType } from "@shared/types";
import { applyDueRecurring } from "@shared/finance";
import { addMonths, dayOfMonth, formatDate, FREQUENCY_LABEL, parseAmount, REPEATS, round2, todayISO, uid } from "@shared/format";
import { commit, commitWithUndo, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { success, warn } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, EmptyState, Field, HeaderButton, Input, List, OptionPicker, Screen, Segmented, SwitchRow, Txt } from "@/components/ui";

const NONE = "__none";

export default function RecurringForm() {
  const d = useData();
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const rule = id ? d.recurring.find((r) => r.id === id) : undefined;
  const accounts = d.accounts.filter((a) => !a.archived || a.id === rule?.accountId || a.id === rule?.toAccountId);

  const [type, setType] = useState<TxType>(rule?.type ?? "expense");
  const [amount, setAmount] = useState(rule ? String(rule.amount) : "");
  const [note, setNote] = useState(rule?.note ?? "");
  const [accountId, setAccountId] = useState<string | undefined>(rule?.accountId ?? accounts[0]?.id);
  const [toAccountId, setToAccountId] = useState<string | undefined>(rule?.toAccountId);
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? NONE);
  const [frequency, setFrequency] = useState<Recurring["frequency"]>(rule?.frequency ?? "monthly");
  const [nextDate, setNextDate] = useState(rule?.nextDate ?? todayISO());
  const [endDate, setEndDate] = useState(rule?.endDate);
  const [error, setError] = useState<string | null>(null);

  const fail = (msg: string) => {
    warn();
    setError(msg);
  };

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return fail("Enter an amount greater than zero.");
    if (!accountId) return fail("Pick an account.");
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) return fail("Choose two different accounts.");
    if (endDate && endDate < nextDate) return fail("The end date is before the next date.");
    const fields = {
      type, amount: amt, note: note.trim(), accountId, frequency, nextDate, endDate,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" || categoryId === NONE ? undefined : categoryId,
      anchorDay: rule && rule.nextDate === nextDate ? rule.anchorDay : dayOfMonth(nextDate),
    };
    commit((dd) => {
      const x = rule && dd.recurring.find((r) => r.id === rule.id);
      if (x) Object.assign(x, fields);
      else dd.recurring.push({ id: uid(), ...fields, createdAt: new Date().toISOString() });
      applyDueRecurring(dd);
    });
    success();
    router.back();
  };

  const remove = () => {
    if (!rule) return;
    commitWithUndo("Stopped repeating", (dd) => void (dd.recurring = dd.recurring.filter((r) => r.id !== rule.id)));
    router.back();
  };

  const accountOptions = (list: typeof accounts) => list.map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] }));

  if (accounts.length === 0) {
    return (
      <Screen>
        <Stack.Screen options={{ headerLeft: () => <HeaderButton label="Close" onPress={() => router.back()} /> }} />
        <EmptyState icon="wallet-outline" title="Add an account first" message="Repeating transactions belong to an account." action="Add account" onAction={() => router.replace("/account-form")} />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: rule ? "Edit repeating" : "New repeating", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Segmented
          value={type}
          onChange={(v) => {
            setType(v);
            setCategoryId(NONE);
            setError(null);
          }}
          options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }, { value: "transfer", label: "Transfer" }]}
        />
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} autoFocus={!rule} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}
        <Field label="Note">
          <Input value={note} onChangeText={setNote} placeholder="e.g. Salary, Rent" maxLength={120} />
        </Field>
        <Field label={type === "transfer" ? "From" : "Account"}>
          <OptionPicker value={accountId} onChange={setAccountId} options={accountOptions(accounts)} />
        </Field>
        {type === "transfer" ? (
          <Field label="To">
            <OptionPicker value={toAccountId} onChange={setToAccountId} options={accountOptions(accounts.filter((a) => a.id !== accountId))} />
          </Field>
        ) : (
          <Field label="Category">
            <OptionPicker value={categoryId} onChange={setCategoryId} options={[{ value: NONE, label: "None" }, ...d.categories.filter((c) => c.type === type).map((c) => ({ value: c.id, label: c.name, color: c.color }))]} />
          </Field>
        )}
        <Field label="Repeats">
          <Segmented value={frequency} onChange={setFrequency} options={REPEATS.map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }))} />
        </Field>
        <Field label="Next date" hint={nextDate === todayISO() ? "Today's is recorded as soon as you save." : nextDate < todayISO() ? `Every date from ${formatDate(nextDate)} up to today is recorded as soon as you save.` : undefined}>
          <DateField value={nextDate} onChange={setNextDate} />
        </Field>
        <List>
          <SwitchRow title="Stop on a date" value={!!endDate} onChange={(v) => setEndDate(v ? addMonths(nextDate, 12) : undefined)} />
        </List>
        {endDate && (
          <Field label="Last date">
            <DateField value={endDate} onChange={setEndDate} minimumDate={nextDate} />
          </Field>
        )}
        <Button title={rule ? "Save changes" : "Save"} onPress={save} />
        {rule && <Button title="Stop repeating" variant="danger" icon="trash-outline" onPress={remove} />}
      </Screen>
    </>
  );
}
