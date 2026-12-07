"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  Check,
  History,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useKitchen } from "@/context/KitchenContext";
import {
  formatExpiryLabel,
  getFreshnessMeta,
  getFreshnessStatus,
  sortPantryByUrgency,
} from "@/lib/freshness";

export function AlertsRestockView() {
  const {
    pantryItems,
    restockItems,
    wasteLog,
    addRestockItem,
    toggleRestockChecked,
    removeRestockItem,
    clearCheckedRestock,
    setSelectedItem,
    pushPermission,
    requestPushPermission,
  } = useKitchen();

  const [subTab, setSubTab] = useState<"restock" | "timeline">("restock");
  const [newItemName, setNewItemName] = useState("");

  const timelineItems = useMemo(() => sortPantryByUrgency(pantryItems), [pantryItems]);

  const handleAddRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    addRestockItem(newItemName.trim());
    setNewItemName("");
  };

  const uncheckedCount = restockItems.filter((r) => !r.checked).length;
  const checkedCount = restockItems.length - uncheckedCount;

  return (
    <div className="space-y-4 pb-6">
      {/* Segmented Control */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-zinc-100 dark:bg-zinc-900 p-1 border border-[#EAEAEA] dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setSubTab("restock")}
          className={`relative rounded-xl py-2 text-xs font-semibold transition ${
            subTab === "restock"
              ? "text-zinc-900 dark:text-zinc-50"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {subTab === "restock" && (
            <motion.span
              layoutId="alerts-subtab"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="absolute inset-0 rounded-xl bg-white dark:bg-zinc-800 shadow-xs"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5" />
            Smart Restock ({uncheckedCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("timeline")}
          className={`relative rounded-xl py-2 text-xs font-semibold transition ${
            subTab === "timeline"
              ? "text-zinc-900 dark:text-zinc-50"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          {subTab === "timeline" && (
            <motion.span
              layoutId="alerts-subtab"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="absolute inset-0 rounded-xl bg-white dark:bg-zinc-800 shadow-xs"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5" />
            Expiry Timeline
          </span>
        </button>
      </div>

      {/* Push Notifications Card */}
      {pushPermission !== "granted" && pushPermission !== "unsupported" && (
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Enable Proactive Alerts
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                Get notified 48h before food expires or staples run low
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestPushPermission}
            className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-xs font-semibold transition"
          >
            Enable
          </button>
        </div>
      )}

      {subTab === "restock" ? (
        <div className="space-y-3">
          {/* Quick Add Restock Item */}
          <form onSubmit={handleAddRestock} className="flex items-center gap-2">
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Add grocery item to restock..."
              className="flex-1 rounded-2xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <button
              type="submit"
              className="h-10 w-10 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shrink-0 hover:opacity-90 transition"
              aria-label="Add to restock list"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {checkedCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearCheckedRestock}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                Clear {checkedCount} checked
              </button>
            </div>
          )}

          {/* Restock List */}
          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {restockItems.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => toggleRestockChecked(item.id)}
                    className="flex items-center gap-3 flex-1 text-left min-w-0"
                  >
                    <div
                      className={`h-5 w-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                        item.checked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-zinc-300 dark:border-zinc-700"
                      }`}
                    >
                      {item.checked && <Check className="h-3 w-3" />}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          item.checked
                            ? "line-through text-zinc-400 dark:text-zinc-500"
                            : "text-zinc-900 dark:text-zinc-50"
                        }`}
                      >
                        {item.name}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>{item.suggestedQuantity}</span>
                        <span>·</span>
                        <span
                          className={
                            item.reason === "out_of_stock"
                              ? "text-red-600 dark:text-red-400 font-medium"
                              : item.reason === "low_stock"
                              ? "text-amber-600 dark:text-amber-400 font-medium"
                              : ""
                          }
                        >
                          {item.reason === "out_of_stock"
                            ? "Out of stock"
                            : item.reason === "low_stock"
                            ? "Low staple stock"
                            : item.reason === "missing_recipe"
                            ? "Needed for recipe"
                            : "Manual"}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => removeRestockItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1.5 text-zinc-400 hover:text-red-500 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>

            {restockItems.length === 0 && (
              <div className="rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  All stocked up!
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Staples running low will appear here automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Chronological Expiry Timeline */}
          <div className="rounded-3xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Upcoming Expirations
            </h4>

            <div className="relative pl-4 border-l border-zinc-200 dark:border-zinc-800 space-y-3">
              {timelineItems.map((item) => {
                const status = getFreshnessStatus(item.expiryDate);
                const meta = getFreshnessMeta(status);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="w-full text-left relative flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition"
                  >
                    <span
                      className={`absolute -left-[21px] h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-zinc-900 ${meta.dotColor}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.location} · {item.quantity} {item.unit}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {formatExpiryLabel(item.expiryDate)}
                    </span>
                  </button>
                );
              })}

              {timelineItems.length === 0 && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 py-2">
                  <AlertCircle className="h-4 w-4" /> No pantry items tracked yet.
                </div>
              )}
            </div>
          </div>

          {/* Activity / Zero-Waste Log */}
          {wasteLog.length > 0 && (
            <div className="rounded-3xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <History className="h-3.5 w-3.5" />
                Recent Kitchen Activity
              </div>
              <div className="space-y-1.5">
                {wasteLog.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-zinc-100 dark:border-zinc-800/70"
                  >
                    <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                      {entry.itemName}
                    </span>
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        entry.action === "discarded"
                          ? "text-red-500"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {entry.action} ({entry.quantity} {entry.unit})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
