import { useSyncExternalStore } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";
import { storage } from "./storage";

export type ThemeChoice = "system" | "light" | "dark";

const KEY = "mm_theme";
const saved = storage.getItem(KEY);
let choice: ThemeChoice = saved === "light" || saved === "dark" ? saved : "system";
const listeners = new Set<() => void>();

/** Native controls (date pickers, alerts, tab bar, status bar) follow Appearance, not our own colors. */
function applyToNative() {
  if (Platform.OS !== "web") Appearance.setColorScheme(choice === "system" ? "unspecified" : choice);
}
if (choice !== "system") applyToNative();

export function setThemeChoice(next: ThemeChoice) {
  choice = next;
  storage.setItem(KEY, next);
  applyToNative();
  listeners.forEach((l) => l());
}

export function useThemeChoice() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => choice,
    () => choice,
  );
}

export function useScheme(): "light" | "dark" {
  const system = useColorScheme();
  const picked = useThemeChoice();
  return (picked === "system" ? system : picked) === "dark" ? "dark" : "light";
}
