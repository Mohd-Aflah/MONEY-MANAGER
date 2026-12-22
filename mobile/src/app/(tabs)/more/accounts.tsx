import { useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { ACCOUNT_KIND_LABEL, accountBalances, netWorth } from "@shared/finance";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { ACCOUNT_ICON } from "@/lib/icons";
import { Button, Card, EmptyState, HeaderButton, IconBadge, List, ListItem, Money, Progress, Screen, SectionTitle, Txt } from "@/components/ui";

export default function Accounts() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const [showArchived, setShowArchived] = useState(false);
  const bal = accountBalances(d);
  const worth = netWorth(d, bal);
  const active = d.accounts.filter((a) => !a.archived);
  const archived = d.accounts.filter((a) => a.archived);

  return (
    <>
      <Stack.Screen options={{ title: "Accounts", headerRight: () => <HeaderButton icon="add" label="New account" onPress={() => router.push("/account-form")} /> }} />
      <Screen>
        <Card style={{ gap: 12 }}>
          <View>
            <Txt variant="caption" muted>Net worth</Txt>
            <Money value={worth.net} variant="hero" />
          </View>
          <View style={{ flexDirection: "row", gap: 24 }}>
            <View><Txt variant="caption" muted>Assets</Txt><Txt variant="heading" color={t.success}>{fmt(worth.assets)}</Txt></View>
            <View><Txt variant="caption" muted>Owed</Txt><Txt variant="heading" color={t.danger}>{fmt(worth.liabilities)}</Txt></View>
          </View>
        </Card>

        {active.length === 0 ? (
          <EmptyState icon="wallet-outline" title="No accounts yet" message="Add a bank account, cash wallet or credit card to start tracking balances." action="New account" onAction={() => router.push("/account-form")} />
        ) : (
          <List>
            {active.map((a) => {
              const b = bal[a.id] ?? 0;
              const card = a.kind === "card";
              const owed = card ? Math.max(0, -b) : 0;
              return (
                <ListItem
                  key={a.id}
                  title={a.name}
                  subtitle={`${ACCOUNT_KIND_LABEL[a.kind]}${a.last4 ? ` ·· ${a.last4}` : ""}${card && a.creditLimit ? ` · ${Math.round((owed / a.creditLimit) * 100)}% used` : ""}`}
                  left={<IconBadge icon={ACCOUNT_ICON[a.kind]} color={a.color} />}
                  right={<Money value={card ? -owed || b : b} colored={card ? owed > 0 : b < 0} style={{ fontWeight: "600" }} />}
                  chevron
                  onPress={() => router.push({ pathname: "/more/account/[id]", params: { id: a.id } })}
                />
              );
            })}
          </List>
        )}

        {active.filter((a) => a.kind === "card" && a.creditLimit).map((a) => {
          const owed = Math.max(0, -(bal[a.id] ?? 0));
          const pct = (owed / a.creditLimit!) * 100;
          return (
            <Card key={a.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Txt variant="label">{a.name} limit</Txt>
                <Txt variant="small" muted>{fmt(Math.max(0, a.creditLimit! - owed))} available</Txt>
              </View>
              <Progress value={pct} color={pct > 80 ? t.danger : pct > 50 ? t.warning : a.color} />
            </Card>
          );
        })}

        {archived.length > 0 && (
          <>
            <Button title={`${showArchived ? "Hide" : "Show"} archived (${archived.length})`} variant="ghost" size="sm" onPress={() => setShowArchived((v) => !v)} />
            {showArchived && (
              <>
                <SectionTitle>Archived</SectionTitle>
                <List>
                  {archived.map((a) => (
                    <ListItem key={a.id} title={a.name} subtitle={ACCOUNT_KIND_LABEL[a.kind]} left={<IconBadge icon={ACCOUNT_ICON[a.kind]} color={t.faint} />} value={fmt(bal[a.id] ?? 0)} chevron onPress={() => router.push({ pathname: "/more/account/[id]", params: { id: a.id } })} />
                  ))}
                </List>
              </>
            )}
          </>
        )}
      </Screen>
    </>
  );
}
