"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Check,
  MapPin,
  Minus,
  Package,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useKitchen } from "@/context/KitchenContext";
import {
  formatExpiryLabel,
  getFreshnessMeta,
  getFreshnessStatus,
  PANTRY_CATEGORIES,
  STORAGE_LOCATIONS,
} from "@/lib/freshness";
import { PantryCategory, StorageLocation } from "@/types/kitchen";

export function ItemDetailSheet() {
  const {
    selectedItem,
    setSelectedItem,
    updatePantryItem,
    consumeItem,
    deletePantryItem,
    showToast,
  } = useKitchen();

  const [name, setName] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [minThreshold, setMinThreshold] = useState(0);
  const [isStaple, setIsStaple] = useState(false);
  const [category, setCategory] = useState<PantryCategory>("Pantry Staples");
  const [location, setLocation] = useState<StorageLocation>("Pantry");

  useEffect(() => {
    if (!selectedItem) return;
    setName(selectedItem.name);
    setExpiryDate(selectedItem.expiryDate);
    setQuantity(selectedItem.quantity);
    setMinThreshold(selectedItem.minThreshold);
    setIsStaple(selectedItem.isStaple);
    setCategory(selectedItem.category);
    setLocation(selectedItem.location);
  }, [selectedItem]);

  if (!selectedItem) return null;

  const status = getFreshnessStatus(expiryDate || selectedItem.expiryDate);
  const meta = getFreshnessMeta(status);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updatePantryItem(selectedItem.id, {
      name: name.trim() || selectedItem.name,
      expiryDate,
      quantity,
      minThreshold: isStaple ? Math.max(1, minThreshold) : minThreshold,
      isStaple,
      category,
      location,
    });
    showToast(`Updated ${name.trim() || selectedItem.name}`, "success");
    setSelectedItem(null);
  };

  return (
    <AnimatePresence>
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
                    {meta.label} · {formatExpiryLabel(expiryDate)}
                  </span>
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 mt-1.5">
                    {selectedItem.name}
                  </h3>
                  {selectedItem.brand && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {selectedItem.brand} {selectedItem.weightLabel ? `· ${selectedItem.weightLabel}` : ""}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Item Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    <Calendar className="h-3.5 w-3.5" /> Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    <MapPin className="h-3.5 w-3.5" /> Storage
                  </label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value as StorageLocation)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {STORAGE_LOCATIONS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    <Package className="h-3.5 w-3.5" /> Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PantryCategory)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {PANTRY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Quantity ({selectedItem.unit})
                  </label>
                  <div className="inline-flex w-full items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                      className="h-8 w-9 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-zinc-700"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="text-sm font-bold tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="h-8 w-9 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-zinc-700"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Low-stock threshold & Staple config */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3.5 flex items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isStaple}
                    onChange={(e) => {
                      setIsStaple(e.target.checked);
                      if (e.target.checked && minThreshold === 0) setMinThreshold(1);
                    }}
                    className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                      Kitchen Staple
                    </span>
                    <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                      Auto-add to Restock List at threshold
                    </span>
                  </div>
                </label>

                {isStaple && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500">Min:</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={Math.max(1, minThreshold)}
                      onChange={(e) => setMinThreshold(Math.max(1, Number(e.target.value) || 1))}
                      className="w-14 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs font-semibold text-center"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => consumeItem(selectedItem.id, status === "expired" ? "discarded" : "consumed")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition"
                >
                  <Check className="h-4 w-4 text-emerald-500" />
                  {status === "expired" ? "Log Discarded" : "Consumed"}
                </button>
                <button
                  type="button"
                  onClick={() => deletePantryItem(selectedItem.id)}
                  className="p-3 rounded-2xl border border-red-200/80 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                  aria-label="Delete item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-semibold py-3 px-4 text-sm hover:opacity-90 transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
