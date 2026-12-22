import { useEffect, useMemo, useState } from "react";
import { SectionList, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { TxType } from "@shared/types";
import { monthKey, relativeDay, todayISO, round2 } from "@shared/format";
import { transactionsCsv } from "@shared/backup";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { shareTextFile } from "@/lib/files";
import { MonthSwitcher } from "@/components/month-switcher";
import { TxRow } from "@/components/tx-row";
import { Card, Chip, ChipRow, Divider, EmptyState, HeaderButton, Input, Txt } from "@/components/ui";

export default function Activity() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const params = useLocalSearchParams<{ account?: string; category?: string }>();
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [type, setType] = useState<TxType | "all">("all");
  const [account, setAccount] = useState<string | undefined>(params.account);
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [q, setQ] = useState("");
  // The tab stays mounted, so follow filter links that arrive later (e.g. from Reports).
  useEffect(() => {
    if (params.category) setCategory(params.category);
    if (params.account) setAccount(params.account);
  }, [params.category, params.account]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return d.transactions
      .filter((x) => monthKey(x.date) === month)
      .filter((x) => type === "all" || x.type === type)
      .filter((x) => !account || x.accountId === account || x.toAccountId === account)
      .filter((x) => !category || x.categoryId === category)
      .filter((x) => {
        if (!query) return true;
        const cat = d.categories.find((c) => c.id === x.categoryId)?.name ?? "";
        return x.note.toLowerCase().includes(query) || cat.toLowerCase().includes(query) || String(x.amount).includes(query);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [d, month, type, account, category, q]);

  const sections = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const x of filtered) map.set(x.date, [...(map.get(x.date) ?? []), x]);
    return [...map.entries()].map(([date, data]) => ({
      date,
      data,
      net: round2(data.reduce((s, x) => s + (x.type === "income" ? x.amount : x.type === "expense" ? -x.amount : 0), 0)),
    }));
  }, [filtered]);

  const income = filtered.filter((x) => x.type === "income").reduce((s, x) => s + x.amount, 0);
  const spent = filtered.filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0);
  const accName = account && d.accounts.find((a) => a.id === account)?.name;
  const catName = category && d.categories.find((c) => c.id === category)?.name;

  return (
    <>
      <Stack.Screen
        options={{
          title: "Activity",
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <HeaderButton icon="share-outline" label="Export CSV" onPress={() => void shareTextFile(`transactions-${month}.csv`, transactionsCsv(d, filtered), "text/csv")} />
              <HeaderButton icon="add" label="Add transaction" onPress={() => router.push("/transaction")} />
            </View>
          ),
        }}
      />
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: t.bg }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 48 }}
        sections={sections}
        keyExtractor={(x) => x.id}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingTop: 12, paddingBottom: 4 }}>
            <MonthSwitcher value={month} onChange={setMonth} />
            <Input value={q} onChangeText={setQ} placeholder="Search notes, categories, amounts" returnKeyType="search" clearButtonMode="while-editing" />
            <ChipRow>
              {(["all", "expense", "income", "transfer"] as const).map((v) => (
                <Chip key={v} label={v === "all" ? "All" : v[0].toUpperCase() + v.slice(1)} selected={type === v} onPress={() => setType(v)} />
              ))}
              {accName && <Chip label={`${accName} ✕`} selected onPress={() => setAccount(undefined)} />}
              {catName && <Chip label={`${catName} ✕`} selected onPress={() => setCategory(undefined)} />}
            </ChipRow>
            <Card style={{ flexDirection: "row", justifyContent: "space-around", paddingVertical: 12 }}>
              <View style={{ alignItems: "center" }}>
                <Txt variant="caption" muted>In</Txt>
                <Txt variant="heading" color={t.success}>{fmt(income)}</Txt>
              </View>
              <View style={{ alignItems: "center" }}>
                <Txt variant="caption" muted>Out</Txt>
                <Txt variant="heading" color={t.danger}>{fmt(spent)}</Txt>
              </View>
              <View style={{ alignItems: "center" }}>
                <Txt variant="caption" muted>Net</Txt>
                <Txt variant="heading">{fmt(income - spent, { sign: true })}</Txt>
              </View>
            </Card>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, paddingTop: 18, paddingBottom: 6 }}>
            <Txt variant="label" muted>{relativeDay(section.date)}</Txt>
            <Txt variant="label" muted>{fmt(section.net, { sign: true })}</Txt>
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View style={{ backgroundColor: t.card, borderTopLeftRadius: first ? 20 : 0, borderTopRightRadius: first ? 20 : 0, borderBottomLeftRadius: last ? 20 : 0, borderBottomRightRadius: last ? 20 : 0, overflow: "hidden" }}>
              {!first && <Divider inset={68} />}
              <TxRow tx={item} d={d} showDate={false} />
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title={q || type !== "all" || account || category ? "Nothing matches" : "No transactions this month"}
            message={q || type !== "all" || account || category ? "Try a different search or filter." : "Add income, spending or a transfer between accounts."}
            action="Add transaction"
            onAction={() => router.push("/transaction")}
          />
        }
      />
    </>
  );
}
