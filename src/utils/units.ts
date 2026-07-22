// Conversion des unités impériales/US (livres, onces, cups, cuillères...)
// vers le système métrique (g, kg, ml, L).
//
// On convertit :
//   - les poids  -> base grammes, affichés en g ou kg
//   - les volumes -> base millilitres, affichés en ml ou L
// Les unités non convertibles (gousse, boîte, pincée, "", servings...) sont
// laissées telles quelles : on ne peut pas passer d'un volume à un poids sans
// connaître la densité de l'ingrédient.

interface Convertible {
  system: 'weight' | 'volume';
  factor: number; // vers l'unité de base (g pour le poids, ml pour le volume)
}

// Clés normalisées (minuscules, singulier). Voir normalizeUnit ci-dessous.
const CONVERSIONS: Record<string, Convertible> = {
  // --- Poids -> grammes ---
  pound: { system: 'weight', factor: 453.592 },
  lb: { system: 'weight', factor: 453.592 },
  ounce: { system: 'weight', factor: 28.3495 },
  oz: { system: 'weight', factor: 28.3495 },
  gram: { system: 'weight', factor: 1 },
  g: { system: 'weight', factor: 1 },
  kilogram: { system: 'weight', factor: 1000 },
  kg: { system: 'weight', factor: 1000 },

  // --- Volume -> millilitres (mesures US) ---
  cup: { system: 'volume', factor: 236.588 },
  tablespoon: { system: 'volume', factor: 14.7868 },
  tbsp: { system: 'volume', factor: 14.7868 },
  teaspoon: { system: 'volume', factor: 4.92892 },
  tsp: { system: 'volume', factor: 4.92892 },
  'fluid ounce': { system: 'volume', factor: 29.5735 },
  'fl oz': { system: 'volume', factor: 29.5735 },
  pint: { system: 'volume', factor: 473.176 },
  quart: { system: 'volume', factor: 946.353 },
  gallon: { system: 'volume', factor: 3785.41 },
  milliliter: { system: 'volume', factor: 1 },
  ml: { system: 'volume', factor: 1 },
  liter: { system: 'volume', factor: 1000 },
  litre: { system: 'volume', factor: 1000 },
  l: { system: 'volume', factor: 1000 },
};

// Ramène une unité Spoonacular à une clé normalisée : minuscule, sans espaces
// superflus, et au singulier ("pounds" -> "pound", "tablespoons" -> "tablespoon").
function normalizeUnit(unit: string): string {
  let u = unit.trim().toLowerCase();
  if (u.endsWith('s') && !u.endsWith('ss')) u = u.slice(0, -1);
  return u;
}

// Arrondit à 2 décimales max, sans traîner de zéros inutiles (0.5, 12.34, 3).
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface Measure {
  amount: number;
  unit: string;
}

/**
 * Convertit une quantité + unité en équivalent métrique lisible.
 * Renvoie la mesure d'origine inchangée si l'unité n'est pas convertible.
 *
 * Exemples :
 *   toMetric(2, 'pounds')     -> { amount: 907.18, unit: 'g' }  puis kg si >= 1000
 *   toMetric(1, 'cup')        -> { amount: 236.59, unit: 'ml' }
 *   toMetric(2, 'cloves')     -> { amount: 2, unit: 'cloves' }  (non convertible)
 */
export function toMetric(amount: number, unit: string): Measure {
  const conv = CONVERSIONS[normalizeUnit(unit)];
  if (!conv) return { amount, unit };

  const base = amount * conv.factor; // en g ou en ml
  if (conv.system === 'weight') {
    return base >= 1000
      ? { amount: round(base / 1000), unit: 'kg' }
      : { amount: round(base), unit: 'g' };
  }
  // volume
  return base >= 1000
    ? { amount: round(base / 1000), unit: 'L' }
    : { amount: round(base), unit: 'ml' };
}
