import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { AlertNotification } from "@/types/kitchen";

export type UnifiedNotificationPermission = NotificationPermission | "unsupported";

export async function getNotificationPermissionState(): Promise<UnifiedNotificationPermission> {
  if (typeof window === "undefined") return "unsupported";

  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === "granted") return "granted";
      if (status.display === "denied") return "denied";
      return "default";
    } catch {
      return "unsupported";
    }
  }

  if ("Notification" in window) {
    return window.Notification.permission;
  }
  return "unsupported";
}

export async function requestNotificationPermission(): Promise<UnifiedNotificationPermission> {
  if (typeof window === "undefined") return "unsupported";

  if (Capacitor.isNativePlatform()) {
    try {
      const result = await LocalNotifications.requestPermissions();
      if (result.display === "granted") return "granted";
      if (result.display === "denied") return "denied";
      return "default";
    } catch {
      return "unsupported";
    }
  }

  if ("Notification" in window) {
    return await window.Notification.requestPermission();
  }
  return "unsupported";
}

function stableNumericId(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 2147483000 || 1;
}

export async function scheduleExpiryLocalNotifications(
  alerts: AlertNotification[]
): Promise<void> {
  if (typeof window === "undefined") return;
  const critical = alerts.filter(
    (a) => (a.type === "expiring_48h" || a.type === "low_stock" || a.type === "out_of_stock") && !a.read
  );
  if (critical.length === 0) return;

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== "granted") return;

      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }

      const now = Date.now();
      const notifications = critical.slice(0, 6).map((alert, idx) => ({
        id: stableNumericId(alert.id),
        title: `Ctrl + Kitchen: ${alert.title}`,
        body: alert.message,
        schedule: {
          at: new Date(now + (idx + 1) * 5000),
          allowWhileIdle: true,
        },
      }));

      await LocalNotifications.schedule({ notifications });
    } catch {
      // Ignore scheduling failures on unsupported emulators
    }
    return;
  }

  if ("Notification" in window && window.Notification.permission === "granted") {
    const top = critical[0];
    if (top) {
      new window.Notification(`Ctrl + Kitchen: ${top.title}`, {
        body: top.message,
      });
    }
  }
}
