import { Preferences } from "@capacitor/preferences";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  AlertNotification,
  PantryCategory,
  PantryItem,
  RestockItem,
  StorageLocation,
  WasteLogEntry,
} from "@/types/kitchen";

const DB_NAME = "ctrl_kitchen_db";
const DB_VERSION = 1;
const STORE_NAME = "app_state";
const LS_PREFIX = "ctrl_kitchen_v2_";
const DEVICE_ID_KEY = "ctrl_kitchen_device_id";

export type SyncStatus = "synced" | "syncing" | "offline";

export interface PersistedKitchenState {
  pantryItems: PantryItem[];
  restockItems: RestockItem[];
  wasteLog: WasteLogEntry[];
  readAlertIds: string[];
  theme: "light" | "dark";
  initialized: boolean;
}

let cachedClient: SupabaseClient | null = null;
let cachedDeviceIdForClient: string | null = null;

function getSupabaseAnonOrPublishableKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && getSupabaseAnonOrPublishableKey()
  );
}

export async function getOrCreateDeviceId(): Promise<string> {
  if (typeof window === "undefined") return "ssr-device";

  try {
    const pref = await Preferences.get({ key: DEVICE_ID_KEY });
    if (pref.value) {
      window.localStorage.setItem(DEVICE_ID_KEY, pref.value);
      return pref.value;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) {
      await Preferences.set({ key: DEVICE_ID_KEY, value: existing }).catch(() => {});
      return existing;
    }
  } catch {
    // Ignore localStorage error
  }

  const newId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? `dev-${crypto.randomUUID()}`
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    window.localStorage.setItem(DEVICE_ID_KEY, newId);
  } catch {
    // Ignore
  }
  await Preferences.set({ key: DEVICE_ID_KEY, value: newId }).catch(() => {});
  return newId;
}

export function getSupabaseClient(deviceId?: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = getSupabaseAnonOrPublishableKey();
  if (!url || !key) return null;

  const effectiveDevice = deviceId || "default-device";
  if (cachedClient && cachedDeviceIdForClient === effectiveDevice) {
    return cachedClient;
  }

  cachedDeviceIdForClient = effectiveDevice;
  cachedClient = createClient(url, key, {
    global: {
      headers: {
        "x-device-id": effectiveDevice,
      },
    },
  });
  return cachedClient;
}

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPersistedState(): Promise<PersistedKitchenState | null> {
  if (typeof window === "undefined") return null;

  try {
    const db = await openIDB();
    const result = await new Promise<PersistedKitchenState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get("kitchen_state");
      req.onsuccess = () => resolve((req.result as PersistedKitchenState) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (result) return result;
  } catch {
    // Fallback to LocalStorage below
  }

  try {
    const raw = window.localStorage.getItem(`${LS_PREFIX}state`);
    if (raw) {
      return JSON.parse(raw) as PersistedKitchenState;
    }
  } catch {
    // Ignore storage parse error
  }
  return null;
}

export async function saveLocalState(state: PersistedKitchenState): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(`${LS_PREFIX}state`, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }

  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, "kitchen_state");
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // LocalStorage fallback already saved
  }
}

async function getActiveUserId(sb: SupabaseClient): Promise<string | null> {
  try {
    const { data } = await sb.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

function mapCloudPantryRow(row: Record<string, unknown>): PantryItem {
  return {
    id: String(row.id),
    name: String(row.name),
    brand: row.brand ? String(row.brand) : undefined,
    category: (row.category as PantryCategory) || "Pantry Staples",
    location: (row.location as StorageLocation) || "Pantry",
    barcode: row.barcode ? String(row.barcode) : undefined,
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    quantity: Number(row.quantity ?? 1),
    unit: String(row.unit || "pack"),
    weightLabel: row.weight_label ? String(row.weight_label) : undefined,
    minThreshold: Number(row.min_threshold ?? 0),
    isStaple: Boolean(row.is_staple),
    expiryDate: String(row.expiry_date),
    manufactureDate: row.mfg_date ? String(row.mfg_date) : undefined,
    dateType: (row.date_type as PantryItem["dateType"]) || "ESTIMATED",
    confidence: row.confidence != null ? Number(row.confidence) : undefined,
    addedAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function toCloudPantryRow(
  item: PantryItem,
  deviceId: string,
  userId: string | null
) {
  return {
    id: item.id,
    user_id: userId,
    device_id: deviceId,
    name: item.name,
    brand: item.brand ?? null,
    category: item.category,
    barcode: item.barcode ?? null,
    quantity: item.quantity,
    unit: item.unit,
    weight_label: item.weightLabel ?? null,
    min_threshold: item.minThreshold,
    is_staple: item.isStaple,
    location: item.location,
    expiry_date: item.expiryDate,
    mfg_date: item.manufactureDate ?? null,
    date_type: item.dateType ?? "ESTIMATED",
    confidence: item.confidence ?? null,
    image_url: item.imageUrl ?? null,
    created_at: item.addedAt,
    updated_at: item.updatedAt,
  };
}

export async function loadCloudSnapshot(deviceId: string): Promise<{
  ok: boolean;
  hasRemoteData: boolean;
  pantryItems: PantryItem[];
  restockItems: RestockItem[];
  wasteLog: WasteLogEntry[];
  readAlertIds: string[];
}> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) {
    return {
      ok: false,
      hasRemoteData: false,
      pantryItems: [],
      restockItems: [],
      wasteLog: [],
      readAlertIds: [],
    };
  }

  try {
    const userId = await getActiveUserId(sb);
    if (userId) {
      await sb.rpc("claim_device_data", { p_device_id: deviceId });
    }

    const [pantryRes, restockRes, alertsRes, wasteRes] = await Promise.all([
      sb.from("pantry_items").select("*").order("expiry_date", { ascending: true }),
      sb.from("restock_items").select("*").order("created_at", { ascending: false }),
      sb.from("alert_notifications").select("id, is_read"),
      sb.from("waste_logs").select("*").order("logged_at", { ascending: false }).limit(50),
    ]);

    if (pantryRes.error || restockRes.error || alertsRes.error || wasteRes.error) {
      return {
        ok: false,
        hasRemoteData: false,
        pantryItems: [],
        restockItems: [],
        wasteLog: [],
        readAlertIds: [],
      };
    }

    const pantryItems = (pantryRes.data || []).map((r) =>
      mapCloudPantryRow(r as Record<string, unknown>)
    );

    const restockItems: RestockItem[] = (restockRes.data || []).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: (r.category as PantryCategory) || "Pantry Staples",
      pantryItemId: r.source_item_id ? String(r.source_item_id) : undefined,
      reason: (r.reason as RestockItem["reason"]) || "low_stock",
      suggestedQuantity: String(r.quantity_needed || "1 pack"),
      checked: Boolean(r.is_purchased),
      addedAt: String(r.created_at || new Date().toISOString()),
    }));

    const wasteLog: WasteLogEntry[] = (wasteRes.data || []).map((w) => ({
      id: String(w.id),
      itemName: String(w.item_name),
      action: (w.reason as WasteLogEntry["action"]) || "consumed",
      quantity: Number(w.quantity ?? 1),
      unit: String(w.unit || "pack"),
      timestamp: String(w.logged_at || new Date().toISOString()),
    }));

    const readAlertIds = (alertsRes.data || [])
      .filter((a) => a.is_read)
      .map((a) => String(a.id));

    const hasRemoteData =
      pantryItems.length > 0 || restockItems.length > 0 || wasteLog.length > 0;

    return {
      ok: true,
      hasRemoteData,
      pantryItems,
      restockItems,
      wasteLog,
      readAlertIds,
    };
  } catch {
    return {
      ok: false,
      hasRemoteData: false,
      pantryItems: [],
      restockItems: [],
      wasteLog: [],
      readAlertIds: [],
    };
  }
}

export async function pushFullSnapshotToCloud(
  state: PersistedKitchenState,
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) return false;

  try {
    const userId = await getActiveUserId(sb);
    if (state.pantryItems.length > 0) {
      const { error } = await sb
        .from("pantry_items")
        .upsert(
          state.pantryItems.map((i) => toCloudPantryRow(i, deviceId, userId)),
          { onConflict: "id" }
        );
      if (error) return false;
    }

    if (state.restockItems.length > 0) {
      await sb.from("restock_items").upsert(
        state.restockItems.map((r) => ({
          id: r.id,
          user_id: userId,
          device_id: deviceId,
          name: r.name,
          category: r.category,
          quantity_needed: r.suggestedQuantity,
          reason: r.reason,
          is_purchased: r.checked,
          source_item_id: r.pantryItemId ?? null,
          created_at: r.addedAt,
        })),
        { onConflict: "id" }
      );
    }

    if (state.wasteLog.length > 0) {
      await sb.from("waste_logs").upsert(
        state.wasteLog.map((w) => ({
          id: w.id,
          user_id: userId,
          device_id: deviceId,
          item_name: w.itemName,
          quantity: w.quantity,
          unit: w.unit,
          reason: w.action,
          logged_at: w.timestamp,
        })),
        { onConflict: "id" }
      );
    }

    return true;
  } catch {
    return false;
  }
}

export async function upsertCloudPantryItem(
  item: PantryItem,
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) return false;
  try {
    const userId = await getActiveUserId(sb);
    const { error } = await sb
      .from("pantry_items")
      .upsert(toCloudPantryRow(item, deviceId, userId), { onConflict: "id" });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCloudPantryItem(id: string, deviceId: string): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) return false;
  try {
    const { error } = await sb.from("pantry_items").delete().eq("id", id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertCloudRestockItem(
  item: RestockItem,
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) return false;
  try {
    const userId = await getActiveUserId(sb);
    const { error } = await sb.from("restock_items").upsert(
      {
        id: item.id,
        user_id: userId,
        device_id: deviceId,
        name: item.name,
        category: item.category,
        quantity_needed: item.suggestedQuantity,
        reason: item.reason,
        is_purchased: item.checked,
        source_item_id: item.pantryItemId ?? null,
        created_at: item.addedAt,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCloudRestockItems(
  ids: string[],
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb || ids.length === 0) return false;
  try {
    const { error } = await sb.from("restock_items").delete().in("id", ids);
    return !error;
  } catch {
    return false;
  }
}

export async function insertCloudWasteLog(
  entry: WasteLogEntry,
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb) return false;
  try {
    const userId = await getActiveUserId(sb);
    const { error } = await sb.from("waste_logs").upsert(
      {
        id: entry.id,
        user_id: userId,
        device_id: deviceId,
        item_name: entry.itemName,
        quantity: entry.quantity,
        unit: entry.unit,
        reason: entry.action,
        logged_at: entry.timestamp,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncCloudAlerts(
  alerts: AlertNotification[],
  deviceId: string
): Promise<boolean> {
  const sb = getSupabaseClient(deviceId);
  if (!sb || alerts.length === 0) return false;
  try {
    const userId = await getActiveUserId(sb);
    const { error } = await sb.from("alert_notifications").upsert(
      alerts.map((a) => ({
        id: a.id,
        user_id: userId,
        device_id: deviceId,
        item_id: a.pantryItemId ?? null,
        type: a.type,
        severity: a.severity,
        title: a.title,
        message: a.message,
        is_read: a.read,
        created_at: a.createdAt,
      })),
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}
