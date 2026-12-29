import { useState } from "react";
import { View } from "react-native";
import { Stack, router } from "expo-router";
import { exampleQuestions, HELP, planQuestion, runCall, type Call } from "@shared/smart/assistant";
import { useData, useMoney } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { Button, Card, Chip, Divider, HeaderButton, Input, Screen, Txt } from "@/components/ui";

type Turn = { id: number; question: string; call: Call | null };

/** Newest answer first, right under the question box, so the keyboard never covers it. */
export default function Ask() {
  const d = useData();
  const t = useTheme();
  const fmt = useMoney();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");

  const ask = (raw: string) => {
    const question = raw.trim();
    if (!question) return;
    const call = planQuestion(d, question, turns.find((x) => x.call)?.call ?? undefined);
    setTurns((all) => [{ id: Date.now(), question, call }, ...all]);
    setText("");
  };

  return (
    <>
      <Stack.Screen options={{ headerLeft: () => <HeaderButton label="Close" onPress={() => router.back()} /> }} />
      <Screen>
        <View style={{ gap: 8 }}>
          <Input value={text} onChangeText={setText} placeholder="How much did I spend on food last month?" accessibilityLabel="Your question" maxLength={200} returnKeyType="send" onSubmitEditing={() => ask(text)} submitBehavior="submit" />
          <Button title="Ask" icon="arrow-up" disabled={!text.trim()} onPress={() => ask(text)} />
          <Txt variant="caption" muted>Worked out on this phone from what you've recorded. Nothing is sent anywhere.</Txt>
        </View>
        {!turns.length && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {exampleQuestions(d).map((q) => <Chip key={q} label={q} onPress={() => ask(q)} />)}
          </View>
        )}
        {turns.map((turn) => {
          const a = turn.call && runCall(d, turn.call, fmt);
          return (
            <View key={turn.id} style={{ gap: 8 }}>
              <View style={{ alignSelf: "flex-end", maxWidth: "85%", backgroundColor: t.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 }}>
                <Txt color={t.onPrimary}>{turn.question}</Txt>
              </View>
              <Card style={{ gap: 10 }}>
                <Txt selectable style={{ fontWeight: "500" }}>{a ? a.text : HELP}</Txt>
                {a?.rows?.map((r, i) => (
                  <View key={i} style={{ gap: 10 }}>
                    <Divider />
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Txt variant="small">{r.label}</Txt>
                        {r.sub && <Txt variant="caption" muted>{r.sub}</Txt>}
                      </View>
                      <Txt variant="small" style={{ fontWeight: "600", fontVariant: ["tabular-nums"] }}>{r.value}</Txt>
                    </View>
                  </View>
                ))}
                {a && <Txt variant="caption" muted>{a.basis}</Txt>}
              </Card>
            </View>
          );
        })}
      </Screen>
    </>
  );
}
