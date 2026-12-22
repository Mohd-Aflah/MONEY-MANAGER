import { Storage } from "expo-sqlite/kv-store";
import type { KeyValueStorage } from "@shared/data";

/** Synchronous key-value storage backed by SQLite (survives app updates, no size cap like AsyncStorage). */
export const storage: KeyValueStorage = {
  getItem: (k) => Storage.getItemSync(k),
  setItem: (k, v) => Storage.setItemSync(k, v),
  removeItem: (k) => void Storage.removeItemSync(k),
};
