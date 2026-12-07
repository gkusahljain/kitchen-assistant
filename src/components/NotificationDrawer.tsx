"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Bell, BellRing, CheckCheck, Clock, X } from "lucide-react";
import { useKitchen } from "@/context/KitchenContext";

export function NotificationDrawer() {
  const {
    isNotificationDrawerOpen,
    setNotificationDrawerOpen,
    alerts,
    markAlertRead,
    markAllAlertsRead,
    setActiveTab,
    pushPermission,
    requestPushPermission,
  } = useKitchen();

  return (
    <AnimatePresence>
      {isNotificationDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setNotificationDrawerOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="relative z-10 w-full max-w-sm bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 h-dvh-safe flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Notification Center
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllAlertsRead}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Read all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationDrawerOpen(false)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {pushPermission !== "granted" && pushPermission !== "unsupported" && (
              <div className="mx-4 mt-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                  <BellRing className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Turn on Web Push alerts</span>
                </div>
                <button
                  type="button"
                  onClick={requestPushPermission}
                  className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold"
                >
                  Enable
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {alerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    markAlertRead(alert.id);
                    setNotificationDrawerOpen(false);
                    setActiveTab(
                      alert.type === "expiring_48h" ? "chef" : "alerts"
                    );
                  }}
                  className={`w-full text-left rounded-2xl border p-3.5 transition ${
                    alert.read
                      ? "border-zinc-100 dark:border-zinc-800/70 bg-zinc-50/50 dark:bg-zinc-900/40 opacity-75"
                      : alert.severity === "critical"
                      ? "border-red-200/80 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30"
                      : "border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {alert.type === "expiring_48h" || alert.type === "expired" ? (
                      <Clock className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50 truncate">
                          {alert.title}
                        </p>
                        {!alert.read && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {alert.message}
                      </p>
                    </div>
                  </div>
                </button>
              ))}

              {alerts.length === 0 && (
                <div className="py-12 text-center">
                  <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                    No active alerts
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Nothing expiring within 48h or running low.
                  </p>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
