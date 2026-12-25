import { useSyncExternalStore } from "react";

export type ToastAction = { label: string; onPress: () => void };
export type ToastState = { id: number; message: string; action?: ToastAction } | null;

let current: ToastState = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(message: string, action?: ToastAction) {
  current = { id: Date.now(), message, action };
  clearTimeout(timer);
  timer = setTimeout(hideToast, action ? 5000 : Math.max(2500, message.length * 70));
  emit();
}

export function hideToast() {
  current = null;
  emit();
}

export function useToast() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => current,
    () => current,
  );
}
