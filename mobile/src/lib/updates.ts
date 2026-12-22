import { useEffect } from "react";
import { AppState } from "react-native";
import * as Updates from "expo-updates";
import { showToast } from "./toast";

let checking = false;
let ready = false;

async function check() {
  if (checking || ready || __DEV__ || !Updates.isEnabled) return;
  checking = true;
  try {
    const res = await Updates.checkForUpdateAsync();
    if (res.isAvailable) {
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew) {
        ready = true;
        showToast("A new version is ready", { label: "Restart", onPress: () => void Updates.reloadAsync() });
      }
    }
  } catch {
    // Offline or server unreachable: the app keeps running the current version.
  } finally {
    checking = false;
  }
}

/**
 * EAS Update: release builds already download new updates at launch and apply them on the next
 * cold start. This additionally checks when the app returns to the foreground and offers an
 * immediate restart, so users don't wait for two launches.
 */
export function useUpdateCheck() {
  useEffect(() => {
    void check();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void check());
    return () => sub.remove();
  }, []);
}

export function updateInfo() {
  return {
    channel: Updates.channel ?? "development",
    runtime: Updates.runtimeVersion ?? "-",
    updateId: Updates.isEmbeddedLaunch ? "built-in" : Updates.updateId?.slice(0, 8) ?? "-",
  };
}
