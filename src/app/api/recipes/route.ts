import { Type } from "@google/genai";
import { NextRequest } from "next/server";
import { corsOptionsResponse, withCors } from "@/lib/cors";
import { getDaysUntilExpiry } from "@/lib/freshness";
import { generateWithGeminiFallback } from "@/lib/gemini";
import { PantryItem, RecipeSuggestion } from "@/types/kitchen";

const RECIPES_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recipes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          cuisine: { type: Type.STRING },
          prepTimeMinutes: { type: Type.NUMBER },
          cookTimeMinutes: { type: Type.NUMBER },
          servings: { type: Type.NUMBER },
          difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Chef"] },
          caloriesPerServing: { type: Type.NUMBER },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          ingredients: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                amount: { type: Type.STRING },
                pantryItemId: { type: Type.STRING, nullable: true },
                deductQuantity: { type: Type.NUMBER },
                inPantry: { type: Type.BOOLEAN },
                isExpiringSoon: { type: Type.BOOLEAN },
              },
              required: ["name", "amount", "inPantry", "isExpiringSoon"],
            },
          },
          steps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "title",
          "description",
          "prepTimeMinutes",
          "cookTimeMinutes",
          "servings",
          "difficulty",
          "ingredients",
          "steps",
          "tags",
        ],
      },
    },
  },
  required: ["recipes"],
};

function enrichRecipesWithPantry(
  rawRecipes: Array<{
    title: string;
    description: string;
    cuisine?: string;
    prepTimeMinutes: number;
    cookTimeMinutes: number;
    servings: number;
    difficulty: "Easy" | "Medium" | "Chef";
    caloriesPerServing?: number;
    tags: string[];
    ingredients: Array<{
      name: string;
      amount: string;
      pantryItemId?: string | null;
      deductQuantity?: number;
      inPantry: boolean;
      isExpiringSoon: boolean;
    }>;
    steps: string[];
  }>,
  pantryItems: PantryItem[]
): RecipeSuggestion[] {
  const pantryById = new Map(pantryItems.map((p) => [p.id, p]));

  return rawRecipes
    .map((recipe, idx) => {
      const expiringSet = new Set<string>();
      const missingList: string[] = [];

      const normalizedIngredients = recipe.ingredients.map((ing) => {
        const matched =
          (ing.pantryItemId ? pantryById.get(ing.pantryItemId) : undefined) ||
          pantryItems.find(
            (p) =>
              p.name.toLowerCase().includes(ing.name.toLowerCase()) ||
              ing.name.toLowerCase().includes(p.name.toLowerCase())
          );

        const inPantry = Boolean(matched) || ing.inPantry;
        const days = matched ? getDaysUntilExpiry(matched.expiryDate) : 999;
        const isExpiringSoon = matched ? days <= 4 : ing.isExpiringSoon;

        if (isExpiringSoon) {
          expiringSet.add(matched?.name || ing.name);
        }
        if (!inPantry) {
          missingList.push(ing.name);
        }

        return {
          name: ing.name,
          amount: ing.amount,
          pantryItemId: matched?.id || ing.pantryItemId || undefined,
          deductQuantity: ing.deductQuantity ?? 1,
          inPantry,
          isExpiringSoon,
        };
      });

      return {
        id: `recipe-${Date.now()}-${idx}`,
        title: recipe.title,
        description: recipe.description,
        cuisine: recipe.cuisine || "Modern Home",
        prepTimeMinutes: Math.max(5, Math.round(recipe.prepTimeMinutes || 10)),
        cookTimeMinutes: Math.max(0, Math.round(recipe.cookTimeMinutes || 15)),
        servings: Math.max(1, Math.round(recipe.servings || 2)),
        difficulty: recipe.difficulty || "Easy",
        caloriesPerServing: recipe.caloriesPerServing
          ? Math.round(recipe.caloriesPerServing)
          : undefined,
        expiringItemsUsedCount: expiringSet.size,
        expiringItemsUsed: Array.from(expiringSet),
        missingIngredientsCount: missingList.length,
        missingIngredients: missingList,
        ingredients: normalizedIngredients,
        steps: recipe.steps,
        tags: recipe.tags || [],
        cooked: false,
      };
    })
    .sort((a, b) => {
      if (b.expiringItemsUsedCount !== a.expiringItemsUsedCount) {
        return b.expiringItemsUsedCount - a.expiringItemsUsedCount;
      }
      return a.missingIngredientsCount - b.missingIngredientsCount;
    });
}

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      items = [],
      dietaryPreference = "Balanced",
      maxPrepTime = "Any",
    }: {
      items: PantryItem[];
      dietaryPreference?: string;
      maxPrepTime?: string;
    } = body;

    if (!items.length) {
      return withCors(
        { error: "Add a few items to your pantry first so AI Chef can cook with them." },
        { status: 400 }
      );
    }

    const sortedItems = [...items].sort(
      (a, b) => getDaysUntilExpiry(a.expiryDate) - getDaysUntilExpiry(b.expiryDate)
    );

    const priorityExpiring = sortedItems.filter((i) => getDaysUntilExpiry(i.expiryDate) <= 4);
    const otherAvailable = sortedItems.filter((i) => getDaysUntilExpiry(i.expiryDate) > 4);

    const formatItemLine = (i: PantryItem) => {
      const days = getDaysUntilExpiry(i.expiryDate);
      const status =
        days < 0
          ? `EXPIRED (${Math.abs(days)}d ago - avoid unless safe)`
          : days === 0
          ? "EXPIRES TODAY (URGENT)"
          : days === 1
          ? "EXPIRES TOMORROW (URGENT)"
          : `Expires in ${days} days`;
      return `- [id: "${i.id}"] ${i.name} (${i.quantity} ${i.unit}${
        i.weightLabel ? `, ${i.weightLabel}` : ""
      }) | Category: ${i.category} | ${status}`;
    };

    const prompt = `You are Ctrl + Kitchen's Zero-Waste AI Chef.
Your #1 mission is to rescue food before it spoils by generating 4 delicious, practical home-cooked recipes.

PRIORITY EXPIRING INGREDIENTS (1-4 days left — STRICTLY PRIORITIZE USING AS MANY OF THESE AS POSSIBLE IN EVERY RECIPE):
${priorityExpiring.length ? priorityExpiring.map(formatItemLine).join("\n") : "None expiring within 4 days."}

OTHER PANTRY INVENTORY:
${otherAvailable.length ? otherAvailable.map(formatItemLine).join("\n") : "None."}

PREFERENCES:
- Dietary style: ${dietaryPreference}
- Time constraint: ${maxPrepTime}

RULES:
1. Generate exactly 4 distinct, appetizing recipes.
2. Every recipe MUST maximize the priority expiring ingredients listed above.
3. For each ingredient in a recipe:
   - If it matches one of the pantry items above, set "inPantry": true, copy its exact "pantryItemId" (e.g. "seed-spinach"), and set "deductQuantity": 1 (integer units of that pantry package to deduct when cooked).
   - Set "isExpiringSoon": true if that ingredient expires within 4 days.
   - Minimize missing ingredients ("inPantry": false) — aim for 0 or at most 1-2 common staples (salt/pepper/water don't need to be listed as missing).
4. Write clear, actionable, numbered-style step strings (4-6 steps each).
5. Return strict JSON matching the schema.`;

    const { text, modelUsed } = await generateWithGeminiFallback({
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: RECIPES_RESPONSE_SCHEMA,
        temperature: 0.55,
      },
    });

    const parsed = JSON.parse(text);
    const enriched = enrichRecipesWithPantry(parsed.recipes || [], items);

    return withCors({
      recipes: enriched,
      modelUsed,
      expiringCount: priorityExpiring.length,
    });
  } catch (err) {
    console.error("Recipes API error:", err);
    const message = err instanceof Error ? err.message : "Failed to generate recipes";
    return withCors({ error: message }, { status: 500 });
  }
}
