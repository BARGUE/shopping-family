import * as SQLite from 'expo-sqlite';
import type { Recipe, MealPlan, PlannedMeal, ShoppingList, ShoppingListSection } from '../types';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('shopping-family.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      image TEXT,
      servings INTEGER,
      readyInMinutes INTEGER,
      ingredients TEXT NOT NULL, -- JSON stringifié
      instructions TEXT NOT NULL DEFAULT '[]', -- JSON stringifié des étapes
      cachedAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id TEXT PRIMARY KEY,
      createdAt INTEGER NOT NULL,
      durationDays INTEGER NOT NULL,
      mealsPerDay INTEGER NOT NULL,
      peopleCount INTEGER NOT NULL DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS planned_meals (
      id TEXT PRIMARY KEY,
      mealPlanId TEXT NOT NULL,
      recipeId INTEGER NOT NULL,
      dayIndex INTEGER NOT NULL,
      mealSlot INTEGER NOT NULL,
      FOREIGN KEY (mealPlanId) REFERENCES meal_plans(id) ON DELETE CASCADE,
      FOREIGN KEY (recipeId) REFERENCES recipes(id)
    );

    CREATE TABLE IF NOT EXISTS shopping_lists (
      id TEXT PRIMARY KEY,
      mealPlanId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      items TEXT NOT NULL -- JSON stringifié
    );
  `);

  // Migration : ajoute peopleCount aux bases créées avant l'introduction du
  // nombre de personnes. ALTER échoue si la colonne existe déjà -> on ignore.
  try {
    await db.execAsync('ALTER TABLE meal_plans ADD COLUMN peopleCount INTEGER NOT NULL DEFAULT 4');
  } catch {
    // colonne déjà présente
  }

  // Migration : ajoute les étapes de préparation aux recettes déjà en cache.
  try {
    await db.execAsync("ALTER TABLE recipes ADD COLUMN instructions TEXT NOT NULL DEFAULT '[]'");
  } catch {
    // colonne déjà présente
  }

  return db;
}

// --- Recettes (cache traduit) ---

export async function getCachedRecipe(id: number): Promise<Recipe | null> {
  const database = await getDb();
  const row = await database.getFirstAsync<any>(
    'SELECT * FROM recipes WHERE id = ?',
    [id]
  );
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    image: row.image,
    servings: row.servings,
    readyInMinutes: row.readyInMinutes,
    ingredients: JSON.parse(row.ingredients),
    instructions: JSON.parse(row.instructions ?? '[]'),
    cachedAt: row.cachedAt,
  };
}

export async function saveRecipeToCache(recipe: Recipe): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    `INSERT OR REPLACE INTO recipes (id, title, image, servings, readyInMinutes, ingredients, instructions, cachedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      recipe.id,
      recipe.title,
      recipe.image,
      recipe.servings,
      recipe.readyInMinutes,
      JSON.stringify(recipe.ingredients),
      JSON.stringify(recipe.instructions),
      recipe.cachedAt,
    ]
  );
}

export async function countCachedRecipes(): Promise<number> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM recipes');
  return row?.n ?? 0;
}

/**
 * Vide le cache des recettes traduites. Les plannings existants référencent ces
 * recettes : on ne supprime donc pas si des plannings les utilisent, sauf appel
 * explicite après suppression des plannings. Ici on nettoie uniquement les
 * recettes orphelines (non référencées par un planned_meal).
 */
export async function clearOrphanRecipes(): Promise<number> {
  const database = await getDb();
  const result = await database.runAsync(
    'DELETE FROM recipes WHERE id NOT IN (SELECT DISTINCT recipeId FROM planned_meals)'
  );
  return result.changes;
}

export async function getAllCachedRecipes(): Promise<Recipe[]> {
  const database = await getDb();
  const rows = await database.getAllAsync<any>('SELECT * FROM recipes ORDER BY cachedAt DESC');
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    image: row.image,
    servings: row.servings,
    readyInMinutes: row.readyInMinutes,
    ingredients: JSON.parse(row.ingredients),
    instructions: JSON.parse(row.instructions ?? '[]'),
    cachedAt: row.cachedAt,
  }));
}

// --- Plannings de repas ---

export async function saveMealPlan(plan: MealPlan): Promise<void> {
  const database = await getDb();
  await database.withTransactionAsync(async () => {
    await database.runAsync(
      'INSERT OR REPLACE INTO meal_plans (id, createdAt, durationDays, mealsPerDay, peopleCount) VALUES (?, ?, ?, ?, ?)',
      [plan.id, plan.createdAt, plan.durationDays, plan.mealsPerDay, plan.peopleCount]
    );
    for (const meal of plan.meals) {
      await database.runAsync(
        `INSERT OR REPLACE INTO planned_meals (id, mealPlanId, recipeId, dayIndex, mealSlot)
         VALUES (?, ?, ?, ?, ?)`,
        [meal.id, plan.id, meal.recipeId, meal.dayIndex, meal.mealSlot]
      );
    }
  });
}

export async function getMealPlan(planId: string): Promise<MealPlan | null> {
  const database = await getDb();
  const planRow = await database.getFirstAsync<any>(
    'SELECT * FROM meal_plans WHERE id = ?',
    [planId]
  );
  if (!planRow) return null;
  const mealRows = await database.getAllAsync<any>(
    'SELECT * FROM planned_meals WHERE mealPlanId = ? ORDER BY dayIndex, mealSlot',
    [planId]
  );
  const meals: PlannedMeal[] = mealRows.map((r) => ({
    id: r.id,
    recipeId: r.recipeId,
    dayIndex: r.dayIndex,
    mealSlot: r.mealSlot,
  }));
  return {
    id: planRow.id,
    createdAt: planRow.createdAt,
    durationDays: planRow.durationDays,
    mealsPerDay: planRow.mealsPerDay,
    peopleCount: planRow.peopleCount ?? 4,
    meals,
  };
}

export async function getLatestMealPlan(): Promise<MealPlan | null> {
  const database = await getDb();
  const planRow = await database.getFirstAsync<any>(
    'SELECT * FROM meal_plans ORDER BY createdAt DESC LIMIT 1'
  );
  if (!planRow) return null;
  return getMealPlan(planRow.id);
}

/**
 * Supprime tous les plannings, leurs repas et les listes de courses associées.
 * L'app n'affiche qu'un seul planning courant (le plus récent) : supprimer
 * l'aperçu doit donc tout nettoyer, sinon un ancien planning ressurgit.
 */
export async function deleteAllMealPlans(): Promise<void> {
  const database = await getDb();
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM shopping_lists');
    await database.runAsync('DELETE FROM planned_meals');
    await database.runAsync('DELETE FROM meal_plans');
  });
}

// --- Listes de courses ---

// Remarque : la colonne SQLite s'appelle toujours `items` mais contient
// désormais le JSON des sections (regroupées par recette).
export async function saveShoppingList(list: ShoppingList): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    'INSERT OR REPLACE INTO shopping_lists (id, mealPlanId, createdAt, items) VALUES (?, ?, ?, ?)',
    [list.id, list.mealPlanId, list.createdAt, JSON.stringify(list.sections)]
  );
}

export async function getLatestShoppingList(): Promise<ShoppingList | null> {
  const database = await getDb();
  const row = await database.getFirstAsync<any>(
    'SELECT * FROM shopping_lists ORDER BY createdAt DESC LIMIT 1'
  );
  if (!row) return null;
  return {
    id: row.id,
    mealPlanId: row.mealPlanId,
    createdAt: row.createdAt,
    sections: JSON.parse(row.items),
  };
}

export async function updateShoppingListItemChecked(
  listId: string,
  sectionIndex: number,
  itemIndex: number,
  checked: boolean
): Promise<void> {
  const database = await getDb();
  const row = await database.getFirstAsync<any>(
    'SELECT items FROM shopping_lists WHERE id = ?',
    [listId]
  );
  if (!row) return;
  const sections: ShoppingListSection[] = JSON.parse(row.items);
  const item = sections[sectionIndex]?.items[itemIndex];
  if (item) item.checked = checked;
  await database.runAsync('UPDATE shopping_lists SET items = ? WHERE id = ?', [
    JSON.stringify(sections),
    listId,
  ]);
}
