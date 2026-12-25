import { useState } from "react";
import { Linking, View } from "react-native";
import { Stack, router } from "expo-router";
import Constants from "expo-constants";
import { CURRENCIES } from "@shared/format";
import { demoData, emptyData } from "@shared/data";
import { backupJson, parseBackup, transactionsCsv } from "@shared/backup";
import { commit, deleteProfile, renameProfile, replaceData, switchProfile, useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { confirmAction, notify } from "@/lib/confirm";
import { lockSupported, setAppLock, useAppLock } from "@/lib/app-lock";
import { setCsvText } from "@/lib/csv-file";
import { remindersSupported, setPhoneReminders, usePhoneReminders } from "@/lib/reminders";
import { setThemeChoice, useThemeChoice } from "@/lib/theme-choice";
import { pickTextFile, shareTextFile } from "@/lib/files";
import { showToast } from "@/lib/toast";
import { updateInfo } from "@/lib/updates";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Field, Input, List, ListItem, OptionPicker, Screen, SectionTitle, Segmented, SwitchRow, Txt } from "@/components/ui";

export default function Settings() {
  const { data: d, profiles, activeId } = useStore();
  const t = useTheme();
  const s = d.settings;
  const active = profiles.find((p) => p.id === activeId)!;
  const [name, setName] = useState(s.userName);
  const [profileName, setProfileName] = useState(active.name);
  const info = updateInfo();
  const theme = useThemeChoice();
  const lock = useAppLock();
  const phoneReminders = usePhoneReminders();

  const togglePhoneReminders = async (v: boolean) => {
    if (await setPhoneReminders(v)) return;
    if (await confirmAction({ title: "Notifications are blocked", message: "Allow notifications for Money Manager in your phone's settings, then turn this on again.", confirmLabel: "Open settings" })) void Linking.openSettings();
  };
  const toggleLock = async (v: boolean) => {
    if ((await setAppLock(v)) === "no-phone-lock") notify("Set a screen lock first", "App lock uses your phone's fingerprint, face or PIN. Set one up in your phone's security settings, then try again.");
  };
  const importCsv = async () => {
    const text = await pickTextFile("csv");
    if (text == null) return;
    setCsvText(text);
    router.push("/import-csv");
  };
  const set = (patch: Partial<typeof s>) => commit((dd) => void Object.assign(dd.settings, patch));

  const backup = () => shareTextFile(`money-manager-${active.name.replace(/\W+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`, backupJson(d, active.name), "application/json");
  const csv = () => shareTextFile(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, transactionsCsv(d, [...d.transactions].sort((a, b) => b.date.localeCompare(a.date))), "text/csv");

  const restore = async () => {
    try {
      const text = await pickTextFile();
      if (text == null) return;
      const data = parseBackup(text);
      const ok = await confirmAction({ title: "Restore this backup?", message: `It contains ${data.transactions.length} transactions and ${data.accounts.length} accounts. Everything currently in “${active.name}” will be replaced.`, confirmLabel: "Restore", destructive: true });
      if (!ok) return;
      replaceData(data);
      showToast("Backup restored");
    } catch (e: any) {
      notify("Couldn't import that file", e?.message ?? "It doesn't look like a valid backup.");
    }
  };

  const eraseAll = async () => {
    const ok = await confirmAction({ title: `Erase “${active.name}”?`, message: "All accounts, transactions, budgets, bills, goals and split data in this profile will be permanently deleted. Export a backup first if you might need it.", confirmLabel: "Erase everything", destructive: true });
    if (ok) {
      replaceData(emptyData({ currency: s.currency, userName: s.userName }));
      showToast("Profile data erased");
    }
  };
  const loadDemo = async () => {
    const ok = await confirmAction({ title: "Load sample data?", message: `This replaces everything in “${active.name}” with demo data so you can explore the app.`, confirmLabel: "Load demo", destructive: true });
    if (ok) replaceData(demoData({ currency: s.currency, userName: s.userName }));
  };
  const removeProfile = async (id: string, pname: string) => {
    const ok = await confirmAction({ title: `Delete profile “${pname}”?`, message: "All of its data is permanently deleted from this device.", confirmLabel: "Delete", destructive: true });
    if (ok) deleteProfile(id);
  };

  return (
    <>
      <Stack.Screen options={{ title: "Settings" }} />
      <Screen>
        <SectionTitle>You</SectionTitle>
        <Card style={{ gap: 14 }}>
          <Field label="Your name" hint="Shown on the home screen and in split expenses.">
            <Input value={name} onChangeText={setName} onEndEditing={() => name.trim() && set({ userName: name.trim() })} onBlur={() => name.trim() && set({ userName: name.trim() })} maxLength={40} />
          </Field>
          <Field label="Currency" hint="Changes the symbol only — amounts aren't converted.">
            <OptionPicker value={s.currency} onChange={(c) => set({ currency: c })} options={CURRENCIES.map((c) => ({ value: c.code, label: c.code }))} />
          </Field>
        </Card>

        <SectionTitle>Appearance</SectionTitle>
        <Segmented value={theme} onChange={setThemeChoice} options={[{ value: "system", label: "Automatic" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />

        {lockSupported && (
          <>
            <SectionTitle>Security</SectionTitle>
            <List>
              <SwitchRow title="App lock" subtitle="Fingerprint, face or phone PIN" value={lock.enabled} onChange={(v) => void toggleLock(v)} />
            </List>
          </>
        )}

        <SectionTitle>Reminders</SectionTitle>
        <List>
          <SwitchRow title="In-app notifications" subtitle="Bills, budgets and goals" value={s.notifications} onChange={(v) => set({ notifications: v })} />
          {remindersSupported && <SwitchRow title="Phone notifications" subtitle="Bill reminders, even when closed" value={phoneReminders} onChange={(v) => void togglePhoneReminders(v)} />}
        </List>
        {(s.notifications || phoneReminders) && (
          <Field label="Remind me about bills">
            <Segmented value={String(s.reminderDays)} onChange={(v) => set({ reminderDays: Number(v) })} options={[{ value: "1", label: "1 day" }, { value: "3", label: "3 days" }, { value: "7", label: "1 week" }, { value: "14", label: "2 weeks" }]} />
          </Field>
        )}

        <SectionTitle action="New" onAction={() => router.push("/profile-form")}>Profiles</SectionTitle>
        <List>
          {profiles.map((p) => (
            <ListItem
              key={p.id}
              title={p.name}
              subtitle={p.id === activeId ? "Active" : "Tap to switch"}
              left={<Ionicons name={p.id === activeId ? "radio-button-on" : "radio-button-off"} size={22} color={p.id === activeId ? t.primary : t.faint} />}
              right={profiles.length > 1 ? <Button title="Delete" size="sm" variant="ghost" onPress={() => void removeProfile(p.id, p.name)} /> : undefined}
              onPress={p.id === activeId ? undefined : () => (switchProfile(p.id), showToast(`Switched to ${p.name}`))}
            />
          ))}
        </List>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Input value={profileName} onChangeText={setProfileName} placeholder="Profile name" maxLength={30} style={{ flex: 1 }} />
          <Button title="Rename" size="sm" variant="secondary" style={{ height: 48 }} disabled={!profileName.trim() || profileName.trim() === active.name} onPress={() => renameProfile(activeId, profileName.trim())} />
        </View>

        <SectionTitle>Backup & export</SectionTitle>
        <List>
          <ListItem title="Export backup" subtitle="Save a JSON file you can restore later" left={<Ionicons name="cloud-download-outline" size={22} color={t.primary} />} onPress={() => void backup()} />
          <ListItem title="Restore from backup" subtitle="Works with backups from the web app too" left={<Ionicons name="cloud-upload-outline" size={22} color={t.primary} />} onPress={() => void restore()} />
          <ListItem title="Import transactions (CSV)" subtitle="From your bank or another app" left={<Ionicons name="enter-outline" size={22} color={t.primary} />} onPress={() => void importCsv()} />
          <ListItem title="Export transactions (CSV)" subtitle="Open in Excel or Google Sheets" left={<Ionicons name="document-text-outline" size={22} color={t.primary} />} onPress={() => void csv()} />
        </List>

        <SectionTitle>Data</SectionTitle>
        <List>
          <ListItem title="Load sample data" left={<Ionicons name="sparkles-outline" size={22} color={t.primary} />} onPress={() => void loadDemo()} />
          <ListItem title="Erase this profile's data" destructive left={<Ionicons name="trash-outline" size={22} color={t.danger} />} onPress={() => void eraseAll()} />
        </List>

        <SectionTitle>About</SectionTitle>
        <List>
          <ListItem title="Privacy policy" left={<Ionicons name="shield-checkmark-outline" size={22} color={t.primary} />} chevron onPress={() => void Linking.openURL("https://moneymanager.aflah.xyz/privacy")} />
        </List>
        <Card style={{ gap: 6 }}>
          <Txt variant="small">Money Manager {Constants.expoConfig?.version ?? ""}</Txt>
          <Txt variant="caption" muted>Update channel: {info.channel} · runtime {info.runtime} · {info.updateId}</Txt>
          <Txt variant="caption" muted>Everything you enter is stored only on this device. Nothing is uploaded or shared. Export a backup regularly so you can move to a new phone.</Txt>
        </Card>
      </Screen>
    </>
  );
}
