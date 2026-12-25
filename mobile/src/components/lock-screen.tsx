import { useEffect } from "react";
import { BackHandler, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { unlock, useAppLock } from "@/lib/app-lock";
import { useTheme } from "@/lib/theme";
import { Button, Txt } from "./ui";

/** Covers everything, including open forms, until the person unlocks. */
export function LockScreen() {
  const { locked } = useAppLock();
  const t = useTheme();
  useEffect(() => {
    if (!locked) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (BackHandler.exitApp(), true));
    return () => sub.remove();
  }, [locked]);
  if (!locked) return null;
  return (
    <View accessibilityViewIsModal style={{ position: "absolute", inset: 0, zIndex: 100, elevation: 100, backgroundColor: t.bg, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.primarySoft, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="lock-closed" size={32} color={t.primary} />
      </View>
      <Txt variant="title">Money Manager is locked</Txt>
      <Txt muted style={{ textAlign: "center" }}>Use your fingerprint, face or phone PIN to continue.</Txt>
      <Button title="Unlock" icon="lock-open-outline" onPress={() => void unlock()} style={{ marginTop: 8, minWidth: 180 }} />
    </View>
  );
}
