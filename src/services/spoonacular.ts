import type { RawRecipe } from '../types';

const BASE_URL = 'https://api.spoonacular.com';

function apiKeyOrThrow(): string {
  const key = process.env.EXPO_PUBLIC_SPOONACULAR_API_KEY;
  if (!key) {
    throw new Error(
      "Clé API Spoonacular manquante. Ajoute EXPO_PUBLIC_SPOONACULAR_API_KEY dans le fichier .env, puis relance le serveur."
    );
  }
  return key;
}

// Transforme les codes d'erreur Spoonacular en messages clairs.
function throwIfNotOk(res: Response): void {
  if (res.ok) return;
  if (res.status === 402) {
    throw new Error(
      'Quota Spoonacular atteint pour aujourd\'hui (limite de points journalière). ' +
        'Réessaie demain ou passe à un forfait supérieur. Les recettes déjà en cache restent disponibles.'
    );
  }
  if (res.status === 401) {
    throw new Error('Clé API Spoonacular invalide. Vérifie EXPO_PUBLIC_SPOONACULAR_API_KEY.');
  }
  throw new Error(`Erreur Spoonacular (${res.status})`);
}

// Recherche de recettes par mot-clé (ex: "poulet", en anglais côté API)
export async function searchRecipes(query: string, number = 10): Promise<RawRecipe[]> {
  const apiKey = apiKeyOrThrow();
  const url = `${BASE_URL}/recipes/complexSearch?apiKey=${apiKey}&query=${encodeURIComponent(
    query
  )}&number=${number}&addRecipeInformation=true&fillIngredients=true`;
  const res = await fetch(url);
  throwIfNotOk(res);
  const data = await res.json();
  return (data.results ?? []).map(mapToRawRecipe);
}

// Recettes aléatoires — pratique pour générer un planning rapidement
export async function getRandomRecipes(number = 10, tags?: string): Promise<RawRecipe[]> {
  const apiKey = apiKeyOrThrow();
  const tagsParam = tags ? `&tags=${encodeURIComponent(tags)}` : '';
  const url = `${BASE_URL}/recipes/random?apiKey=${apiKey}&number=${number}${tagsParam}`;
  const res = await fetch(url);
  throwIfNotOk(res);
  const data = await res.json();
  return (data.recipes ?? []).map(mapToRawRecipe);
}

export interface RecipeFilters {
  diet?: string; // ex: 'vegetarian', 'vegan'
  minReadyTime?: number; // minutes
  maxReadyTime?: number; // minutes
  type?: string; // ex: 'main course' — restreint aux vrais plats (pas de dessert/boisson)
}

/**
 * Recettes aléatoires filtrées (durée, régime) via /recipes/complexSearch.
 * Contrairement à /recipes/random, cet endpoint accepte maxReadyTime,
 * minReadyTime et diet. On utilise sort=random pour garder de la variété.
 */
export async function searchRecipesWithFilters(
  number = 10,
  filters: RecipeFilters = {}
): Promise<RawRecipe[]> {
  const apiKey = apiKeyOrThrow();
  const params = new URLSearchParams({
    apiKey,
    number: String(number),
    sort: 'random',
    addRecipeInformation: 'true',
    fillIngredients: 'true',
  });
  if (filters.diet) params.set('diet', filters.diet);
  if (filters.minReadyTime != null) params.set('minReadyTime', String(filters.minReadyTime));
  if (filters.maxReadyTime != null) params.set('maxReadyTime', String(filters.maxReadyTime));
  if (filters.type) params.set('type', filters.type);

  const res = await fetch(`${BASE_URL}/recipes/complexSearch?${params.toString()}`);
  throwIfNotOk(res);
  const data = await res.json();
  return (data.results ?? []).map(mapToRawRecipe);
}

// Détail complet d'une recette (avec tous les ingrédients)
export async function getRecipeInformation(id: number): Promise<RawRecipe> {
  const apiKey = apiKeyOrThrow();
  const url = `${BASE_URL}/recipes/${id}/information?apiKey=${apiKey}`;
  const res = await fetch(url);
  throwIfNotOk(res);
  const data = await res.json();
  return mapToRawRecipe(data);
}

function mapToRawRecipe(data: any): RawRecipe {
  return {
    id: data.id,
    title: data.title,
    image: data.image,
    servings: data.servings ?? 1,
    readyInMinutes: data.readyInMinutes ?? 0,
    dishTypes: data.dishTypes ?? [],
    extendedIngredients: (data.extendedIngredients ?? []).map((ing: any) => ({
      id: ing.id,
      name: ing.name ?? ing.nameClean ?? ing.original,
      original: ing.original,
      amount: ing.amount ?? 0,
      unit: ing.unit ?? '',
      image: ing.image ?? undefined,
    })),
    instructions: extractInstructions(data),
  };
}

// Spoonacular fournit les étapes dans analyzedInstructions (structuré) — parfois
// réparti en plusieurs blocs (ex: "For the sauce" / "For the dough"). On aplatit
// toutes les étapes dans l'ordre. Repli sur le champ HTML `instructions` si besoin.
function extractInstructions(data: any): string[] {
  const blocks = data.analyzedInstructions ?? [];
  const steps: string[] = [];
  for (const block of blocks) {
    for (const s of block.steps ?? []) {
      if (s.step && s.step.trim()) steps.push(s.step.trim());
    }
  }
  if (steps.length > 0) return steps;

  // Repli : instructions en HTML/texte brut -> on retire les balises et on
  // découpe grossièrement par phrases/sauts de ligne.
  if (typeof data.instructions === 'string' && data.instructions.trim()) {
    return data.instructions
      .replace(/<[^>]+>/g, '\n')
      .split(/\n|(?<=\.)\s+/)
      .map((t: string) => t.trim())
      .filter(Boolean);
  }
  return [];
}
