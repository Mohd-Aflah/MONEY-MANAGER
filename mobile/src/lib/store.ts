import { useSyncExternalStore } from "react";
import type { Data } from "@shared/types";
import { createStore } from "@shared/store-core";
import { applyBillPayment } from "@shared/finance";
import { formatMoney } from "@shared/format";
import { emptyData } from "@shared/data";
import { storage } from "./storage";
import { showToast } from "./toast";

export { ME } from "@shared/constants";

const store = createStore({
  storage,
  onSaveError: () => showToast("Couldn't save — device storage is full."),
});

export const getData = store.getData;
export const commit = (mutator: (draft: Data) => void) => void store.commit(mutator);
export const replaceData = (next: Data) => (store.replaceData(next), recordDue());
export const switchProfile = (id: string) => (store.switchProfile(id), recordDue());
export const createProfile = store.createProfile;
export const renameProfile = store.renameProfile;
export const deleteProfile = store.deleteProfile;

/** Apply a change and show a toast with an Undo button. */
export function commitWithUndo(message: string, mutator: (draft: Data) => void) {
  const undo = store.commitUndoable(mutator);
  showToast(message, { label: "Undo", onPress: () => void (undo() || showToast("Can't undo — something else changed since.")) });
}

/** Records repeating transactions that came due; runs at start, on returning to the app and after switching profile. */
export function recordDue() {
  if (store.takeUnreadable()) showToast("Some saved data couldn't be read. A copy was kept on this device. You can restore your last backup in Settings.");
  const n = store.recordDue();
  if (n) showToast(n === 1 ? "1 repeating transaction recorded" : `${n} repeating transactions recorded`);
}

export const subscribe = store.subscribe;
export const peekProfile = store.peek;
export const getProfiles = () => store.getSnapshot().profiles;

export function payBill(billId: string, opts: { accountId?: string; amount: number; date: string }) {
  commitWithUndo("Bill marked as paid", (d) => applyBillPayment(d, billId, opts));
}

export function useStore() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function useData(): Data {
  return useStore().data;
}

/* Privacy mode: hides amounts on screen. Device-wide, not per profile. */
const PRIVACY_KEY = "mm_privacy";
let privacy = storage.getItem(PRIVACY_KEY) === "1";
const privacyListeners = new Set<() => void>();
export function togglePrivacy() {
  privacy = !privacy;
  storage.setItem(PRIVACY_KEY, privacy ? "1" : "0");
  privacyListeners.forEach((l) => l());
}
export function usePrivacy() {
  return useSyncExternalStore(
    (l) => (privacyListeners.add(l), () => void privacyListeners.delete(l)),
    () => privacy,
    () => privacy,
  );
}

/** Formatter that respects the active currency and privacy mode. */
export function useMoney() {
  const currency = useData().settings.currency;
  const hidden = usePrivacy();
  return (n: number, opts: { compact?: boolean; sign?: boolean } = {}) => (hidden ? "••••" : formatMoney(n, currency, opts));
}

/** Fresh empty data that keeps the user's settings (used by "Start fresh"). */
export function emptyDataFor(settings: Data["settings"]): Data {
  return emptyData({ ...settings, isDemo: false, dismissedNotifications: [] });
}
