"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Barcode,
  Calendar,
  Check,
  Minus,
  Plus,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import {
  addDaysIso,
  formatExpiryLabel,
  getFreshnessMeta,
  getFreshnessStatus,
  PANTRY_CATEGORIES,
  STORAGE_LOCATIONS,
} from "@/lib/freshness";
import { PantryCategory, PantryItem, ScanResult, StorageLocation } from "@/types/kitchen";

interface ScanConfirmSheetProps {
  open: boolean;
  scanResult: ScanResult | null;
  onClose: () => void;
  onConfirm: (item: Omit<PantryItem, "id" | "addedAt" | "updatedAt">) => void;
}

export function ScanConfirmSheet({
  open,
  scanResult,
  onClose,
  onConfirm,
}: ScanConfirmSheetProps) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState<PantryCategory>("Pantry Staples");
  const [location, setLocation] = useState<StorageLocation>("Pantry");
  const [expiryDate, setExpiryDate] = useState(addDaysIso(7));
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("pack");
  const [weightLabel, setWeightLabel] = useState("");
  const [isStaple, setIsStaple] = useState(false);

  useEffect(() => {
    if (!scanResult) return;
    setName(scanResult.productName || "");
    setBrand(scanResult.brand || "");
    setCategory(scanResult.category || "Pantry Staples");
    setLocation(scanResult.location || "Pantry");
    setExpiryDate(scanResult.expiryDate || addDaysIso(7));
    setQuantity(scanResult.quantityValue || 1);
    setUnit(scanResult.unit || "pack");
    setWeightLabel(scanResult.weightLabel || "");
    setIsStaple(
      scanResult.category === "Dairy & Eggs" || scanResult.category === "Pantry Staples"
    );
  }, [scanResult]);

  const status = getFreshnessStatus(expiryDate);
  const meta = getFreshnessMeta(status);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onConfirm({
      name: name.trim(),
      brand: brand.trim() || undefined,
      category,
      location,
      barcode: scanResult?.barcode,
      imageUrl: scanResult?.imageUrl,
      quantity,
      unit: unit.trim() || "pack",
      weightLabel: weightLabel.trim() || undefined,
      minThreshold: isStaple ? 1 : 0,
      isStaple,
      expiryDate,
      manufactureDate: scanResult?.manufactureDate || undefined,
      dateType: scanResult?.dateType || "ESTIMATED",
      confidence: scanResult?.confidence,
    });
  };

  return (
    <AnimatePresence>
      {open && scanResult && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col overflow-y-auto p-5 gap-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {scanResult.imageUrl ? (
                    <img
                      src={scanResult.imageUrl}
                      alt={name}
                      className="h-12 w-12 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 bg-zinc-50 shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Sparkles className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                        {scanResult.source === "hybrid"
                          ? "Barcode + Vision AI"
                          : scanResult.source === "barcode"
                          ? "Open Food Facts"
                          : scanResult.source === "vision"
                          ? "Gemini Vision"
                          : "Manual Entry"}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {Math.round((scanResult.confidence || 0.85) * 100)}% match
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 truncate mt-0.5">
                      Confirm Pantry Item
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Raw OCR Badge */}
              {(scanResult.rawDateText || scanResult.barcode) && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {scanResult.barcode && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono">
                      <Barcode className="h-3.5 w-3.5 text-zinc-500" />
                      {scanResult.barcode}
                    </span>
                  )}
                  {scanResult.rawDateText && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                      <Tag className="h-3.5 w-3.5" />
                      Read: &ldquo;{scanResult.rawDateText}&rdquo;
                    </span>
                  )}
                </div>
              )}

              {/* Product Name & Brand */}
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Organic Baby Spinach"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                      Brand (optional)
                    </label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="e.g. Oatly"
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                      Weight / Size
                    </label>
                    <input
                      type="text"
                      value={weightLabel}
                      onChange={(e) => setWeightLabel(e.target.value)}
                      placeholder="e.g. 500g, 1L"
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>
              </div>

              {/* Expiry Date + Quick Override */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                    Expiry / Best Before
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
                    {formatExpiryLabel(expiryDate)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setExpiryDate(addDaysIso(3))}
                    className="px-2.5 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    +3d
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryDate(addDaysIso(7))}
                    className="px-2.5 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    +7d
                  </button>
                </div>
              </div>

              {/* Category, Location & Quantity Stepper */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PantryCategory)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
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
                    Storage
                  </label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value as StorageLocation)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {STORAGE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quantity Stepper + Staple Toggle */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 active:scale-95 transition"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 active:scale-95 transition"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    aria-label="Unit"
                    className="w-20 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-2.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  />
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isStaple}
                    onChange={(e) => setIsStaple(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Staple alert
                  </span>
                </label>
              </div>

              {/* One-Tap Confirm */}
              <button
                type="submit"
                className="w-full mt-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-semibold py-3.5 px-5 text-sm shadow-lg shadow-emerald-600/20 transition"
              >
                <Check className="h-4 w-4" />
                Add to Pantry
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
