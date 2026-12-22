import { Alert, Platform } from "react-native";

/** Cross-platform confirm dialog (Alert.alert is a no-op on web). */
export function confirmAction(opts: { title: string; message?: string; confirmLabel?: string; destructive?: boolean }): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(opts.message ? `${opts.title}\n\n${opts.message}` : opts.title));
  }
  return new Promise((resolve) => {
    Alert.alert(opts.title, opts.message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: opts.confirmLabel ?? "OK", style: opts.destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export function notify(title: string, message?: string) {
  if (Platform.OS === "web") window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
