import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import * as Auth from "expo-local-authentication";
import { storage } from "./storage";

/* App lock: asks for fingerprint, face or the phone's own PIN when the app opens. */

export const lockSupported = true;

const KEY = "mm_app_lock";
/** Short trips out of the app (sharing a backup, picking a file) don't lock it. */
const GRACE_MS = 30_000;

let state = { enabled: storage.getItem(KEY) === "1", locked: storage.getItem(KEY) === "1" };
const listeners = new Set<() => void>();
function set(patch: Partial<typeof state>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useAppLock() {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => state, () => state);
}

let lastPassed = 0;
async function ask(promptMessage: string) {
  const { success } = await Auth.authenticateAsync({ promptMessage, cancelLabel: "Cancel" });
  if (success) lastPassed = Date.now();
  return success;
}
const phoneHasLock = async () => (await Auth.getEnrolledLevelAsync()) !== Auth.SecurityLevel.NONE;

/** "no-phone-lock" means the phone has no PIN, pattern or biometrics to check against. */
export async function setAppLock(enabled: boolean): Promise<"ok" | "cancelled" | "no-phone-lock"> {
  if (enabled && !(await phoneHasLock())) return "no-phone-lock";
  if (!(await ask(enabled ? "Turn on app lock" : "Turn off app lock"))) return "cancelled";
  storage.setItem(KEY, enabled ? "1" : "0");
  set({ enabled, locked: false });
  return "ok";
}

let asking = false;
export async function unlock() {
  if (asking || !state.locked) return;
  asking = true;
  try {
    // Removing the phone's screen lock needs its PIN, and without one nothing could ever unlock the app.
    if (!(await phoneHasLock())) {
      storage.setItem(KEY, "0");
      set({ enabled: false, locked: false });
    } else if (await ask("Unlock Money Manager")) set({ locked: false });
  } catch {
    // Stays locked; the Unlock button tries again.
  } finally {
    asking = false;
  }
}

export function useAppLockWatcher() {
  useEffect(() => {
    let leftAt = 0;
    void unlock();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") leftAt = Date.now();
      if (s !== "active" || !leftAt) return;
      const away = Date.now() - leftAt;
      leftAt = 0;
      // The phone's own PIN screen can also put the app in the background. Coming back from it must
      // not lock again or, after a cancel, prompt in a loop.
      if (!state.enabled || asking || away < GRACE_MS || Date.now() - lastPassed < GRACE_MS) return;
      set({ locked: true });
      void unlock();
    });
    return () => sub.remove();
  }, []);
}
