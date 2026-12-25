import { Pressable, View } from "react-native";
import { Stack, router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { recurringEnded, recurringPerMonth, toggleRecurring } from "@shared/finance";
import { daysUntil, formatDate, FREQUENCY_LABEL, relativeDay } from "@shared/format";
import { commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Card, EmptyState, HeaderButton, IconBadge, List, ListItem, Money, Screen, Txt } from "@/components/ui";

export default function RecurringScreen() {
  const d = useData();
  const t = useTheme();
  const per = recurringPerMonth(d);
  const off = (r: (typeof d.recurring)[number]) => !!r.paused || recurringEnded(r);
  const rows = [...d.recurring].sort((a, b) => Number(off(a)) - Number(off(b)) || a.nextDate.localeCompare(b.nextDate));
  const add = () => router.push("/recurring-form");

  const toggle = (id: string) => commit((dd) => toggleRecurring(dd, id));

  return (
    <>
      <Stack.Screen options={{ title: "Repeating", headerRight: () => <HeaderButton icon="add" label="Add repeating transaction" onPress={add} /> }} />
      <Screen>
        {rows.length === 0 ? (
          <Card>
            <EmptyState icon="repeat" title="Nothing repeats yet" message="Add your salary, rent or a monthly transfer once. It's recorded for you on each date." action="Add one" onAction={add} />
          </Card>
        ) : (
          <>
            <Card style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" muted>In per month</Txt>
                <Money value={per.income} compact variant="heading" colored />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" muted>Out per month</Txt>
                <Money value={per.expense} compact variant="heading" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" muted>Left over</Txt>
                <Money value={per.income - per.expense} compact variant="heading" colored />
              </View>
            </Card>
            <List>
              {rows.map((r) => {
                const cat = d.categories.find((c) => c.id === r.categoryId);
                const title = r.note || cat?.name || (r.type === "transfer" ? "Transfer" : r.type === "income" ? "Income" : "Expense");
                const when = recurringEnded(r) ? "Ended" : r.paused ? "Paused" : daysUntil(r.nextDate) < 7 ? relativeDay(r.nextDate) : formatDate(r.nextDate, { day: "numeric", month: "short" });
                return (
                  <ListItem
                    key={r.id}
                    title={title}
                    subtitle={`${FREQUENCY_LABEL[r.frequency]} · ${when}`}
                    onPress={() => router.push({ pathname: "/recurring-form", params: { id: r.id } })}
                    left={<IconBadge icon={r.type === "transfer" ? "swap-horizontal" : cat?.icon ?? "repeat"} color={cat?.color ?? t.info} />}
                    right={
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                        <Money value={r.type === "expense" ? -r.amount : r.amount} sign={r.type === "income"} colored={r.type !== "transfer"} style={{ fontWeight: "600" }} />
                        {!recurringEnded(r) && (
                          <Pressable onPress={() => toggle(r.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${r.paused ? "Resume" : "Pause"} ${title}`}>
                            <Ionicons name={r.paused ? "play-circle-outline" : "pause-circle-outline"} size={26} color={t.primary} />
                          </Pressable>
                        )}
                      </View>
                    }
                  />
                );
              })}
            </List>
          </>
        )}
      </Screen>
    </>
  );
}
