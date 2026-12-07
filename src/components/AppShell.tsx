"use client";

import React, { useEffect } from "react";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellRing,
  ChefHat,
  Cloud,
  CloudOff,
  Loader2,
  Moon,
  Package,
  RotateCcw,
  ScanLine,
  Sun,
} from "lucide-react";
import { AiChefView } from "@/components/AiChefView";
import { AlertsRestockView } from "@/components/AlertsRestockView";
import { ItemDetailSheet } from "@/components/ItemDetailSheet";
import { NotificationDrawer } from "@/components/NotificationDrawer";
import { PantryView } from "@/components/PantryView";
import { ScannerModal } from "@/components/ScannerModal";
import { useKitchen } from "@/context/KitchenContext";
import { AppTab } from "@/types/kitchen";

export function AppShell() {
  const {
    hydrated,
    syncStatus,
    triggerCloudSync,
    activeTab,
    setActiveTab,
    isScannerOpen,
    openScanner,
    closeScanner,
    isNotificationDrawerOpen,
    setNotificationDrawerOpen,
    selectedItem,
    setSelectedItem,
    unreadAlertsCount,
    theme,
    toggleTheme,
    resetDemoData,
    toast,
  } = useKitchen();

  // Sync native StatusBar theme on Android/iOS
  useEffect(() => {
    if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return;
    StatusBar.setStyle({
      style: theme === "dark" ? Style.Dark : Style.Light,
    }).catch(() => {});
  }, [theme]);

  // Android hardware / gesture back button support
  useEffect(() => {
    if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener("backButton", () => {
      if (selectedItem) {
        setSelectedItem(null);
        return;
      }
      if (isNotificationDrawerOpen) {
        setNotificationDrawerOpen(false);
        return;
      }
      if (isScannerOpen) {
        closeScanner();
        return;
      }
      if (activeTab !== "pantry") {
        setActiveTab("pantry");
        return;
      }
      CapApp.exitApp();
    });

    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [
    selectedItem,
    setSelectedItem,
    isNotificationDrawerOpen,
    setNotificationDrawerOpen,
    isScannerOpen,
    closeScanner,
    activeTab,
    setActiveTab,
  ]);

  const navItems: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "pantry", label: "Pantry", icon: Package },
    { id: "scan", label: "Scan", icon: ScanLine },
    { id: "chef", label: "AI Chef", icon: ChefHat },
    {
      id: "alerts",
      label: "Alerts",
      icon: BellRing,
      badge: unreadAlertsCount,
    },
  ];

  return (
    <div className="min-h-dvh-safe bg-[#FAFAFA] dark:bg-zinc-950 text-[#18181B] dark:text-zinc-50 flex flex-col">
      {/* Centered Mobile-First Container */}
      <div className="mx-auto w-full max-w-md min-h-dvh-safe flex flex-col bg-[#FAFAFA] dark:bg-zinc-950 sm:border-x sm:border-[#EAEAEA] dark:sm:border-zinc-900">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#FAFAFA]/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-[#EAEAEA] dark:border-zinc-900 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-sm shadow-sm shadow-emerald-600/25 shrink-0">
              C+
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 leading-none truncate">
                  Ctrl + Kitchen
                </h1>
                <button
                  type="button"
                  onClick={triggerCloudSync}
                  title="Cloud Sync Status"
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold border transition shrink-0 ${
                    syncStatus === "synced"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60"
                      : syncStatus === "syncing"
                      ? "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60"
                      : "bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800"
                  }`}
                >
                  {syncStatus === "synced" ? (
                    <Cloud className="h-2.5 w-2.5" />
                  ) : syncStatus === "syncing" ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <CloudOff className="h-2.5 w-2.5" />
                  )}
                  <span>
                    {syncStatus === "synced"
                      ? "Synced to Cloud"
                      : syncStatus === "syncing"
                      ? "Syncing"
                      : "Offline Mode"}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                {activeTab === "pantry"
                  ? "Smart Pantry"
                  : activeTab === "chef"
                  ? "Zero-Waste AI Chef"
                  : "Alerts & Restock"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetDemoData}
              title="Reset Demo Pantry"
              aria-label="Reset Demo Pantry"
              className="h-9 w-9 rounded-full border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="h-9 w-9 rounded-full border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotificationDrawerOpen(true)}
              aria-label="Open notifications"
              className="relative h-9 w-9 rounded-full border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadAlertsCount > 9 ? "9+" : unreadAlertsCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 px-4 pt-4 pb-24 overflow-y-auto">
          {!hydrated ? (
            <div className="space-y-3 animate-pulse">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="h-16 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900" />
                <div className="h-16 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900" />
                <div className="h-16 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900" />
              </div>
              <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900" />
              <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                {activeTab === "pantry" && <PantryView />}
                {activeTab === "chef" && <AiChefView />}
                {activeTab === "alerts" && <AlertsRestockView />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Bottom Navigation Bar */}
        <nav className="fixed bottom-0 inset-x-0 z-30 mx-auto max-w-md border-t border-[#EAEAEA] dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-4 items-end gap-1">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              if (tab.id === "scan") {
                return (
                  <div key="scan" className="flex flex-col items-center -mt-6">
                    <button
                      type="button"
                      onClick={openScanner}
                      aria-label="Open Hybrid AI Scanner"
                      className="h-14 w-14 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white shadow-lg shadow-emerald-600/35 ring-4 ring-[#FAFAFA] dark:ring-zinc-950 flex items-center justify-center transition"
                    >
                      <ScanLine className="h-6 w-6" />
                    </button>
                    <span className="mt-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      Scan
                    </span>
                  </div>
                );
              }

              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex flex-col items-center justify-center py-1 rounded-xl transition ${
                    active
                      ? "text-zinc-950 dark:text-white"
                      : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300"
                  }`}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                        {tab.badge > 9 ? "9+" : tab.badge}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 text-[10px] font-semibold">{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="nav-active-dot"
                      className="mt-0.5 h-1 w-4 rounded-full bg-emerald-500"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 inset-x-0 z-50 mx-auto max-w-xs px-4 pointer-events-none"
          >
            <div
              className={`rounded-2xl px-4 py-2.5 text-xs font-semibold text-center shadow-xl border ${
                toast.tone === "error"
                  ? "bg-red-600 text-white border-red-500"
                  : toast.tone === "warning"
                  ? "bg-amber-500 text-zinc-950 border-amber-400"
                  : "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-800 dark:border-zinc-200"
              }`}
            >
              {toast.message}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals & Drawers */}
      <ScannerModal />
      <ItemDetailSheet />
      <NotificationDrawer />
    </div>
  );
}
