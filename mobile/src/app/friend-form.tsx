import { useState } from "react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { uid } from "@shared/format";
import { commit, useData } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { success } from "@/lib/haptics";
import { Button, Field, HeaderButton, Input, Screen, Txt } from "@/components/ui";

export default function FriendForm() {
  const d = useData();
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p0 = id ? d.people.find((x) => x.id === id) : undefined;
  const [name, setName] = useState(p0?.name ?? "");
  const [contact, setContact] = useState(p0?.contact ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const n = name.trim();
    if (!n) return setError("Enter a name.");
    if (d.people.some((x) => x.id !== p0?.id && x.name.toLowerCase() === n.toLowerCase())) return setError(`You already have a friend called ${n}.`);
    commit((dd) => {
      if (p0) Object.assign(dd.people.find((x) => x.id === p0.id)!, { name: n, contact: contact.trim() || undefined });
      else dd.people.push({ id: uid(), name: n, contact: contact.trim() || undefined, createdAt: new Date().toISOString() });
    });
    success();
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: p0 ? "Edit friend" : "Add friend", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Save" onPress={save} /> }} />
      <Screen>
        <Field label="Name" error={error}>
          <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. Alex" autoFocus maxLength={40} autoCapitalize="words" returnKeyType="done" onSubmitEditing={save} />
        </Field>
        <Field label="Phone or email (optional)" hint="Only stored on this device.">
          <Input value={contact} onChangeText={setContact} placeholder="So you remember who's who" maxLength={80} autoCapitalize="none" />
        </Field>
        <Button title={p0 ? "Save" : "Add friend"} onPress={save} />
        <Txt variant="caption" color={t.muted} style={{ textAlign: "center" }}>Friends don't need an account — this is your private ledger.</Txt>
      </Screen>
    </>
  );
}
