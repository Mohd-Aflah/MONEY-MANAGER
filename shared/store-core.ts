import type { Data, Profile } from "./types";
import { uid } from "./format";
import { applyDueRecurring, hasDueRecurring } from "./finance";
import { type KeyValueStorage, readJSON, normalize, emptyData, demoData, migrateLegacy } from "./data";

const PROFILES_KEY = "mm_v3_profiles";
const ACTIVE_KEY = "mm_v3_active_profile";
const dataKey = (profileId: string) => `mm_v3_data:${profileId}`;

export type Snapshot = { data: Data; profiles: Profile[]; activeId: string };

export type StoreOptions = {
  storage: KeyValueStorage;
  /** Called when saving fails (e.g. storage full). */
  onSaveError?: (e: unknown) => void;
  /** Look for data from the pre-v3 web app on first launch. */
  migrateLegacyData?: boolean;
};

/**
 * Platform-independent store: one Data object per profile, persisted as JSON in a synchronous
 * key-value storage (localStorage on web, expo-sqlite/kv-store on native). No React in here so
 * each platform can wrap it with its own hooks and toasts.
 */
export function createStore({ storage, onSaveError, migrateLegacyData }: StoreOptions) {
  let unreadable = false;
  const loadData = (profileId: string): Data => {
    const text = storage.getItem(dataKey(profileId));
    if (!text) return emptyData();
    try {
      return normalize(JSON.parse(text));
    } catch {
      // Never let the next save overwrite data we couldn't read: keep a copy that can be rescued.
      unreadable = true;
      try {
        storage.setItem(`${dataKey(profileId)}:unreadable`, text);
      } catch (e) {
        onSaveError?.(e);
      }
      return emptyData();
    }
  };

  const loadProfiles = (): Profile[] => {
    const p = readJSON<Profile[]>(storage, PROFILES_KEY, []);
    if (Array.isArray(p) && p.length) return p;
    // First launch: create profiles, migrating any data from the old app version.
    const old = migrateLegacyData ? readJSON<any[]>(storage, "mm_profiles", []) : [];
    const out: Profile[] = [{ id: "default", name: old.find((x) => x?.id === "default")?.name || "Personal" }];
    // If only the list of profiles was lost, the data saved under it is still there: leave it alone.
    if (!storage.getItem(dataKey("default"))) {
      const first = migrateLegacyData ? migrateLegacy(storage, "default") : null;
      storage.setItem(dataKey("default"), JSON.stringify(first ?? demoData()));
    }
    for (const op of Array.isArray(old) ? old : []) {
      if (!op?.id || op.id === "default") continue;
      out.push({ id: String(op.id), name: String(op.name || "Profile") });
      if (storage.getItem(dataKey(String(op.id)))) continue;
      const migrated = migrateLegacy(storage, String(op.id), op.currency);
      storage.setItem(dataKey(String(op.id)), JSON.stringify(migrated ?? emptyData({ currency: op.currency || "USD" })));
    }
    const oldActive = migrateLegacyData ? storage.getItem("mm_active_profile_id") : null;
    storage.setItem(PROFILES_KEY, JSON.stringify(out));
    storage.setItem(ACTIVE_KEY, oldActive && out.some((x) => x.id === oldActive) ? oldActive : "default");
    return out;
  };

  let profiles = loadProfiles();
  let activeId = (() => {
    const id = storage.getItem(ACTIVE_KEY);
    return id && profiles.some((p) => p.id === id) ? id : profiles[0].id;
  })();
  let data = loadData(activeId);
  let snapshot: Snapshot = { data, profiles, activeId };
  const listeners = new Set<() => void>();

  const emit = () => {
    snapshot = { data, profiles, activeId };
    listeners.forEach((l) => l());
  };
  const persist = () => {
    try {
      storage.setItem(dataKey(activeId), JSON.stringify(data));
    } catch (e) {
      onSaveError?.(e);
    }
  };
  const saveProfiles = () => storage.setItem(PROFILES_KEY, JSON.stringify(profiles));

  const api = {
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    getSnapshot: () => snapshot,
    getData: () => data,

    /** Apply a change to a mutable copy, persist and notify. Returns the previous data (for undo). */
    commit(mutator: (draft: Data) => void): Data {
      const before = data;
      // Data is plain JSON, so a JSON round-trip is a safe deep copy on every JS engine.
      const draft: Data = JSON.parse(JSON.stringify(data));
      mutator(draft);
      data = draft;
      persist();
      emit();
      return before;
    },
    /**
     * Like commit, but returns an undo function. Undo refuses (returns false) once anything else has
     * changed or another profile is open, so it can never wipe newer entries or the wrong profile.
     */
    commitUndoable(mutator: (draft: Data) => void): () => boolean {
      const before = api.commit(mutator);
      const after = data;
      return () => {
        if (data !== after) return false;
        api.replaceData(before);
        return true;
      };
    },
    replaceData(next: Data) {
      data = normalize(next);
      persist();
      emit();
    },
    /** A profile's saved data without switching to it. */
    peek: (profileId: string): Data => (profileId === activeId ? data : loadData(profileId)),
    /** True once after a profile's saved data turned out to be unreadable. */
    takeUnreadable(): boolean {
      const was = unreadable;
      unreadable = false;
      return was;
    },
    /** Record repeating transactions that have come due. Returns how many were added. */
    recordDue(): number {
      if (!hasDueRecurring(data)) return 0;
      let added = 0;
      api.commit((d) => void (added = applyDueRecurring(d)));
      return added;
    },
    /** Re-read the active profile from storage (e.g. another browser tab changed it). */
    reload(key?: string | null) {
      if (key == null || key === dataKey(activeId)) data = loadData(activeId);
      if (key == null || key === PROFILES_KEY) profiles = readJSON<Profile[]>(storage, PROFILES_KEY, profiles);
      emit();
    },
    dataKeyFor: dataKey,

    switchProfile(id: string) {
      if (!profiles.some((p) => p.id === id)) return;
      activeId = id;
      storage.setItem(ACTIVE_KEY, id);
      data = loadData(id);
      emit();
    },
    createProfile(name: string, currency: string, withDemo = false): string {
      const id = "prof_" + uid().slice(0, 8);
      profiles = [...profiles, { id, name }];
      saveProfiles();
      const d = withDemo ? demoData({ currency }) : emptyData({ currency, userName: data.settings.userName });
      storage.setItem(dataKey(id), JSON.stringify(d));
      api.switchProfile(id);
      return id;
    },
    renameProfile(id: string, name: string) {
      profiles = profiles.map((p) => (p.id === id ? { ...p, name } : p));
      saveProfiles();
      emit();
    },
    deleteProfile(id: string) {
      if (profiles.length <= 1) return;
      profiles = profiles.filter((p) => p.id !== id);
      saveProfiles();
      storage.removeItem(dataKey(id));
      if (activeId === id) api.switchProfile(profiles[0].id);
      else emit();
    },
  };
  return api;
}

export type Store = ReturnType<typeof createStore>;
