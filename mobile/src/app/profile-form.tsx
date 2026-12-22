import { useState } from "react";
import { Stack, router } from "expo-router";
import { CURRENCIES } from "@shared/format";
import { createProfile, useData } from "@/lib/store";
import { success } from "@/lib/haptics";
import { Button, Field, HeaderButton, Input, List, OptionPicker, Screen, SwitchRow } from "@/components/ui";

export default function ProfileForm() {
  const d = useData();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(d.settings.currency);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    if (!name.trim()) return setError("Give the profile a name.");
    createProfile(name.trim(), currency, demo);
    success();
    router.back();
  };
  return (
    <>
      <Stack.Screen options={{ title: "New profile", headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />, headerRight: () => <HeaderButton label="Create" onPress={save} /> }} />
      <Screen>
        <Field label="Name" error={error} hint="Profiles keep separate books, e.g. Personal and Business.">
          <Input value={name} onChangeText={(v) => (setName(v), setError(null))} placeholder="e.g. Business" maxLength={30} autoFocus />
        </Field>
        <Field label="Currency">
          <OptionPicker value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c.code, label: c.code }))} />
        </Field>
        <List>
          <SwitchRow title="Start with sample data" subtitle="Handy for exploring the app" value={demo} onChange={setDemo} />
        </List>
        <Button title="Create profile" onPress={save} />
      </Screen>
    </>
  );
}
