"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getDaysUntilExpiry, isLowStock } from "@/lib/freshness";
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  scheduleExpiryLocalNotifications,
} from "@/lib/notifications";
import {
  createInitialRestockItems,
  createSeedPantryItems,
  createSeedWasteLog,
} from "@/lib/seedData";
import {
  deleteCloudPantryItem,
  deleteCloudRestockItems,
  getOrCreateDeviceId,
  insertCloudWasteLog,
  isSupabaseConfigured,
  loadCloudSnapshot,
  loadPersistedState,
  pushFullSnapshotToCloud,
  saveLocalState,
  syncCloudAlerts,
  SyncStatus,
  upsertCloudPantryItem,
  upsertCloudRestockItem,
} from "@/lib/storage";
import {
  AlertNotification,
  AppTab,
  PantryCategory,
  PantryItem,
  RecipeSuggestion,
  RestockItem,
  WasteLogEntry,
} from "@/types/kitchen";

interface ToastPayload {
  id: string;
  message: string;
  tone: "success" | "warning" | "error" | "info";
}

interface KitchenContextValue {
  hydrated: boolean;
  deviceId: string;
  syncStatus: SyncStatus;
  cloudConfigured: boolean;
  triggerCloudSync: () => Promise<void>;

  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isScannerOpen: boolean;
  openScanner: () => void;
  closeScanner: () => void;
  isNotificationDrawerOpen: boolean;
  setNotificationDrawerOpen: (open: boolean) => void;
  selectedItem: PantryItem | null;
  setSelectedItem: (item: PantryItem | null) => void;

  pantryItems: PantryItem[];
  restockItems: RestockItem[];
  wasteLog: WasteLogEntry[];
  alerts: AlertNotification[];
  unreadAlertsCount: number;
  lowStockBanner: AlertNotification | null;
  dismissLowStockBanner: () => void;

  theme: "light" | "dark";
  toggleTheme: () => void;

  addPantryItem: (
    item: Omit<PantryItem, "id" | "addedAt" | "updatedAt">
  ) => PantryItem;
  updatePantryItem: (id: string, patch: Partial<PantryItem>) => void;
  adjustItemQuantity: (id: string, delta: number, actionLabel?: "consumed" | "cooked") => void;
  consumeItem: (id: string, action?: "consumed" | "cooked" | "discarded") => void;
  deletePantryItem: (id: string) => void;
  resetDemoData: () => void;

  addRestockItem: (name: string, category?: PantryCategory, suggestedQuantity?: string) => void;
  toggleRestockChecked: (id: string) => void;
  removeRestockItem: (id: string) => void;
  clearCheckedRestock: () => void;

  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;

  recipes: RecipeSuggestion[];
  setRecipes: React.Dispatch<React.SetStateAction<RecipeSuggestion[]>>;
  recipesLoading: boolean;
  setRecipesLoading: React.Dispatch<React.SetStateAction<boolean>>;
  markRecipeAsCooked: (recipeId: string) => void;

  toast: ToastPayload | null;
  showToast: (message: string, tone?: ToastPayload["tone"]) => void;

  pushPermission: NotificationPermission | "unsupported";
  requestPushPermission: () => Promise<void>;
}

const KitchenContext = createContext<KitchenContextValue | undefined>(undefined);

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function KitchenProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [deviceId, setDeviceId] = useState("ssr-device");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("offline");
  const cloudConfigured = isSupabaseConfigured();

  const [activeTab, setActiveTabState] = useState<AppTab>("pantry");
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isNotificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PantryItem | null>(null);

  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [restockItems, setRestockItems] = useState<RestockItem[]>([]);
  const [wasteLog, setWasteLog] = useState<WasteLogEntry[]>([]);
  const [readAlertIds, setReadAlertIds] = useState<string[]>([]);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [recipes, setRecipes] = useState<RecipeSuggestion[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | "unsupported">(
    "unsupported"
  );

  const deviceIdRef = useRef("ssr-device");
  deviceIdRef.current = deviceId;

  const showToast = useCallback(
    (message: string, tone: ToastPayload["tone"] = "success") => {
      const id = generateId("toast");
      setToast({ id, message, tone });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const runCloudTask = useCallback(async (task: (devId: string) => Promise<boolean>) => {
    if (!isSupabaseConfigured()) {
      setSyncStatus("offline");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    setSyncStatus("syncing");
    const ok = await task(deviceIdRef.current);
    setSyncStatus(ok ? "synced" : "offline");
  }, []);

  // Hydrate from local IndexedDB first for zero-latency UI, then sync with Supabase
  useEffect(() => {
    let mounted = true;
    (async () => {
      const devId = await getOrCreateDeviceId();
      if (!mounted) return;
      setDeviceId(devId);
      deviceIdRef.current = devId;

      const saved = await loadPersistedState();
      if (!mounted) return;

      let initialPantry: PantryItem[];
      let initialRestock: RestockItem[];
      let initialWaste: WasteLogEntry[];
      let initialReadIds: string[];
      let initialTheme: "light" | "dark";

      if (saved && saved.initialized) {
        initialPantry = saved.pantryItems;
        initialRestock = saved.restockItems ?? [];
        initialWaste = saved.wasteLog ?? [];
        initialReadIds = saved.readAlertIds ?? [];
        initialTheme = saved.theme ?? "light";
      } else {
        initialPantry = createSeedPantryItems();
        initialRestock = createInitialRestockItems(initialPantry);
        initialWaste = createSeedWasteLog();
        initialReadIds = [];
        const prefersDark =
          typeof window !== "undefined" &&
          window.matchMedia?.("(prefers-color-scheme: dark)").matches;
        initialTheme = prefersDark ? "dark" : "light";
      }

      setPantryItems(initialPantry);
      setRestockItems(initialRestock);
      setWasteLog(initialWaste);
      setReadAlertIds(initialReadIds);
      setTheme(initialTheme);

      const perm = await getNotificationPermissionState();
      if (mounted) setPushPermission(perm);
      setHydrated(true);

      // Two-way Supabase sync
      if (isSupabaseConfigured()) {
        setSyncStatus("syncing");
        const remote = await loadCloudSnapshot(devId);
        if (!mounted) return;

        if (remote.ok) {
          if (remote.hasRemoteData) {
            setPantryItems(remote.pantryItems);
            setRestockItems(remote.restockItems);
            setWasteLog(remote.wasteLog);
            setReadAlertIds(remote.readAlertIds);
          } else {
            await pushFullSnapshotToCloud(
              {
                pantryItems: initialPantry,
                restockItems: initialRestock,
                wasteLog: initialWaste,
                readAlertIds: initialReadIds,
                theme: initialTheme,
                initialized: true,
              },
              devId
            );
          }
          setSyncStatus("synced");
        } else {
          setSyncStatus("offline");
        }
      } else {
        setSyncStatus("offline");
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Sync theme to document root
  useEffect(() => {
    if (!hydrated || typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme, hydrated]);

  // Persist locally on every change (zero-latency offline cache)
  useEffect(() => {
    if (!hydrated) return;
    saveLocalState({
      pantryItems,
      restockItems,
      wasteLog,
      readAlertIds,
      theme,
      initialized: true,
    });
  }, [hydrated, pantryItems, restockItems, wasteLog, readAlertIds, theme]);

  const triggerCloudSync = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setSyncStatus("offline");
      showToast("Add Supabase keys in .env.local to enable cloud sync", "info");
      return;
    }
    setSyncStatus("syncing");
    const ok = await pushFullSnapshotToCloud(
      {
        pantryItems,
        restockItems,
        wasteLog,
        readAlertIds,
        theme,
        initialized: true,
      },
      deviceIdRef.current
    );
    setSyncStatus(ok ? "synced" : "offline");
    showToast(ok ? "Synced to Supabase Cloud" : "Offline — changes saved locally", ok ? "success" : "warning");
  }, [pantryItems, restockItems, wasteLog, readAlertIds, theme, showToast]);

  // Auto-resync when network reconnects
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const handleOnline = () => {
      if (isSupabaseConfigured()) {
        runCloudTask((devId) =>
          pushFullSnapshotToCloud(
            {
              pantryItems,
              restockItems,
              wasteLog,
              readAlertIds,
              theme,
              initialized: true,
            },
            devId
          )
        );
      }
    };
    const handleOffline = () => setSyncStatus("offline");
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [hydrated, pantryItems, restockItems, wasteLog, readAlertIds, theme, runCloudTask]);

  const setActiveTab = useCallback((tab: AppTab) => {
    if (tab === "scan") {
      setIsScannerOpen(true);
      return;
    }
    setActiveTabState(tab);
  }, []);

  const openScanner = useCallback(() => setIsScannerOpen(true), []);
  const closeScanner = useCallback(() => setIsScannerOpen(false), []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const ensureRestockForLowStock = useCallback(
    (item: PantryItem, newQty: number) => {
      const needsRestock =
        (item.isStaple && newQty <= Math.max(1, item.minThreshold)) ||
        (item.minThreshold > 0 && newQty <= item.minThreshold);

      if (!needsRestock) return;

      let syncedRestock: RestockItem | null = null;
      setRestockItems((prev) => {
        const existing = prev.find(
          (r) =>
            r.pantryItemId === item.id ||
            r.name.toLowerCase() === item.name.toLowerCase()
        );
        if (existing) {
          const updated: RestockItem = {
            ...existing,
            reason: newQty <= 0 ? "out_of_stock" : "low_stock",
            checked: false,
          };
          syncedRestock = updated;
          return prev.map((r) => (r.id === existing.id ? updated : r));
        }
        const next: RestockItem = {
          id: generateId("restock"),
          name: item.name,
          category: item.category,
          pantryItemId: item.id,
          reason: newQty <= 0 ? "out_of_stock" : "low_stock",
          suggestedQuantity: item.weightLabel || `1 ${item.unit}`,
          checked: false,
          addedAt: new Date().toISOString(),
        };
        syncedRestock = next;
        return [next, ...prev];
      });

      setTimeout(() => {
        if (syncedRestock) {
          const target = syncedRestock;
          runCloudTask((devId) => upsertCloudRestockItem(target, devId));
        }
      }, 0);
    },
    [runCloudTask]
  );

  const addPantryItem = useCallback(
    (itemInput: Omit<PantryItem, "id" | "addedAt" | "updatedAt">): PantryItem => {
      const nowIso = new Date().toISOString();
      const newItem: PantryItem = {
        ...itemInput,
        id: generateId("item"),
        addedAt: nowIso,
        updatedAt: nowIso,
      };
      setPantryItems((prev) => [newItem, ...prev]);
      ensureRestockForLowStock(newItem, newItem.quantity);
      runCloudTask((devId) => upsertCloudPantryItem(newItem, devId));
      showToast(`Added ${newItem.name} to Pantry`, "success");
      return newItem;
    },
    [ensureRestockForLowStock, runCloudTask, showToast]
  );

  const updatePantryItem = useCallback(
    (id: string, patch: Partial<PantryItem>) => {
      let updatedSnapshot: PantryItem | null = null;
      setPantryItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = { ...item, ...patch, updatedAt: new Date().toISOString() };
          updatedSnapshot = updated;
          ensureRestockForLowStock(updated, updated.quantity);
          return updated;
        })
      );
      setSelectedItem((prev) =>
        prev?.id === id ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : prev
      );
      setTimeout(() => {
        if (updatedSnapshot) {
          const itemToSync = updatedSnapshot;
          runCloudTask((devId) => upsertCloudPantryItem(itemToSync, devId));
        }
      }, 0);
    },
    [ensureRestockForLowStock, runCloudTask]
  );

  const consumeItem = useCallback(
    (id: string, action: "consumed" | "cooked" | "discarded" = "consumed") => {
      let logEntry: WasteLogEntry | null = null;
      let foundTarget: PantryItem | null = null;

      setPantryItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        foundTarget = target;

        logEntry = {
          id: generateId("log"),
          itemName: target.name,
          action,
          quantity: target.quantity,
          unit: target.unit,
          timestamp: new Date().toISOString(),
        };

        setWasteLog((log) => (logEntry ? [logEntry, ...log] : log));

        if (target.isStaple || target.minThreshold > 0) {
          ensureRestockForLowStock(target, 0);
          showToast(`${target.name} out of stock — added to Restock List`, "warning");
        } else if (action === "discarded") {
          showToast(`Logged ${target.name} as discarded`, "info");
        } else {
          showToast(`Marked ${target.name} as ${action}`, "success");
        }

        return prev.filter((i) => i.id !== id);
      });

      setSelectedItem((prev) => (prev?.id === id ? null : prev));

      setTimeout(() => {
        if (foundTarget) {
          runCloudTask(async (devId) => {
            const delOk = await deleteCloudPantryItem(id, devId);
            if (logEntry) {
              await insertCloudWasteLog(logEntry, devId);
            }
            return delOk;
          });
        }
      }, 0);
    },
    [ensureRestockForLowStock, runCloudTask, showToast]
  );

  const adjustItemQuantity = useCallback(
    (id: string, delta: number, actionLabel: "consumed" | "cooked" = "consumed") => {
      let removed = false;
      let updatedItem: PantryItem | null = null;
      let logEntry: WasteLogEntry | null = null;

      setPantryItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        const nextQty = Math.max(0, target.quantity + delta);

        if (nextQty === 0) {
          removed = true;
          logEntry = {
            id: generateId("log"),
            itemName: target.name,
            action: actionLabel,
            quantity: target.quantity,
            unit: target.unit,
            timestamp: new Date().toISOString(),
          };
          setWasteLog((log) => (logEntry ? [logEntry, ...log] : log));

          if (target.isStaple || target.minThreshold > 0) {
            ensureRestockForLowStock(target, 0);
            showToast(`${target.name} ran out — added to Restock List`, "warning");
          } else {
            showToast(`Finished ${target.name}`, "success");
          }
          setSelectedItem((curr) => (curr?.id === id ? null : curr));
          return prev.filter((i) => i.id !== id);
        }

        const updated: PantryItem = {
          ...target,
          quantity: nextQty,
          updatedAt: new Date().toISOString(),
        };
        updatedItem = updated;

        if (delta < 0) {
          ensureRestockForLowStock(updated, nextQty);
          if (isLowStock(updated)) {
            showToast(`${updated.name} is running low — added to Restock`, "warning");
          }
        }

        setSelectedItem((curr) => (curr?.id === id ? updated : curr));
        return prev.map((i) => (i.id === id ? updated : i));
      });

      setTimeout(() => {
        if (removed) {
          runCloudTask(async (devId) => {
            const ok = await deleteCloudPantryItem(id, devId);
            if (logEntry) await insertCloudWasteLog(logEntry, devId);
            return ok;
          });
        } else if (updatedItem) {
          const itemToSync = updatedItem;
          runCloudTask((devId) => upsertCloudPantryItem(itemToSync, devId));
        }
      }, 0);
    },
    [ensureRestockForLowStock, runCloudTask, showToast]
  );

  const deletePantryItem = useCallback(
    (id: string) => {
      setPantryItems((prev) => prev.filter((i) => i.id !== id));
      setSelectedItem((curr) => (curr?.id === id ? null : curr));
      runCloudTask((devId) => deleteCloudPantryItem(id, devId));
      showToast("Removed from Pantry", "info");
    },
    [runCloudTask, showToast]
  );

  const resetDemoData = useCallback(() => {
    const seeded = createSeedPantryItems();
    const initialRestock = createInitialRestockItems(seeded);
    const initialWaste = createSeedWasteLog();
    setPantryItems(seeded);
    setRestockItems(initialRestock);
    setWasteLog(initialWaste);
    setReadAlertIds([]);
    setDismissedBannerId(null);
    setRecipes([]);

    runCloudTask((devId) =>
      pushFullSnapshotToCloud(
        {
          pantryItems: seeded,
          restockItems: initialRestock,
          wasteLog: initialWaste,
          readAlertIds: [],
          theme,
          initialized: true,
        },
        devId
      )
    );
    showToast("Demo pantry restored", "info");
  }, [runCloudTask, showToast, theme]);

  const addRestockItem = useCallback(
    (
      name: string,
      category: PantryCategory = "Pantry Staples",
      suggestedQuantity = "1 pack"
    ) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newItem: RestockItem = {
        id: generateId("restock"),
        name: trimmed,
        category,
        reason: "manual",
        suggestedQuantity,
        checked: false,
        addedAt: new Date().toISOString(),
      };
      setRestockItems((prev) => [newItem, ...prev]);
      runCloudTask((devId) => upsertCloudRestockItem(newItem, devId));
      showToast(`Added ${trimmed} to Restock List`, "success");
    },
    [runCloudTask, showToast]
  );

  const toggleRestockChecked = useCallback(
    (id: string) => {
      let updated: RestockItem | null = null;
      setRestockItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          updated = { ...item, checked: !item.checked };
          return updated;
        })
      );
      setTimeout(() => {
        if (updated) {
          const itemToSync = updated;
          runCloudTask((devId) => upsertCloudRestockItem(itemToSync, devId));
        }
      }, 0);
    },
    [runCloudTask]
  );

  const removeRestockItem = useCallback(
    (id: string) => {
      setRestockItems((prev) => prev.filter((item) => item.id !== id));
      runCloudTask((devId) => deleteCloudRestockItems([id], devId));
    },
    [runCloudTask]
  );

  const clearCheckedRestock = useCallback(() => {
    const checkedIds = restockItems.filter((r) => r.checked).map((r) => r.id);
    setRestockItems((prev) => prev.filter((item) => !item.checked));
    if (checkedIds.length > 0) {
      runCloudTask((devId) => deleteCloudRestockItems(checkedIds, devId));
    }
    showToast("Cleared checked items", "info");
  }, [restockItems, runCloudTask, showToast]);

  const alerts: AlertNotification[] = useMemo(() => {
    const generated: AlertNotification[] = [];
    const nowIso = new Date().toISOString();

    for (const item of pantryItems) {
      const days = getDaysUntilExpiry(item.expiryDate);
      if (days < 0) {
        const id = `alert-expired-${item.id}`;
        generated.push({
          id,
          type: "expired",
          severity: "critical",
          title: `${item.name} has expired`,
          message: `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago. Inspect or discard.`,
          pantryItemId: item.id,
          createdAt: nowIso,
          read: readAlertIds.includes(id),
        });
      } else if (days <= 2) {
        const id = `alert-exp48-${item.id}`;
        const timing = days === 0 ? "today" : days === 1 ? "tomorrow" : "in 2 days";
        generated.push({
          id,
          type: "expiring_48h",
          severity: "critical",
          title: `Use ${item.name} ${timing}`,
          message: `${item.weightLabel || `${item.quantity} ${item.unit}`} in ${item.location} expires ${timing}. Ask AI Chef for a recipe!`,
          pantryItemId: item.id,
          createdAt: nowIso,
          read: readAlertIds.includes(id),
        });
      }

      if (isLowStock(item)) {
        const id = `alert-low-${item.id}`;
        generated.push({
          id,
          type: item.quantity <= 0 ? "out_of_stock" : "low_stock",
          severity: item.quantity <= 0 ? "critical" : "warning",
          title:
            item.quantity <= 0
              ? `${item.name} is out of stock`
              : `${item.name} is running low`,
          message: `Only ${item.quantity} ${item.unit} left (threshold: ${Math.max(1, item.minThreshold)}). Queued in Smart Restock.`,
          pantryItemId: item.id,
          createdAt: nowIso,
          read: readAlertIds.includes(id),
        });
      }
    }

    for (const r of restockItems) {
      if (
        r.reason === "out_of_stock" &&
        !r.checked &&
        !pantryItems.some((p) => p.id === r.pantryItemId)
      ) {
        const id = `alert-oos-${r.id}`;
        generated.push({
          id,
          type: "out_of_stock",
          severity: "warning",
          title: `Restock ${r.name}`,
          message: `Ran out of this staple. Added ${r.suggestedQuantity} to your shopping list.`,
          pantryItemId: r.pantryItemId,
          createdAt: r.addedAt,
          read: readAlertIds.includes(id),
        });
      }
    }

    return generated.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === "critical" ? -1 : 1;
      return Number(a.read) - Number(b.read);
    });
  }, [pantryItems, restockItems, readAlertIds]);

  // Schedule native local notifications when permission is granted
  useEffect(() => {
    if (!hydrated || pushPermission !== "granted") return;
    scheduleExpiryLocalNotifications(alerts);
  }, [hydrated, pushPermission, alerts]);

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !a.read).length,
    [alerts]
  );

  const lowStockBanner = useMemo(() => {
    const candidate = alerts.find(
      (a) => (a.type === "low_stock" || a.type === "out_of_stock") && !a.read
    );
    if (!candidate || candidate.id === dismissedBannerId) return null;
    return candidate;
  }, [alerts, dismissedBannerId]);

  const dismissLowStockBanner = useCallback(() => {
    if (lowStockBanner) {
      setDismissedBannerId(lowStockBanner.id);
    }
  }, [lowStockBanner]);

  const markAlertRead = useCallback(
    (id: string) => {
      setReadAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      const updatedAlerts = alerts.map((a) => (a.id === id ? { ...a, read: true } : a));
      runCloudTask((devId) => syncCloudAlerts(updatedAlerts, devId));
    },
    [alerts, runCloudTask]
  );

  const markAllAlertsRead = useCallback(() => {
    setReadAlertIds(alerts.map((a) => a.id));
    const updatedAlerts = alerts.map((a) => ({ ...a, read: true }));
    runCloudTask((devId) => syncCloudAlerts(updatedAlerts, devId));
  }, [alerts, runCloudTask]);

  const markRecipeAsCooked = useCallback(
    (recipeId: string) => {
      const targetRecipe = recipes.find((r) => r.id === recipeId);
      if (!targetRecipe || targetRecipe.cooked) return;

      let deductedCount = 0;
      for (const ing of targetRecipe.ingredients) {
        if (!ing.inPantry) continue;
        const matched =
          pantryItems.find((p) => p.id === ing.pantryItemId) ||
          pantryItems.find(
            (p) =>
              p.name.toLowerCase().includes(ing.name.toLowerCase()) ||
              ing.name.toLowerCase().includes(p.name.toLowerCase())
          );

        if (matched) {
          deductedCount += 1;
          const amountToDeduct = Math.max(1, Math.round(ing.deductQuantity ?? 1));
          adjustItemQuantity(matched.id, -amountToDeduct, "cooked");
        }
      }

      setRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, cooked: true } : r))
      );

      showToast(
        deductedCount > 0
          ? `Cooked ${targetRecipe.title}! Deducted ${deductedCount} ingredient${deductedCount === 1 ? "" : "s"}.`
          : `Marked ${targetRecipe.title} as cooked!`,
        "success"
      );
    },
    [recipes, pantryItems, adjustItemQuantity, showToast]
  );

  const requestPushPermission = useCallback(async () => {
    const result = await requestNotificationPermission();
    setPushPermission(result);
    if (result === "granted") {
      showToast("Alerts enabled for 48h expiry & low stock", "success");
      await scheduleExpiryLocalNotifications(alerts);
    } else if (result === "unsupported") {
      showToast("Notifications are not supported on this device", "warning");
    } else {
      showToast("Notification permission not granted", "info");
    }
  }, [alerts, showToast]);

  return (
    <KitchenContext.Provider
      value={{
        hydrated,
        deviceId,
        syncStatus,
        cloudConfigured,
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
        pantryItems,
        restockItems,
        wasteLog,
        alerts,
        unreadAlertsCount,
        lowStockBanner,
        dismissLowStockBanner,
        theme,
        toggleTheme,
        addPantryItem,
        updatePantryItem,
        adjustItemQuantity,
        consumeItem,
        deletePantryItem,
        resetDemoData,
        addRestockItem,
        toggleRestockChecked,
        removeRestockItem,
        clearCheckedRestock,
        markAlertRead,
        markAllAlertsRead,
        recipes,
        setRecipes,
        recipesLoading,
        setRecipesLoading,
        markRecipeAsCooked,
        toast,
        showToast,
        pushPermission,
        requestPushPermission,
      }}
    >
      {children}
    </KitchenContext.Provider>
  );
}

export function useKitchen() {
  const ctx = useContext(KitchenContext);
  if (!ctx) {
    throw new Error("useKitchen must be used within a KitchenProvider");
  }
  return ctx;
}
