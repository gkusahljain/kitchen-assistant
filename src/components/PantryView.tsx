"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion, PanInfo } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChefHat,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useKitchen } from "@/context/KitchenContext";
import {
  formatExpiryLabel,
  getFreshnessMeta,
  getFreshnessStatus,
  isLowStock,
  sortPantryByUrgency,
  STORAGE_LOCATIONS,
} from "@/lib/freshness";
import { FreshnessStatus, PantryItem, StorageLocation } from "@/types/kitchen";

type UrgencyFilter = "all" | FreshnessStatus;

const URGENCY_FILTERS: { id: UrgencyFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "critical", label: "Critical" },
  { id: "use_soon", label: "Use Soon" },
  { id: "fresh", label: "Fresh" },
  { id: "expired", label: "Expired" },
];

function PantryItemCard({ item }: { item: PantryItem }) {
  const { adjustItemQuantity, consumeItem, setSelectedItem } = useKitchen();
  const [dragOffset, setDragOffset] = useState(0);

  const status = getFreshnessStatus(item.expiryDate);
  const meta = getFreshnessMeta(status);
  const lowStock = isLowStock(item);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > 95) {
      consumeItem(item.id, "consumed");
    } else if (info.offset.x < -95) {
      consumeItem(item.id, status === "expired" ? "discarded" : "consumed");
    }
    setDragOffset(0);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className="relative overflow-hidden rounded-2xl"
    >
      {/* Swipe Underlay */}
      <div className="absolute inset-0 flex items-center justify-between px-5 rounded-2xl bg-zinc-100 dark:bg-zinc-800/80">
        <div
          className={`flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 transition-opacity ${
            dragOffset > 25 ? "opacity-100" : "opacity-30"
          }`}
        >
          <Check className="h-4 w-4" />
          Consume
        </div>
        <div
          className={`flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 transition-opacity ${
            dragOffset < -25 ? "opacity-100" : "opacity-30"
          }`}
        >
          {status === "expired" ? "Discard" : "Remove"}
          <Trash2 className="h-4 w-4" />
        </div>
      </div>

      {/* Foreground Card */}
      <motion.div
        drag="x"
        dragConstraints={{ left: -130, right: 130 }}
        dragElastic={0.25}
        dragSnapToOrigin
        onDrag={(_, info) => setDragOffset(info.offset.x)}
        onDragEnd={handleDragEnd}
        onClick={() => setSelectedItem(item)}
        className="relative z-10 flex items-center justify-between gap-3 rounded-2xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] cursor-pointer active:cursor-grabbing"
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Status Indicator Bar */}
          <div className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotColor}`} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 truncate">
                {item.name}
              </h4>
              {lowStock && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  Low Stock
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-zinc-500 dark:text-zinc-400">
              <span>{item.location}</span>
              <span>·</span>
              <span>{item.weightLabel || item.category}</span>
              {item.brand && (
                <>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline truncate max-w-[120px]">{item.brand}</span>
                </>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
              >
                {formatExpiryLabel(item.expiryDate)}
              </span>
              {item.isStaple && (
                <span className="text-[11px] text-zinc-400 dark:text-zinc-500">Staple</span>
              )}
            </div>
          </div>
        </div>

        {/* Quantity Stepper */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-col items-end gap-1 shrink-0"
        >
          <div className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-zinc-800/60 p-0.5">
            <button
              type="button"
              onClick={() => adjustItemQuantity(item.id, -1, "consumed")}
              aria-label={`Decrease ${item.name}`}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 active:scale-90 transition"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[26px] text-center text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => adjustItemQuantity(item.id, 1)}
              aria-label={`Increase ${item.name}`}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 active:scale-90 transition"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 pr-1">{item.unit}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function PantryView() {
  const {
    pantryItems,
    lowStockBanner,
    dismissLowStockBanner,
    setActiveTab,
    openScanner,
  } = useKitchen();

  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("all");
  const [locationFilter, setLocationFilter] = useState<"All" | StorageLocation>("All");

  const stats = useMemo(() => {
    const counts = { critical: 0, use_soon: 0, fresh: 0, expired: 0 };
    for (const item of pantryItems) {
      counts[getFreshnessStatus(item.expiryDate)] += 1;
    }
    return counts;
  }, [pantryItems]);

  const filteredItems = useMemo(() => {
    const sorted = sortPantryByUrgency(pantryItems);
    return sorted.filter((item) => {
      if (urgencyFilter !== "all" && getFreshnessStatus(item.expiryDate) !== urgencyFilter) {
        return false;
      }
      if (locationFilter !== "All" && item.location !== locationFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          item.name.toLowerCase().includes(q) ||
          (item.brand?.toLowerCase().includes(q) ?? false) ||
          item.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [pantryItems, urgencyFilter, locationFilter, search]);

  return (
    <div className="space-y-4 pb-6">
      {/* Low-Stock Proactive In-App Banner */}
      <AnimatePresence>
        {lowStockBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/40 p-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 truncate">
                  {lowStockBanner.title}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300/90 truncate">
                  Auto-added to Smart Restock List
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("alerts")}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 text-[11px] font-semibold transition"
              >
                Restock
                <ArrowRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={dismissLowStockBanner}
                aria-label="Dismiss banner"
                className="p-1 text-amber-600/70 hover:text-amber-900 dark:text-amber-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setUrgencyFilter(urgencyFilter === "critical" ? "all" : "critical")}
          className={`rounded-2xl border p-3 text-left transition ${
            urgencyFilter === "critical"
              ? "border-red-300 bg-red-50/80 dark:border-red-800 dark:bg-red-950/40"
              : "border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {stats.critical}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Expiring ≤3d
          </p>
        </button>

        <button
          type="button"
          onClick={() => setUrgencyFilter(urgencyFilter === "use_soon" ? "all" : "use_soon")}
          className={`rounded-2xl border p-3 text-left transition ${
            urgencyFilter === "use_soon"
              ? "border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/40"
              : "border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {stats.use_soon}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Use Soon 4–7d
          </p>
        </button>

        <button
          type="button"
          onClick={() => setUrgencyFilter(urgencyFilter === "fresh" ? "all" : "fresh")}
          className={`rounded-2xl border p-3 text-left transition ${
            urgencyFilter === "fresh"
              ? "border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40"
              : "border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {stats.fresh}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Fresh &gt;7d
          </p>
        </button>
      </div>

      {/* Zero-Waste Quick CTA if expiring items exist */}
      {stats.critical > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab("chef")}
          className="w-full rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-r from-emerald-50 to-teal-50/60 dark:from-emerald-950/40 dark:to-zinc-900 p-3.5 flex items-center justify-between gap-3 text-left group transition hover:border-emerald-300"
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ChefHat className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                Cook {stats.critical} critical item{stats.critical === 1 ? "" : "s"} before they spoil
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                AI Chef prioritizes expiring ingredients first
              </p>
            </div>
          </div>
          <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition shrink-0" />
        </button>
      )}

      {/* Search & Storage Filter */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search milk, spinach, brands..."
            className="w-full rounded-2xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-8 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value as "All" | StorageLocation)}
          aria-label="Filter by storage location"
          className="rounded-2xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        >
          <option value="All">All Spots</option>
          {STORAGE_LOCATIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* Urgency Filter Chips with layoutId */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {URGENCY_FILTERS.map((f) => {
          const active = urgencyFilter === f.id;
          const count =
            f.id === "all"
              ? pantryItems.length
              : stats[f.id as FreshnessStatus];
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setUrgencyFilter(f.id)}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? "text-white dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 bg-white dark:bg-zinc-900 border border-[#EAEAEA] dark:border-zinc-800"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="urgency-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-full bg-zinc-900 dark:bg-zinc-100"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {f.label}
                <span className="opacity-70 text-[10px] tabular-nums">{count}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Hint for swipe actions */}
      {filteredItems.length > 0 && (
        <p className="text-[11px] text-zinc-400 dark:text-zinc-500 px-1">
          Tip: Swipe right to consume, swipe left to remove, or tap an item to edit.
        </p>
      )}

      {/* Inventory List */}
      <div className="space-y-2.5">
        <AnimatePresence mode="popLayout">
          {filteredItems.map((item) => (
            <PantryItemCard key={item.id} item={item} />
          ))}
        </AnimatePresence>

        {filteredItems.length === 0 && (
          <div className="rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/50 p-8 text-center">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              No matching items found
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Scan a grocery package or adjust your filters.
            </p>
            <button
              type="button"
              onClick={openScanner}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-semibold transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Scan Item
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
