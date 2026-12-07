import { FreshnessStatus, PantryCategory, PantryItem, StorageLocation } from "@/types/kitchen";

export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysIso(days: number, from: Date = new Date()): string {
  const copy = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return toLocalIsoDate(copy);
}

/**
 * Computes exact calendar day difference between today (local midnight) and YYYY-MM-DD expiryDate.
 */
export function getDaysUntilExpiry(expiryDate: string, now: Date = new Date()): number {
  const parts = expiryDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return 999;
  }
  const [y, m, d] = parts;
  const target = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function getFreshnessStatus(expiryDate: string, now: Date = new Date()): FreshnessStatus {
  const days = getDaysUntilExpiry(expiryDate, now);
  if (days < 0) return "expired";
  if (days <= 3) return "critical";
  if (days <= 7) return "use_soon";
  return "fresh";
}

export function formatExpiryLabel(expiryDate: string, now: Date = new Date()): string {
  const days = getDaysUntilExpiry(expiryDate, now);
  if (days < -1) return `Expired ${Math.abs(days)}d ago`;
  if (days === -1) return "Expired yesterday";
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  if (days <= 7) return `In ${days} days`;
  if (days <= 30) return `In ${days}d`;
  const parts = expiryDate.split("-").map(Number);
  if (parts.length === 3) {
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
  }
  return expiryDate;
}

export function getFreshnessMeta(status: FreshnessStatus) {
  switch (status) {
    case "critical":
      return {
        label: "Critical",
        dotColor: "bg-red-500",
        badgeClass:
          "bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
        ringClass: "ring-red-500/20",
        priority: 0,
      };
    case "expired":
      return {
        label: "Expired",
        dotColor: "bg-zinc-800 dark:bg-zinc-400",
        badgeClass:
          "bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800/80 dark:text-zinc-200 dark:border-zinc-700",
        ringClass: "ring-zinc-500/20",
        priority: 1,
      };
    case "use_soon":
      return {
        label: "Use Soon",
        dotColor: "bg-amber-500",
        badgeClass:
          "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
        ringClass: "ring-amber-500/20",
        priority: 2,
      };
    case "fresh":
      return {
        label: "Fresh",
        dotColor: "bg-emerald-500",
        badgeClass:
          "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
        ringClass: "ring-emerald-500/20",
        priority: 3,
      };
  }
}

export function sortPantryByUrgency(items: PantryItem[], now: Date = new Date()): PantryItem[] {
  return [...items].sort((a, b) => {
    const da = getDaysUntilExpiry(a.expiryDate, now);
    const db = getDaysUntilExpiry(b.expiryDate, now);
    const sa = getFreshnessStatus(a.expiryDate, now);
    const sb = getFreshnessStatus(b.expiryDate, now);
    const pa = getFreshnessMeta(sa).priority;
    const pb = getFreshnessMeta(sb).priority;
    if (pa !== pb) return pa - pb;
    if (da !== db) return da - db;
    return a.name.localeCompare(b.name);
  });
}

export function isLowStock(item: PantryItem): boolean {
  if (item.quantity <= 0) return true;
  if (item.isStaple && item.quantity <= Math.max(1, item.minThreshold)) return true;
  if (item.minThreshold > 0 && item.quantity <= item.minThreshold) return true;
  return false;
}

export function inferDefaultLocation(category: PantryCategory): StorageLocation {
  switch (category) {
    case "Dairy & Eggs":
    case "Meat & Seafood":
    case "Produce":
    case "Beverages":
      return "Fridge";
    case "Frozen":
      return "Freezer";
    case "Bakery":
      return "Counter";
    default:
      return "Pantry";
  }
}

export function inferDefaultShelfLifeDays(category: PantryCategory): number {
  switch (category) {
    case "Meat & Seafood":
      return 3;
    case "Bakery":
      return 4;
    case "Produce":
      return 6;
    case "Dairy & Eggs":
      return 7;
    case "Beverages":
      return 21;
    case "Frozen":
      return 90;
    case "Condiments & Sauces":
      return 60;
    case "Snacks":
      return 45;
    case "Pantry Staples":
    default:
      return 120;
  }
}

export const PANTRY_CATEGORIES: PantryCategory[] = [
  "Produce",
  "Dairy & Eggs",
  "Meat & Seafood",
  "Bakery",
  "Pantry Staples",
  "Beverages",
  "Frozen",
  "Condiments & Sauces",
  "Snacks",
];

export const STORAGE_LOCATIONS: StorageLocation[] = ["Fridge", "Pantry", "Freezer", "Counter"];
