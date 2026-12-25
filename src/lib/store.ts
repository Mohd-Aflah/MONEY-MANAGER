import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { Data } from "@shared/types";
import { createStore } from "@shared/store-core";
import { applyBillPayment } from "@shared/finance";

export { ME } from "@shared/constants";
export { DEFAULT_SETTINGS, defaultCategories, emptyData, demoData } from "@shared/data";

const store = createStore({
  storage: localStorage,
  migrateLegacyData: true,
  onSaveError: () => toast.error("Couldn't save — device storage is full."),
});

// Keep browser tabs in sync.
window.addEventListener("storage", (e) => {
  if (e.key && e.key.startsWith("mm_v3_")) store.reload(e.key);
});

export const getData = store.getData;
export const commit = (mutator: (draft: Data) => void) => void store.commit(mutator);
export const replaceData = (next: Data) => (store.replaceData(next), recordDue());
export const switchProfile = (id: string) => (store.switchProfile(id), recordDue());
export const createProfile = store.createProfile;
export const renameProfile = store.renameProfile;
export const deleteProfile = store.deleteProfile;

/** Like commit, but shows a toast with an Undo button. */
export function commitWithUndo(message: string, mutator: (draft: Data) => void, description?: string): void {
  const undo = store.commitUndoable(mutator);
  toast(message, { description, action: { label: "Undo", onClick: () => void (undo() || toast.error("Can't undo — something else changed since.")) } });
}

/** Records repeating transactions that came due; runs at start, on returning to the tab and after switching profile. */
export function recordDue() {
  if (store.takeUnreadable()) toast.error("Some saved data couldn't be read. A copy was kept on this device. You can restore your last backup in Settings.", { duration: 15000 });
  const n = store.recordDue();
  if (n) toast.success(n === 1 ? "1 repeating transaction recorded" : `${n} repeating transactions recorded`);
}

export function payBill(message: string, description: string | undefined, billId: string, opts: { accountId?: string; amount: number; date: string }) {
  commitWithUndo(message, (d) => applyBillPayment(d, billId, opts), description);
}

export function useStore() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export function useData(): Data {
  return useStore().data;
}
