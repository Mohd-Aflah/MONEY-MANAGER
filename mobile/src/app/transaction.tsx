import { useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { Recurring, Transaction, TxType } from "@shared/types";
import { applyDueRecurring, recurringFrom } from "@shared/finance";
import { suggestCategory } from "@shared/smart/categorize";
import { parseQuickAdd } from "@shared/smart/quick-add";
import { FREQUENCY_LABEL, parseAmount, REPEATS, round2, todayISO, uid } from "@shared/format";
import { commit, commitWithUndo, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { success, warn } from "@/lib/haptics";
import { DateField } from "@/components/date-field";
import { AmountInput, Button, Card, EmptyState, Field, HeaderButton, IconBadge, Input, OptionPicker, Screen, Segmented, Txt } from "@/components/ui";

export default function TransactionForm() {
  const d = useData();
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; type?: TxType; accountId?: string }>();
  const existing = p.id ? d.transactions.find((x) => x.id === p.id) : undefined;
  const accounts = d.accounts.filter((a) => !a.archived || a.id === existing?.accountId || a.id === existing?.toAccountId);

  const [type, setType] = useState<TxType>(existing?.type ?? p.type ?? "expense");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [categoryId, setCategoryId] = useState<string | undefined>(existing?.categoryId);
  const [accountId, setAccountId] = useState<string | undefined>(existing?.accountId ?? p.accountId ?? accounts[0]?.id);
  const [toAccountId, setToAccountId] = useState<string | undefined>(existing?.toAccountId ?? accounts.find((a) => a.id !== (existing?.accountId ?? accounts[0]?.id))?.id);
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? "");
  const [repeat, setRepeat] = useState<Recurring["frequency"] | "never">("never");
  const [error, setError] = useState<string | null>(null);
  const [quick, setQuick] = useState("");
  /** Once a category is picked by hand, the note no longer changes it. */
  const [picked, setPicked] = useState(!!existing);

  const changeNote = (v: string) => {
    setNote(v);
    if (!picked && type !== "transfer") setCategoryId(suggestCategory(d, v, type)?.categoryId);
  };
  const fill = () => {
    if (!quick.trim()) return;
    const x = parseQuickAdd(d, quick);
    if (!x) return fail("Include an amount, like “coffee 4.50”.");
    setType(x.type);
    setAmount(String(x.amount));
    if (x.accountId) setAccountId(x.accountId);
    if (x.toAccountId) setToAccountId(x.toAccountId);
    setCategoryId(x.categoryId);
    setPicked(false);
    setDate(x.date);
    setNote(x.note);
    setQuick("");
    setError(null);
    Keyboard.dismiss();
  };

  const cats = d.categories.filter((c) => c.type === (type === "income" ? "income" : "expense"));
  const color = type === "income" ? t.success : type === "expense" ? t.danger : t.info;

  const save = () => {
    const amt = round2(parseAmount(amount));
    if (!(amt > 0)) return fail("Enter an amount greater than zero.");
    if (!accountId) return fail("Pick an account.");
    if (type === "transfer") {
      if (!toAccountId) return fail("Pick the account the money goes to.");
      if (toAccountId === accountId) return fail("Choose two different accounts.");
    }
    const tx: Transaction = {
      id: existing?.id ?? uid(),
      type,
      amount: amt,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: type === "transfer" ? undefined : categoryId,
      note: note.trim(),
      date,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      billId: existing?.billId,
      recurringId: existing?.recurringId,
    };
    commit((dd) => {
      const i = dd.transactions.findIndex((x) => x.id === tx.id);
      if (i >= 0) dd.transactions[i] = tx;
      else dd.transactions.push(tx);
      if (!existing && repeat !== "never") {
        const rule = recurringFrom(tx, repeat);
        tx.recurringId = rule.id;
        dd.recurring.push(rule);
        applyDueRecurring(dd);
      }
    });
    success();
    router.back();
  };

  const fail = (msg: string) => {
    warn();
    setError(msg);
  };

  const remove = () => {
    if (!existing) return;
    commitWithUndo("Transaction deleted", (dd) => void (dd.transactions = dd.transactions.filter((x) => x.id !== existing.id)));
    router.back();
  };

  if (accounts.length === 0) {
    return (
      <Screen>
        <Stack.Screen options={{ title: "Add transaction", headerLeft: () => <HeaderButton label="Close" onPress={() => router.back()} /> }} />
        <EmptyState icon="wallet-outline" title="Add an account first" message="Transactions belong to an account, like your bank, cash or a card." action="Add account" onAction={() => router.replace("/account-form")} />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? "Edit transaction" : "Add transaction",
          headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />,
          headerRight: () => <HeaderButton label="Save" onPress={save} />,
        }}
      />
      <Screen>
        {!existing && (
          <Field label="Quick fill">
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Input value={quick} onChangeText={setQuick} placeholder="coffee 4.50 yesterday" maxLength={160} returnKeyType="done" onSubmitEditing={fill} />
              </View>
              <Button title="Fill" size="sm" variant="secondary" disabled={!quick.trim()} onPress={fill} />
            </View>
          </Field>
        )}
        <Segmented
          value={type}
          onChange={(v) => {
            setType(v);
            setCategoryId(undefined);
            setError(null);
          }}
          options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }, { value: "transfer", label: "Transfer" }]}
        />
        <AmountInput value={amount} onChange={(v) => (setAmount(v), setError(null))} autoFocus={!existing} color={color} currency={d.settings.currency} />
        {error && <Txt color={t.danger} style={{ textAlign: "center" }}>{error}</Txt>}

        {type !== "transfer" && (
          <Field label="Category">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {cats.map((c) => {
                const on = c.id === categoryId;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => (setPicked(true), setCategoryId(on ? undefined : c.id))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={{ width: "23%", flexGrow: 1, maxWidth: "25%", alignItems: "center", gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: on ? c.color + "26" : t.card, borderWidth: 1.5, borderColor: on ? c.color : "transparent" }}
                  >
                    <IconBadge icon={c.icon} color={c.color} size={34} />
                    <Txt variant="caption" numberOfLines={1} style={{ paddingHorizontal: 4 }}>{c.name}</Txt>
                  </Pressable>
                );
              })}
            </View>
          </Field>
        )}

        <Field label={type === "transfer" ? "From" : "Account"}>
          <OptionPicker value={accountId} onChange={setAccountId} options={accounts.map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] }))} />
        </Field>
        {type === "transfer" && (
          <Field label="To">
            <OptionPicker value={toAccountId} onChange={setToAccountId} options={accounts.filter((a) => a.id !== accountId).map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] }))} />
          </Field>
        )}

        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
        <Field label="Note">
          <Input value={note} onChangeText={changeNote} placeholder={type === "income" ? "e.g. Salary" : type === "transfer" ? "e.g. Card payment" : "e.g. Lunch with team"} maxLength={120} returnKeyType="done" onSubmitEditing={save} />
        </Field>

        {!existing && (
          <Field label="Repeat" hint={repeat === "never" ? undefined : "Recorded automatically on each date. Manage it under More → Repeating."}>
            <OptionPicker value={repeat} onChange={setRepeat} options={[{ value: "never", label: "Never" }, ...REPEATS.map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }))]} />
          </Field>
        )}

        <Button title={existing ? "Save changes" : "Add transaction"} onPress={save} />
        {existing && (
          <Card padded={false}>
            <Button title="Delete transaction" variant="danger" icon="trash-outline" onPress={remove} />
          </Card>
        )}
        {existing?.recurringId && <Txt variant="caption" muted style={{ textAlign: "center" }}>Part of a repeating transaction. Deleting it here removes only this one.</Txt>}
        {existing?.billId && <Txt variant="caption" muted style={{ textAlign: "center" }}>Recorded from a bill payment.</Txt>}
      </Screen>
    </>
  );
}
