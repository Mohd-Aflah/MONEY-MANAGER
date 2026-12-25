const off = { enabled: false, locked: false };
export const lockSupported = false;
export const useAppLock = () => off;
export const setAppLock = async (_: boolean): Promise<"ok" | "cancelled" | "no-phone-lock"> => "cancelled";
export const unlock = async () => {};
export const useAppLockWatcher = () => {};
