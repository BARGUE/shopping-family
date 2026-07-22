import { getCachedRecipe, saveShoppingList } from '../services/database';
import type { MealPlan, ShoppingList, ShoppingListSection } from '../types';

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Construit la liste de courses regroupée par recette pour un planning donné.
 * Chaque recette devient une section avec ses propres ingrédients (pas de
 * fusion entre recettes). Si une recette est planifiée plusieurs fois, ses
 * quantités sont multipliées d'autant et le nombre d'occurrences est indiqué.
 * Suppose que les recettes du planning sont déjà en cache (traduites).
 */
export async function generateShoppingList(plan: MealPlan): Promise<ShoppingList> {
  // Pour éviter de recharger 50x la même recette, on ne traite chaque recipeId qu'une fois
  const uniqueRecipeIds = [...new Set(plan.meals.map((m) => m.recipeId))];
  const recipeCountInPlan = new Map<number, number>();
  for (const meal of plan.meals) {
    recipeCountInPlan.set(meal.recipeId, (recipeCountInPlan.get(meal.recipeId) ?? 0) + 1);
  }

  const sections: ShoppingListSection[] = [];

  for (const recipeId of uniqueRecipeIds) {
    const recipe = await getCachedRecipe(recipeId);
    if (!recipe) continue; // ne devrait pas arriver si generateMealPlan a bien tourné avant

    const occurrences = recipeCountInPlan.get(recipeId) ?? 1;
    // Mise à l'échelle : la recette est prévue pour recipe.servings personnes,
    // on ajuste au nombre de personnes du planning.
    const servingScale = plan.peopleCount / Math.max(recipe.servings, 1);

    sections.push({
      recipeId,
      recipeTitle: recipe.title,
      occurrences,
      items: recipe.ingredients.map((ingredient) => ({
        name: ingredient.name,
        amount: ingredient.amount * occurrences * servingScale,
        unit: ingredient.unit,
        checked: false,
      })),
    });
  }

  sections.sort((a, b) => a.recipeTitle.localeCompare(b.recipeTitle, 'fr'));

  const list: ShoppingList = {
    id: uuid(),
    mealPlanId: plan.id,
    createdAt: Date.now(),
    sections,
  };

  await saveShoppingList(list);
  return list;
}
