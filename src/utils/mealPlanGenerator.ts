import { searchRecipesWithFilters, type RecipeFilters } from '../services/spoonacular';
import { getTranslatedRecipesFromRaw } from '../services/recipeManager';
import { saveMealPlan } from '../services/database';
import type { MealPlan, PlannedMeal, RawRecipe } from '../types';

// Catégories de durée exposées dans l'UI, mappées vers min/maxReadyTime.
export type MealDuration = 'any' | 'rapide' | 'moyen' | 'long';
export type MealDiet = 'any' | 'vegetarian' | 'vegan';

// dishTypes Spoonacular à exclure : on ne veut que de vrais repas (midi/soir),
// pas de desserts, boissons, cocktails ni sauces/amuse-bouches.
const EXCLUDED_DISH_TYPES = new Set([
  'dessert',
  'beverage',
  'drink',
  'cocktail',
  'sauce',
  'marinade',
  'dip',
  'condiment',
  'fingerfood',
]);

function durationToReadyTime(d: MealDuration): Pick<RecipeFilters, 'minReadyTime' | 'maxReadyTime'> {
  switch (d) {
    case 'rapide':
      return { maxReadyTime: 24 }; // en dessous de 25 min
    case 'moyen':
      return { minReadyTime: 25, maxReadyTime: 40 }; // 25 inclus -> 40 inclus
    case 'long':
      return { minReadyTime: 41 }; // au-dessus de 40 min
    default:
      return {};
  }
}

function uuid(): string {
  // uuid v4 simple, suffisant pour un usage local (pas besoin de collision-proof à l'échelle mondiale)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface GeneratePlanOptions {
  durationDays: number; // ex: 7 pour une semaine
  mealsPerDay: number; // minimum 2
  peopleCount?: number; // nombre de personnes (défaut: 4) ; met les quantités à l'échelle
  duration?: MealDuration; // filtre de temps de préparation (défaut: 'any')
  diet?: MealDiet; // filtre de régime (défaut: 'any')
}

/**
 * Génère un planning automatique : va chercher (durationDays * mealsPerDay)
 * recettes sur Spoonacular (filtrées par durée/régime), les traduit, les
 * sauvegarde en cache, puis construit le planning jour par jour / repas par repas.
 */
export async function generateMealPlan(options: GeneratePlanOptions): Promise<MealPlan> {
  const { durationDays, mealsPerDay, peopleCount = 4, duration = 'any', diet = 'any' } = options;
  if (mealsPerDay < 2) {
    throw new Error('Le nombre de repas par jour doit être au moins 2.');
  }

  const filters: RecipeFilters = {
    ...durationToReadyTime(duration),
    ...(diet !== 'any' ? { diet } : {}),
    // Ne demande que des plats principaux : exclut côté API desserts, boissons,
    // cocktails, amuse-bouches... pour ne garder que de vrais repas midi/soir.
    type: 'main course',
  };

  const totalMealsNeeded = durationDays * mealsPerDay;
  // L'API ne filtre pas par lunch/dinner : on récupère un pool plus large que
  // nécessaire pour pouvoir répartir les deux catégories côté client.
  // complexSearch est plafonné à 100 résultats par appel.
  const poolSize = Math.min(100, totalMealsNeeded * 2);
  const rawPool = await searchRecipesWithFilters(poolSize, filters);

  // Filet de sécurité : même en demandant "main course", Spoonacular étiquette
  // parfois une recette avec plusieurs dishTypes (ex: "dessert" + "main course").
  // On écarte tout ce qui reste catégorisé comme dessert / boisson / cocktail.
  const pool = rawPool.filter(
    (r) => !r.dishTypes.some((t) => EXCLUDED_DISH_TYPES.has(t.toLowerCase()))
  );

  if (pool.length === 0) {
    throw new Error(
      'Aucune recette ne correspond à ces filtres. Essaie une durée plus longue ou un autre régime.'
    );
  }

  // Répartition des repas : 1er repas du jour -> midi (dishTypes contient
  // "lunch"), 2e repas -> soir ("dinner"), repas suivants -> n'importe lequel.
  // On privilégie des recettes non encore utilisées ; si une catégorie manque
  // dans le pool, on retombe sur n'importe quelle recette pour ne pas bloquer.
  const used = new Set<number>();
  const pickRecipe = (matches: (r: RawRecipe) => boolean): RawRecipe =>
    pool.find((r) => matches(r) && !used.has(r.id)) ??
    pool.find((r) => matches(r)) ??
    pool.find((r) => !used.has(r.id)) ??
    pool[0];
  const hasDishType = (t: string) => (r: RawRecipe) => r.dishTypes.includes(t);

  const meals: PlannedMeal[] = [];
  const chosen: RawRecipe[] = [];
  for (let day = 0; day < durationDays; day++) {
    for (let slot = 0; slot < mealsPerDay; slot++) {
      let recipe: RawRecipe;
      if (slot === 0) recipe = pickRecipe(hasDishType('lunch'));
      else if (slot === 1) recipe = pickRecipe(hasDishType('dinner'));
      else recipe = pickRecipe(() => true);
      used.add(recipe.id);
      chosen.push(recipe);
      meals.push({ id: uuid(), recipeId: recipe.id, dayIndex: day, mealSlot: slot });
    }
  }

  // Traduit + met en cache à partir des données déjà renvoyées par complexSearch
  // (pas de second appel Spoonacular par recette). Dédup interne des répétitions.
  await getTranslatedRecipesFromRaw(chosen);

  const plan: MealPlan = {
    id: uuid(),
    createdAt: Date.now(),
    durationDays,
    mealsPerDay,
    peopleCount,
    meals,
  };

  await saveMealPlan(plan);
  return plan;
}
