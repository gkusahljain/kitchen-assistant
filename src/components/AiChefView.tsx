"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Plus,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { useKitchen } from "@/context/KitchenContext";
import { apiFetch } from "@/lib/apiClient";
import { getDaysUntilExpiry } from "@/lib/freshness";
import { RecipeSuggestion } from "@/types/kitchen";

const DIET_OPTIONS = ["Balanced", "High Protein", "Vegetarian", "Quick (<20m)"];

export function AiChefView() {
  const {
    pantryItems,
    recipes,
    setRecipes,
    recipesLoading,
    setRecipesLoading,
    markRecipeAsCooked,
    addRestockItem,
    showToast,
  } = useKitchen();

  const [diet, setDiet] = useState("Balanced");
  const [activeRecipe, setActiveRecipe] = useState<RecipeSuggestion | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const expiringSoonItems = useMemo(
    () =>
      pantryItems
        .filter((item) => {
          const d = getDaysUntilExpiry(item.expiryDate);
          return d >= 0 && d <= 4;
        })
        .sort((a, b) => getDaysUntilExpiry(a.expiryDate) - getDaysUntilExpiry(b.expiryDate)),
    [pantryItems]
  );

  const generateRecipes = async (selectedDiet = diet) => {
    if (pantryItems.length === 0) {
      setErrorMsg("Your pantry is empty. Scan or add items first!");
      return;
    }
    setRecipesLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: pantryItems,
          dietaryPreference: selectedDiet,
          maxPrepTime: selectedDiet === "Quick (<20m)" ? "Under 20 minutes total" : "Any",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate recipes");
      setRecipes(data.recipes || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load AI Chef";
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setRecipesLoading(false);
    }
  };

  // Auto-generate on first visit to AI Chef if recipes are empty
  useEffect(() => {
    if (recipes.length === 0 && !recipesLoading && pantryItems.length > 0) {
      generateRecipes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openRecipeModal = (recipe: RecipeSuggestion) => {
    setActiveRecipe(recipe);
    setCheckedSteps({});
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Keep activeRecipe synced with cooked flag in recipes
  const syncedActiveRecipe = activeRecipe
    ? recipes.find((r) => r.id === activeRecipe.id) || activeRecipe
    : null;

  return (
    <div className="space-y-4 pb-6">
      {/* Priority Ingredients Banner */}
      <div className="rounded-3xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flame className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Zero-Waste AI Chef
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {expiringSoonItems.length > 0
                  ? `Prioritizing ${expiringSoonItems.length} ingredient${
                      expiringSoonItems.length === 1 ? "" : "s"
                    } expiring in 1–4 days`
                  : "Cooking with your freshest pantry stock"}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={recipesLoading}
            onClick={() => generateRecipes(diet)}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${recipesLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {expiringSoonItems.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {expiringSoonItems.map((item) => {
              const days = getDaysUntilExpiry(item.expiryDate);
              return (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                  {item.name}
                  <span className="opacity-75">
                    ({days === 0 ? "today" : `${days}d`})
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Diet Preference Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {DIET_OPTIONS.map((option) => {
          const active = diet === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => {
                setDiet(option);
                generateRecipes(option);
              }}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                active
                  ? "text-white dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 bg-white dark:bg-zinc-900 border border-[#EAEAEA] dark:border-zinc-800"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="diet-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-full bg-emerald-600 dark:bg-emerald-500"
                />
              )}
              <span className="relative z-10">{option}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => generateRecipes(diet)}
            className="font-semibold underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Skeleton Loaders during AI Inference */}
      {recipesLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-3xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3 animate-pulse"
            >
              <div className="flex items-center gap-2">
                <div className="h-5 w-36 rounded-full bg-amber-100 dark:bg-amber-950/60" />
                <div className="h-5 w-28 rounded-full bg-emerald-100 dark:bg-emerald-950/60" />
              </div>
              <div className="h-5 w-3/4 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800/60" />
              <div className="flex gap-3 pt-1">
                <div className="h-4 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-4 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recipe Cards */}
      {!recipesLoading && (
        <div className="space-y-3">
          {recipes.map((recipe) => {
            const totalTime = recipe.prepTimeMinutes + recipe.cookTimeMinutes;
            return (
              <motion.div
                key={recipe.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => openRecipeModal(recipe)}
                className="rounded-3xl border border-[#EAEAEA] dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-emerald-300 dark:hover:border-emerald-800 transition cursor-pointer"
              >
                {/* Priority & Pantry Coverage Tags */}
                <div className="flex items-center gap-2 flex-wrap mb-2.5">
                  {recipe.expiringItemsUsedCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500/15 to-red-500/15 border border-amber-300/70 dark:border-amber-700/60 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                      <Flame className="h-3 w-3 text-red-500" />
                      Uses {recipe.expiringItemsUsedCount} Expiring Item
                      {recipe.expiringItemsUsedCount === 1 ? "" : "s"}
                    </span>
                  )}

                  {recipe.missingIngredientsCount === 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      All Ingredients in Pantry
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      <ShoppingCart className="h-3 w-3" />
                      Missing {recipe.missingIngredientsCount} Staple
                      {recipe.missingIngredientsCount === 1 ? "" : "s"}
                    </span>
                  )}

                  {recipe.cooked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-bold">
                      <Check className="h-3 w-3" /> Cooked
                    </span>
                  )}
                </div>

                <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                  {recipe.title}
                </h4>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                  {recipe.description}
                </p>

                {recipe.expiringItemsUsed.length > 0 && (
                  <p className="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    Rescues: {recipe.expiringItemsUsed.join(", ")}
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {totalTime}m
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ChefHat className="h-3.5 w-3.5" />
                      {recipe.difficulty}
                    </span>
                    {recipe.caloriesPerServing && (
                      <span>{recipe.caloriesPerServing} kcal</span>
                    )}
                  </div>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                    Cook <Sparkles className="h-3 w-3" />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Interactive Cooking Mode Bottom Sheet */}
      <AnimatePresence>
        {syncedActiveRecipe && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveRecipe(null)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />

            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="relative z-10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden">
                <div className="h-1.5 w-11 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>

              <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      {syncedActiveRecipe.cuisine || "Zero-Waste Recipe"}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      · {syncedActiveRecipe.servings} servings ·{" "}
                      {syncedActiveRecipe.prepTimeMinutes + syncedActiveRecipe.cookTimeMinutes} min
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">
                    {syncedActiveRecipe.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRecipe(null)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Ingredients Section */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5">
                    Ingredients
                  </h4>
                  <div className="space-y-2">
                    {syncedActiveRecipe.ingredients.map((ing, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              ing.isExpiringSoon
                                ? "bg-amber-500"
                                : ing.inPantry
                                ? "bg-emerald-500"
                                : "bg-zinc-400"
                            }`}
                          />
                          <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {ing.name}
                          </span>
                          {ing.isExpiringSoon && (
                            <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                              Expiring
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-zinc-500 dark:text-zinc-400">{ing.amount}</span>
                          {!ing.inPantry && (
                            <button
                              type="button"
                              onClick={() =>
                                addRestockItem(ing.name, "Pantry Staples", ing.amount)
                              }
                              title="Add missing ingredient to Restock List"
                              className="inline-flex items-center gap-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-700 px-2 py-0.5 text-[10px] font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-emerald-500 hover:text-white transition"
                            >
                              <Plus className="h-3 w-3" /> List
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interactive Checkable Steps */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Interactive Cooking Steps
                    </h4>
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {Object.values(checkedSteps).filter(Boolean).length} /{" "}
                      {syncedActiveRecipe.steps.length} done
                    </span>
                  </div>

                  <div className="space-y-2">
                    {syncedActiveRecipe.steps.map((step, idx) => {
                      const done = Boolean(checkedSteps[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleStep(idx)}
                          className={`w-full text-left flex items-start gap-3 rounded-2xl border p-3 transition ${
                            done
                              ? "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30"
                              : "border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                          }`}
                        >
                          <div
                            className={`mt-0.5 h-5 w-5 rounded-full flex items-center justify-center shrink-0 border text-[11px] font-bold transition ${
                              done
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "border-zinc-300 dark:border-zinc-700 text-zinc-500"
                            }`}
                          >
                            {done ? <Check className="h-3 w-3" /> : idx + 1}
                          </div>
                          <p
                            className={`text-xs leading-relaxed ${
                              done
                                ? "line-through text-zinc-400 dark:text-zinc-500"
                                : "text-zinc-800 dark:text-zinc-200"
                            }`}
                          >
                            {step}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* One-Tap Cook Deduction Footer */}
              <div className="border-t border-zinc-100 dark:border-zinc-800 p-4 bg-zinc-50/70 dark:bg-zinc-900/90">
                <button
                  type="button"
                  disabled={syncedActiveRecipe.cooked}
                  onClick={() => markRecipeAsCooked(syncedActiveRecipe.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-5 text-sm font-bold transition ${
                    syncedActiveRecipe.cooked
                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 cursor-default"
                      : "bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white shadow-lg shadow-emerald-600/20"
                  }`}
                >
                  {syncedActiveRecipe.cooked ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Cooked &amp; Pantry Deducted
                    </>
                  ) : (
                    <>
                      <Utensils className="h-4 w-4" />
                      Mark as Cooked (Deduct Pantry)
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
