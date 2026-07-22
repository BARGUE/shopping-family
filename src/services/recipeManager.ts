import { getRecipeInformation } from './spoonacular';
import { translateBatch } from './deepl';
import { getCachedRecipe, saveRecipeToCache } from './database';
import { toMetric } from '../utils/units';
import type { Recipe, RawRecipe } from '../types';

/**
 * Récupère une recette traduite en français.
 * Vérifie d'abord le cache local (SQLite) avant d'appeler Spoonacular + DeepL,
 * ce qui économise à la fois le quota Spoonacular et le quota DeepL (500k car./mois).
 */
export async function getTranslatedRecipe(recipeId: number): Promise<Recipe> {
  const cached = await getCachedRecipe(recipeId);
  if (cached) return cached;

  const raw = await getRecipeInformation(recipeId);
  const translated = await translateRawRecipe(raw);
  await saveRecipeToCache(translated);
  return translated;
}

async function translateRawRecipe(raw: RawRecipe): Promise<Recipe> {
  // On regroupe tous les textes à traduire en un seul appel DeepL :
  // [titre, nom_ingredient_1, ..., unité_unique_1, unité_unique_2, ...]
  const ingredientNames = raw.extendedIngredients.map((i) => i.name);

  // On convertit d'abord les unités impériales/US en métrique (livres -> kg,
  // cups -> ml/L...). Les g/kg/ml/L n'auront pas besoin d'être traduits ;
  // seules les unités restantes (gousse, boîte...) partiront chez DeepL.
  const metric = raw.extendedIngredients.map((i) => toMetric(i.amount, i.unit));

  // Les unités se répètent beaucoup et certaines sont vides : on ne traduit que
  // les valeurs uniques et non vides pour économiser le quota DeepL, puis on
  // les remappe via unitMap.
  const uniqueUnits = [...new Set(metric.map((m) => m.unit).filter((u) => u.trim() !== ''))];

  // Un seul appel DeepL pour tout : titre, noms d'ingrédients, unités uniques,
  // puis les étapes de préparation (ajoutées en fin de lot pour un slice simple).
  const textsToTranslate = [
    raw.title,
    ...ingredientNames,
    ...uniqueUnits,
    ...raw.instructions,
  ];
  const translations = await translateBatch(textsToTranslate);

  let cursor = 0;
  const translatedTitle = translations[cursor++];
  const translatedIngredientNames = translations.slice(cursor, cursor + ingredientNames.length);
  cursor += ingredientNames.length;
  const translatedUnits = translations.slice(cursor, cursor + uniqueUnits.length);
  cursor += uniqueUnits.length;
  const translatedInstructions = translations.slice(cursor, cursor + raw.instructions.length);

  // Correspondance unité (métrique, en anglais) -> unité française
  const unitMap = new Map<string, string>();
  uniqueUnits.forEach((u, idx) => unitMap.set(u, translatedUnits[idx]));

  return {
    id: raw.id,
    title: translatedTitle,
    image: raw.image,
    servings: raw.servings,
    readyInMinutes: raw.readyInMinutes,
    ingredients: raw.extendedIngredients.map((ing, idx) => ({
      id: ing.id,
      name: translatedIngredientNames[idx] ?? ing.name,
      amount: metric[idx].amount,
      unit: unitMap.get(metric[idx].unit) ?? metric[idx].unit,
      image: ing.image ? `https://img.spoonacular.com/ingredients_100x100/${ing.image}` : undefined,
    })),
    instructions: translatedInstructions,
    cachedAt: Date.now(),
  };
}

/**
 * Traduit et met en cache plusieurs recettes, en évitant de re-traduire
 * celles déjà en cache.
 */
export async function getTranslatedRecipes(recipeIds: number[]): Promise<Recipe[]> {
  const results: Recipe[] = [];
  for (const id of recipeIds) {
    results.push(await getTranslatedRecipe(id));
  }
  return results;
}

/**
 * Comme getTranslatedRecipe mais à partir d'une recette brute déjà récupérée
 * (ex: renvoyée par complexSearch avec fillIngredients=true). Évite un appel
 * getRecipeInformation par recette -> ~2x moins de points Spoonacular.
 * Le cache est quand même consulté pour ne pas re-traduire (économie DeepL).
 */
export async function getTranslatedRecipeFromRaw(raw: RawRecipe): Promise<Recipe> {
  const cached = await getCachedRecipe(raw.id);
  if (cached) return cached;

  const translated = await translateRawRecipe(raw);
  await saveRecipeToCache(translated);
  return translated;
}

export async function getTranslatedRecipesFromRaw(raws: RawRecipe[]): Promise<Recipe[]> {
  const results: Recipe[] = [];
  const seen = new Set<number>();
  for (const raw of raws) {
    if (seen.has(raw.id)) continue; // évite de retraiter les recettes répétées dans le planning
    seen.add(raw.id);
    results.push(await getTranslatedRecipeFromRaw(raw));
  }
  return results;
}
