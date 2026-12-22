import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { AccountKind } from "@shared/types";
import { ACCOUNT_KIND_LABEL, accountBalances } from "@shared/finance";
import { PALETTE, parseAmount, round2, uid } from "@shared/format";
import { commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { success } from "@/lib/haptics";
import { Button, ColorPicker, Field, HeaderButton, Input, OptionPicker, Screen, Txt } from "@/components/ui";

export default function AccountForm() {
  const d = useData();
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const account = id ? d.accounts.find((a) => a.id === id) : undefined;
  const current = account ? accountBalances(d)[account.id] ?? 0 : 0;
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? "bank");
  const [color, setColor] = useState(account?.color ?? PALETTE[1]);
  const isCard = kind === "card";
  // Cards are entered as "amount owed" (positive) and stored as a negative balance.
  const [balance, setBalance] = useState(account ? String(account.kind === "card" ? round2(-current) : current) : "");
  const [limit, setLimit] = useState(account?.creditLimit ? String(account.creditLimit) : "");
  const [last4, setLast4] = useState(account?.last4 ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError("Give the account a name.");
    const entered = balance.trim() === "" ? 0 : parseAmount(balance);
    if (isNaN(entered)) return setError("Balance must be a number.");
    const lim = limit.trim() === "" ? undefined : parseAmount(limit);
    if (lim !== undefined && (isNaN(lim) || lim < 0)) return setError("Credit limit must be a positive number.");
    const desired = isCard ? -entered : entered;
    commit((dd) => {
      if (account) {
        const a = dd.accounts.find((x) => x.id === account.id);
        if (!a) return;
        // Keep transactions intact: shift the opening balance so the current balance matches what was entered.
        a.openingBalance = round2(a.openingBalance + (desired - current));
        Object.assign(a, { name: name.trim(), kind, color, last4: last4.trim() || undefined, creditLimit: isCard ? lim : undefined });
      } else {
        dd.accounts.push({ id: uid(), name: name.trim(), kind, openingBalance: round2(desired), creditLimit: isCard ? lim : undefined, color, last4: last4.trim() || undefined, createdAt: new Date().toISOString() });
      }
    });
    success();
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: account ? "Edit account" : "New account", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Field label="Name" error={error}>
          <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. HDFC Savings, Cash" maxLength={40} autoFocus={!account} />
        </Field>
        <Field label="Type">
          <OptionPicker value={kind} onChange={setKind} options={(Object.keys(ACCOUNT_KIND_LABEL) as AccountKind[]).map((k) => ({ value: k, label: ACCOUNT_KIND_LABEL[k], icon: ACCOUNT_ICON[k] }))} />
        </Field>
        <Field label={isCard ? "Amount owed now" : "Current balance"} hint={account ? "Changing this adds no transaction." : undefined}>
          <Input value={balance} onChangeText={setBalance} keyboardType="numbers-and-punctuation" placeholder="0.00" />
        </Field>
        {isCard && (
          <Field label="Credit limit (optional)">
            <Input value={limit} onChangeText={setLimit} keyboardType="decimal-pad" placeholder="e.g. 5000" />
          </Field>
        )}
        <Field label="Last 4 digits (optional)" hint="Just to tell cards apart. Never enter a full card number.">
          <Input value={last4} onChangeText={(v) => setLast4(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" placeholder="1234" maxLength={4} />
        </Field>
        <Field label="Color">
          <ColorPicker value={color} colors={PALETTE} onChange={setColor} />
        </Field>
        <Button title={account ? "Save" : "Add account"} onPress={save} />
        <Txt variant="caption" color={t.muted} style={{ textAlign: "center" }}>Your data stays on this device.</Txt>
      </Screen>
    </>
  );
}
