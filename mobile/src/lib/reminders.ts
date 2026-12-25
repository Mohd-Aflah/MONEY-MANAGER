import { useEffect, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { billReminders } from "@shared/finance";
import { peekProfile, subscribe, getProfiles } from "./store";
import { storage } from "./storage";

/* Phone notifications for bills. Scheduled on the device itself; nothing is sent to a server. */

export const remindersSupported = true;

const KEY = "mm_phone_reminders";
const CHANNEL = "bills";
let on = storage.getItem(KEY) === "1";
const listeners = new Set<() => void>();

function setOn(v: boolean) {
  on = v;
  storage.setItem(KEY, v ? "1" : "0");
  listeners.forEach((l) => l());
}

export function usePhoneReminders() {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => on, () => on);
}

/** Turns reminders on or off. Returns false when the phone's settings don't allow notifications. */
export async function setPhoneReminders(v: boolean): Promise<boolean> {
  if (v) {
    // Android only asks for permission once a channel exists.
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Bill reminders", importance: Notifications.AndroidImportance.HIGH });
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return false;
  }
  setOn(v);
  lastPlan = "";
  await sync();
  return true;
}

let lastPlan = "";
let queue: Promise<void> = Promise.resolve();

/** Replaces everything scheduled with what the bills say now. Runs one at a time so two passes can't both add. */
function sync(): Promise<void> {
  queue = queue.then(async () => {
    const plan = on ? getProfiles().flatMap((p) => billReminders(peekProfile(p.id)).map((r) => ({ ...r, id: `${p.id}:${r.id}` }))).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 60) : [];
    const key = JSON.stringify(plan);
    if (key === lastPlan) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { href: "/more/bills" } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
    lastPlan = key;
  }).catch(() => {
    // Scheduling is best effort: the in-app reminders still work, and the next change tries again.
    lastPlan = "";
  });
  return queue;
}

/** Keeps scheduled notifications in step with the bills and opens the Bills screen when one is tapped. */
export function useReminderSync() {
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (on) void sync();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribe(() => {
      if (!on) return;
      clearTimeout(timer);
      timer = setTimeout(() => void sync(), 800);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (tapped?.notification.request.content.data?.href !== "/more/bills") return;
    Notifications.clearLastNotificationResponse();
    router.push("/more/bills");
  }, [tapped]);
}
