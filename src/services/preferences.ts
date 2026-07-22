import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MealDuration, MealDiet } from '../utils/mealPlanGenerator';

// Préférences par défaut du foyer : elles pré-remplissent l'écran Planning pour
// éviter de tout reconfigurer à chaque génération. Stockées localement (une seule
// clé JSON dans AsyncStorage) — aucune donnée sensible, pas besoin de SecureStore.
export interface Preferences {
  peopleCount: number;
  durationDays: number;
  mealsPerDay: number;
  cookTime: MealDuration;
  diet: MealDiet;
}

export const DEFAULT_PREFERENCES: Preferences = {
  peopleCount: 2,
  durationDays: 7,
  mealsPerDay: 2,
  cookTime: 'any',
  diet: 'any',
};

const STORAGE_KEY = 'shopping-family.preferences';

export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    // Fusion avec les valeurs par défaut : une préférence ajoutée dans une
    // future version reste définie même si l'ancien JSON ne la contient pas.
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

export async function resetPreferences(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
