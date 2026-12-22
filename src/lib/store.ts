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
export const replaceData = store.replaceData;
export const switchProfile = store.switchProfile;
export const createProfile = store.createProfile;
export const renameProfile = store.renameProfile;
export const deleteProfile = store.deleteProfile;

/** Like commit, but shows a toast with an Undo button. */
export function commitWithUndo(message: string, mutator: (draft: Data) => void): void {
  const before = store.commit(mutator);
  toast(message, { action: { label: "Undo", onClick: () => store.replaceData(before) } });
}

export function payBill(billId: string, opts: { accountId?: string; amount: number; date: string }) {
  commit((d) => applyBillPayment(d, billId, opts));
}

export function useStore() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export function useData(): Data {
  return useStore().data;
}
