import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ID } from "@shared/types";
import { uid } from "@shared/format";
import { ME, commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { success } from "@/lib/haptics";
import { Avatar, Button, Card, Divider, Field, HeaderButton, Input, Screen, Txt } from "@/components/ui";

const EMOJIS = ["🏠", "✈️", "🍕", "🎉", "🏖️", "🚗", "⚽", "🎓", "💼", "🛒", "🍻", "🎁"];

export default function GroupForm() {
  const d = useData();
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const g0 = id ? d.groups.find((x) => x.id === id) : undefined;
  const [name, setName] = useState(g0?.name ?? "");
  const [emoji, setEmoji] = useState(g0?.emoji ?? EMOJIS[0]);
  const [members, setMembers] = useState<ID[]>(g0?.memberIds.filter((m) => m !== ME) ?? []);
  const [newFriend, setNewFriend] = useState("");
  const [extra, setExtra] = useState<{ id: ID; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Members who appear in this group's expenses or payments can't be removed (balances would break).
  const locked = new Set<ID>();
  if (g0) {
    for (const e of d.splitExpenses) if (e.groupId === g0.id) [e.paidBy, ...Object.keys(e.shares)].forEach((x) => locked.add(x));
    for (const s of d.settlements) if (s.groupId === g0.id) [s.from, s.to].forEach((x) => locked.add(x));
  }
  const people = [...d.people, ...extra];

  const addFriend = () => {
    const n = newFriend.trim();
    if (!n) return;
    const existing = people.find((p) => p.name.toLowerCase() === n.toLowerCase());
    const pid = existing?.id ?? uid();
    if (!existing) setExtra((x) => [...x, { id: pid, name: n }]);
    setMembers((m) => (m.includes(pid) ? m : [...m, pid]));
    setNewFriend("");
  };

  const save = () => {
    const n = name.trim();
    if (!n) return setError("Give the group a name.");
    if (!members.length) return setError("Add at least one friend.");
    commit((dd) => {
      const now = new Date().toISOString();
      for (const e of extra) if (members.includes(e.id)) dd.people.push({ id: e.id, name: e.name, createdAt: now });
      const memberIds = [ME, ...members];
      if (g0) Object.assign(dd.groups.find((x) => x.id === g0.id)!, { name: n, emoji, memberIds });
      else dd.groups.push({ id: uid(), name: n, emoji, memberIds, createdAt: now });
    });
    success();
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: g0 ? "Edit group" : "New group", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Field label="Name" error={error}>
          <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. Flat 4B, Goa trip" maxLength={40} autoFocus={!g0} />
        </Field>
        <Field label="Icon">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {EMOJIS.map((e) => (
              <Pressable key={e} onPress={() => setEmoji(e)} accessibilityLabel={`Icon ${e}`} style={{ width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: emoji === e ? t.primarySoft : t.card, borderWidth: 1.5, borderColor: emoji === e ? t.primary : "transparent" }}>
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </Field>
        <Field label="Members">
          <Card padded={false}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }}>
              <Avatar id={ME} name={d.settings.userName} size={32} />
              <Txt style={{ flex: 1 }}>You</Txt>
              <Txt variant="caption" muted>always included</Txt>
            </View>
            {people.map((p) => {
              const on = members.includes(p.id);
              const lock = locked.has(p.id);
              return (
                <View key={p.id}>
                  <Divider inset={56} />
                  <Pressable disabled={lock} onPress={() => (setMembers((m) => (on ? m.filter((x) => x !== p.id) : [...m, p.id])), setError(null))} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: lock }} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }}>
                    <Avatar id={p.id} name={p.name} size={32} />
                    <Txt style={{ flex: 1 }}>{p.name}</Txt>
                    {lock ? <Txt variant="caption" muted>has expenses</Txt> : null}
                    <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? t.primary : t.faint} style={{ opacity: lock ? 0.5 : 1 }} />
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </Field>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Input value={newFriend} onChangeText={setNewFriend} placeholder="Add a new friend by name" style={{ flex: 1 }} returnKeyType="done" onSubmitEditing={addFriend} maxLength={40} />
          <Button title="Add" size="sm" variant="secondary" onPress={addFriend} style={{ height: 48 }} />
        </View>
        <Button title={g0 ? "Save group" : "Create group"} onPress={save} />
      </Screen>
    </>
  );
}
