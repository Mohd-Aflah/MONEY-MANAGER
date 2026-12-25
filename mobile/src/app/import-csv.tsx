import { useMemo, useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { applyImport, previewCsv, type DateOrder } from "@shared/csv-import";
import { formatDate } from "@shared/format";
import { commitWithUndo, useData } from "@/lib/store";
import { getCsvText } from "@/lib/csv-file";
import { success } from "@/lib/haptics";
import { ACCOUNT_ICON } from "@/lib/icons";
import { Button, Card, EmptyState, Field, HeaderButton, List, ListItem, Money, OptionPicker, Screen, Segmented, SwitchRow, Txt } from "@/components/ui";

export default function ImportCsv() {
  const d = useData();
  const [text] = useState(getCsvText);
  const accounts = d.accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(accounts[0]?.id);
  const [dateOrder, setDateOrder] = useState<DateOrder>("dmy");
  const [flip, setFlip] = useState(false);

  const result = useMemo(() => {
    if (!text || !accountId) return {};
    try {
      return { preview: previewCsv(d, text, { accountId, dateOrder, flip }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [d, text, accountId, dateOrder, flip]);

  const p = result.preview;
  const fresh = p?.rows.filter((r) => !r.duplicate) ?? [];
  const dupes = (p?.rows.length ?? 0) - fresh.length;
  const total = (type: string) => fresh.filter((r) => r.type === type).reduce((s, r) => s + r.amount, 0);

  const save = () => {
    if (!p) return;
    router.back();
    commitWithUndo(`${fresh.length} transaction${fresh.length === 1 ? "" : "s"} imported`, (dd) => void applyImport(dd, p.rows));
    success();
  };

  return (
    <>
      <Stack.Screen options={{ headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} /> }} />
      <Screen>
        {!accountId ? (
          <EmptyState icon="wallet-outline" title="Add an account first" message="Imported transactions need an account to go in." action="Add account" onAction={() => router.replace("/account-form")} />
        ) : !p ? (
          <EmptyState icon="document-text-outline" title="Can't read this file" message={result.error ?? "Pick the file again from Settings."} />
        ) : (
          <>
            <Field label="Add to account" hint="Rows that name one of your accounts go there instead.">
              <OptionPicker value={accountId} onChange={setAccountId} options={accounts.map((a) => ({ value: a.id, label: a.name, color: a.color, icon: ACCOUNT_ICON[a.kind] }))} />
            </Field>
            {p.ambiguousDates && (
              <Field label="How are dates written in this file?">
                <Segmented value={dateOrder} onChange={setDateOrder} options={[{ value: "dmy", label: "Day / month" }, { value: "mdy", label: "Month / day" }]} />
              </Field>
            )}
            <List>
              <SwitchRow title="Swap money in and out" subtitle="For card statements" value={flip} onChange={setFlip} />
            </List>
            <Card style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" muted>Money in</Txt>
                <Money value={total("income")} variant="heading" colored />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" muted>Money out</Txt>
                <Money value={total("expense")} variant="heading" />
              </View>
            </Card>
            <Txt variant="small" muted>
              {`${fresh.length} new${dupes ? ` · ${dupes} already recorded, left out` : ""}${p.skipped ? ` · ${p.skipped} line${p.skipped === 1 ? "" : "s"} without a date or amount` : ""}`}
            </Txt>
            {fresh.length > 0 && (
              <List>
                {fresh.slice(0, 8).map((r, i) => (
                  <ListItem key={i} title={r.note || "No note"} subtitle={formatDate(r.date)} right={<Money value={r.type === "expense" ? -r.amount : r.amount} colored={r.type !== "transfer"} />} />
                ))}
              </List>
            )}
            {fresh.length > 8 && <Txt variant="small" muted>{`…and ${fresh.length - 8} more`}</Txt>}
            <Button title={fresh.length ? `Import ${fresh.length}` : "Nothing new to import"} disabled={!fresh.length} onPress={save} />
          </>
        )}
      </Screen>
    </>
  );
}
