// Ingrédient tel que renvoyé par Spoonacular (en anglais, brut)
export interface RawIngredient {
  id: number;
  name: string;
  original: string; // ex: "2 cups chopped tomatoes"
  amount: number;
  unit: string;
  image?: string; // nom de fichier CDN, ex: "tomato.png"
}

// Recette brute (anglais) depuis Spoonacular
export interface RawRecipe {
  id: number;
  title: string;
  image: string;
  servings: number;
  readyInMinutes: number;
  dishTypes: string[]; // ex: ["lunch", "main course", "dinner"] — sert à répartir midi/soir
  extendedIngredients: RawIngredient[];
  instructions: string[]; // étapes de préparation, dans l'ordre (anglais, brut)
}

// Recette traduite et mise en cache localement
export interface Recipe {
  id: number; // même id que Spoonacular, pour éviter les doublons de traduction
  title: string; // traduit
  image: string;
  servings: number;
  readyInMinutes: number;
  ingredients: Ingredient[];
  instructions: string[]; // étapes traduites en FR
  cachedAt: number; // timestamp, pour savoir quand la traduction a été faite
}

export interface Ingredient {
  id: number;
  name: string; // traduit en FR
  amount: number;
  unit: string;
  image?: string; // URL complète de la photo de l'aliment (CDN Spoonacular)
}

// Un repas planifié = une recette + un jour + un slot (matin/midi/soir...)
export interface PlannedMeal {
  id: string; // uuid local
  recipeId: number;
  dayIndex: number; // 0 = premier jour du planning
  mealSlot: number; // 0 = repas 1, 1 = repas 2, etc.
}

export interface MealPlan {
  id: string;
  createdAt: number;
  durationDays: number;
  mealsPerDay: number;
  peopleCount: number; // nombre de personnes ; sert à mettre les quantités à l'échelle
  meals: PlannedMeal[];
}

// Une ligne d'ingrédient dans la liste de courses
export interface ShoppingListItem {
  name: string;
  amount: number;
  unit: string;
  checked: boolean;
}

// Les aliments sont regroupés par recette (pas de fusion entre recettes) :
// chaque recette du planning devient une section avec ses propres ingrédients.
export interface ShoppingListSection {
  recipeId: number;
  recipeTitle: string;
  occurrences: number; // nombre de fois où la recette est planifiée (quantités déjà multipliées)
  items: ShoppingListItem[];
}

export interface ShoppingList {
  id: string;
  mealPlanId: string;
  createdAt: number;
  sections: ShoppingListSection[];
}
