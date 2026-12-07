export type PantryCategory =
  | "Produce"
  | "Dairy & Eggs"
  | "Meat & Seafood"
  | "Bakery"
  | "Pantry Staples"
  | "Beverages"
  | "Frozen"
  | "Condiments & Sauces"
  | "Snacks";

export type StorageLocation = "Fridge" | "Freezer" | "Pantry" | "Counter";

export type FreshnessStatus = "expired" | "critical" | "use_soon" | "fresh";

export interface PantryItem {
  id: string;
  name: string;
  brand?: string;
  category: PantryCategory;
  location: StorageLocation;
  barcode?: string;
  imageUrl?: string;
  quantity: number;
  unit: string;
  weightLabel?: string;
  minThreshold: number;
  isStaple: boolean;
  expiryDate: string; // YYYY-MM-DD
  manufactureDate?: string; // YYYY-MM-DD
  dateType?: "EXP" | "BB" | "USE_BY" | "ESTIMATED";
  confidence?: number;
  addedAt: string;
  updatedAt: string;
  notes?: string;
}

export interface ScanResult {
  productName: string;
  brand?: string;
  category: PantryCategory;
  location: StorageLocation;
  barcode?: string;
  imageUrl?: string;
  expiryDate: string | null;
  manufactureDate?: string | null;
  dateType?: "EXP" | "BB" | "USE_BY" | "ESTIMATED";
  rawDateText?: string | null;
  quantityValue: number;
  unit: string;
  weightLabel?: string;
  confidence: number;
  source: "hybrid" | "barcode" | "vision" | "manual";
}

export interface RecipeIngredientUsage {
  name: string;
  amount: string;
  pantryItemId?: string;
  deductQuantity?: number;
  inPantry: boolean;
  isExpiringSoon: boolean;
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  description: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: "Easy" | "Medium" | "Chef";
  expiringItemsUsedCount: number;
  expiringItemsUsed: string[];
  missingIngredientsCount: number;
  missingIngredients: string[];
  ingredients: RecipeIngredientUsage[];
  steps: string[];
  tags: string[];
  cuisine?: string;
  caloriesPerServing?: number;
  cooked?: boolean;
}

export interface RestockItem {
  id: string;
  name: string;
  category: PantryCategory;
  pantryItemId?: string;
  reason: "low_stock" | "out_of_stock" | "manual" | "missing_recipe";
  suggestedQuantity: string;
  checked: boolean;
  addedAt: string;
}

export interface AlertNotification {
  id: string;
  type: "expiring_48h" | "expired" | "low_stock" | "out_of_stock" | "system";
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  pantryItemId?: string;
  createdAt: string;
  read: boolean;
}

export interface WasteLogEntry {
  id: string;
  itemName: string;
  action: "consumed" | "cooked" | "discarded";
  quantity: number;
  unit: string;
  timestamp: string;
}

export type AppTab = "pantry" | "scan" | "chef" | "alerts";
