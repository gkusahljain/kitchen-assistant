import { PantryCategory } from "@/types/kitchen";

export interface OpenFoodFactsProduct {
  barcode: string;
  name: string;
  brand?: string;
  category: PantryCategory;
  quantityLabel?: string;
  imageUrl?: string;
}

function mapOffCategoriesToPantry(categoriesTags: string[] = [], rawCategory = ""): PantryCategory {
  const joined = `${categoriesTags.join(" ")} ${rawCategory}`.toLowerCase();
  if (/(milk|cheese|yogurt|dairy|butter|cream|egg)/.test(joined)) return "Dairy & Eggs";
  if (/(meat|poultry|chicken|beef|pork|fish|seafood|salmon|tuna)/.test(joined)) return "Meat & Seafood";
  if (/(bread|bakery|pastry|croissant|tortilla|bagel|cake)/.test(joined)) return "Bakery";
  if (/(fruit|vegetable|produce|salad|berry|apple|banana|tomato|spinach)/.test(joined)) return "Produce";
  if (/(frozen|ice-cream|gelato)/.test(joined)) return "Frozen";
  if (/(beverage|drink|juice|soda|water|coffee|tea|oat-milk|almond-milk)/.test(joined)) return "Beverages";
  if (/(sauce|condiment|ketchup|mustard|mayo|dressing|vinegar|oil|jam|honey|spread)/.test(joined)) {
    return "Condiments & Sauces";
  }
  if (/(snack|chip|cracker|cookie|chocolate|bar|nut|cereal)/.test(joined)) return "Snacks";
  return "Pantry Staples";
}

export async function lookupBarcodeOpenFoodFacts(
  barcode: string
): Promise<OpenFoodFactsProduct | null> {
  const cleaned = barcode.trim();
  if (!cleaned) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleaned)}.json?fields=product_name,product_name_en,brands,quantity,categories,categories_tags,image_front_small_url,image_url`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent": "CtrlKitchen/2.0 (Smart Pantry Assistant)",
        },
      }
    );
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    if (data?.status !== 1 || !data?.product) return null;

    const p = data.product;
    const name = p.product_name_en || p.product_name || "";
    if (!name) return null;

    const brand = typeof p.brands === "string" ? p.brands.split(",")[0].trim() : undefined;
    const category = mapOffCategoriesToPantry(p.categories_tags || [], p.categories || "");
    const imageUrl = p.image_front_small_url || p.image_url || undefined;

    return {
      barcode: cleaned,
      name: name.trim(),
      brand: brand || undefined,
      category,
      quantityLabel: p.quantity || undefined,
      imageUrl,
    };
  } catch {
    return null;
  }
}
