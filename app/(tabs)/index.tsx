import { useCallback, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { colors, spacing, radius, typography } from '../../src/theme';
import { generateMealPlan } from '../../src/utils/mealPlanGenerator';
import { generateShoppingList } from '../../src/utils/shoppingListGenerator';
import { getLatestMealPlan, getCachedRecipe, deleteAllMealPlans } from '../../src/services/database';
import { loadPreferences, DEFAULT_PREFERENCES, type Preferences } from '../../src/services/preferences';
import { RecipeDetailModal } from '../../src/components/RecipeDetailModal';
import type { MealPlan, Recipe } from '../../src/types';

// Image de fond du hero : flat-lay de produits frais. Distante, comme les images
// de recettes — l'app suppose déjà une connexion pour générer un planning.
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80';

const COOK_TIME_LABELS: Record<Preferences['cookTime'], string> = {
  any: '', // pas de contrainte -> pas de pastille
  rapide: '⚡ Rapide',
  moyen: '⏲ Moyen',
  long: '🔥 Mijoté',
};

const DIET_LABELS: Record<Preferences['diet'], string> = {
  any: '',
  vegetarian: '🌿 Végétarien',
  vegan: '🌱 Végan',
};

function durationLabel(days: number): string {
  if (days === 1) return '1 jour';
  if (days === 7) return '1 semaine';
  return `${days} jours`;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour 👋';
  if (h < 18) return 'Bon après-midi ☀️';
  return 'Bonsoir 🌙';
}

// Étapes affichées dans l'état vide (aucun planning) pour combler l'espace et
// expliquer le fonctionnement d'un coup d'œil.
const STEPS = [
  { icon: '🍳', title: 'Des recettes pour ton foyer', text: 'On sélectionne des repas selon tes préférences.' },
  { icon: '📅', title: 'Un planning jour par jour', text: 'Midi et soir, répartis automatiquement.' },
  { icon: '🧺', title: 'Ta liste de courses', text: 'Générée et triée par recette, prête à cocher.' },
];

export default function PlanningScreen() {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [recipesById, setRecipesById] = useState<Record<number, Recipe>>({});
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const refresh = useCallback(async () => {
    const [existing, loadedPrefs] = await Promise.all([getLatestMealPlan(), loadPreferences()]);
    setPrefs(loadedPrefs);
    if (existing) {
      setPlan(existing);
      await hydrateRecipes(existing);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  async function hydrateRecipes(p: MealPlan) {
    const ids = [...new Set(p.meals.map((m) => m.recipeId))];
    const entries: Record<number, Recipe> = {};
    for (const id of ids) {
      const r = await getCachedRecipe(id);
      if (r) entries[id] = r;
    }
    setRecipesById(entries);
  }

  async function handleGenerate() {
    setLoading(true);
    try {
      const newPlan = await generateMealPlan({
        durationDays: prefs.durationDays,
        mealsPerDay: prefs.mealsPerDay,
        peopleCount: prefs.peopleCount,
        duration: prefs.cookTime,
        diet: prefs.diet,
      });
      setPlan(newPlan);
      await hydrateRecipes(newPlan);
    } catch (e: any) {
      Alert.alert('Erreur', e.message ?? 'Impossible de générer le planning.');
    } finally {
      setLoading(false);
    }
  }

  function handleDeletePlan() {
    if (!plan) return;
    Alert.alert(
      'Supprimer le planning ?',
      "L'aperçu et la liste de courses associée seront supprimés.",
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await deleteAllMealPlans();
            setPlan(null);
            setRecipesById({});
          },
        },
      ]
    );
  }

  async function handleGenerateShoppingList() {
    if (!plan) return;
    setLoading(true);
    try {
      await generateShoppingList(plan);
      router.push('/courses');
    } catch (e: any) {
      Alert.alert('Erreur', e.message ?? 'Impossible de générer la liste.');
    } finally {
      setLoading(false);
    }
  }

  // Pastilles récapitulant les préférences (masque celles à "any").
  const summaryPills = [
    `🍽 ${prefs.peopleCount} pers.`,
    `📅 ${durationLabel(prefs.durationDays)}`,
    `🥣 ${prefs.mealsPerDay} repas/jour`,
    COOK_TIME_LABELS[prefs.cookTime],
    DIET_LABELS[prefs.diet],
  ].filter(Boolean);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: spacing.xl }}
      showsVerticalScrollIndicator={false}
    >
      {/* --- Hero avec image de fond --- */}
      <ImageBackground source={{ uri: HERO_IMAGE }} style={[styles.hero, { paddingTop: insets.top + spacing.lg }]}>
        <View style={styles.heroOverlay} />
        <View style={styles.heroContent}>
          <Text style={styles.heroGreeting}>{greeting()}</Text>
          <Text style={styles.heroTitle}>Que mange-t-on{'\n'}cette semaine ?</Text>
          <Text style={styles.heroSubtitle}>
            Un planning et une liste de courses générés pour toi, en un geste.
          </Text>
        </View>
      </ImageBackground>

      {/* --- Carte flottante : récap des préférences + CTA --- */}
      <View style={styles.sheet}>
        <View style={styles.recapHeader}>
          <Text style={typography.label}>TON FOYER</Text>
          <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
            <Text style={styles.editLink}>Modifier</Text>
          </Pressable>
        </View>
        <View style={styles.pillWrap}>
          {summaryPills.map((p) => (
            <View key={p} style={styles.pill}>
              <Text style={styles.pillText}>{p}</Text>
            </View>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.generateBtn, pressed && styles.generateBtnPressed]}
          onPress={handleGenerate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <Text style={styles.generateBtnText}>
              {plan ? '↻  Générer un nouveau planning' : '✨  Générer mon planning'}
            </Text>
          )}
        </Pressable>
      </View>

      {/* --- État vide : explique le fonctionnement --- */}
      {!plan && !loading && (
        <View style={styles.howSection}>
          <Text style={typography.label}>COMMENT ÇA MARCHE</Text>
          <View style={{ marginTop: spacing.md, gap: spacing.md }}>
            {STEPS.map((step, i) => (
              <View key={step.icon} style={styles.stepRow}>
                <View style={styles.stepIcon}>
                  <Text style={styles.stepEmoji}>{step.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>
                    {i + 1}. {step.title}
                  </Text>
                  <Text style={styles.stepText}>{step.text}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.tipCard}>
            <Text style={styles.tipText}>
              💡 Astuce : ajuste ton foyer dans les Réglages pour des quantités toujours justes.
            </Text>
          </View>
        </View>
      )}

      {/* --- Aperçu du planning --- */}
      {plan && (
        <View style={styles.previewSection}>
          <View style={styles.previewHeader}>
            <Text style={typography.h2}>Ton planning</Text>
            <Pressable onPress={handleDeletePlan} hitSlop={8}>
              <Text style={styles.deleteLink}>Supprimer</Text>
            </Pressable>
          </View>

          {Array.from({ length: plan.durationDays }).map((_, day) => (
            <View key={day} style={{ marginTop: spacing.lg }}>
              <Text style={styles.dayLabel}>JOUR {day + 1}</Text>
              <View style={styles.cardGrid}>
                {plan.meals
                  .filter((m) => m.dayIndex === day)
                  .map((meal) => {
                    const recipe = recipesById[meal.recipeId];
                    return (
                      <Pressable
                        key={meal.id}
                        style={({ pressed }) => [styles.mealCard, pressed && styles.mealCardPressed]}
                        onPress={() => recipe && setSelectedRecipe(recipe)}
                        disabled={!recipe}
                      >
                        {recipe?.image ? (
                          <Image source={{ uri: recipe.image }} style={styles.mealImage} />
                        ) : (
                          <View style={[styles.mealImage, styles.mealImagePlaceholder]}>
                            <Text style={styles.mealImageEmoji}>🍽️</Text>
                          </View>
                        )}
                        <View style={styles.mealCardBody}>
                          <Text style={styles.mealTitle} numberOfLines={2}>
                            {recipe ? recipe.title : '...'}
                          </Text>
                          {recipe && (
                            <Text style={styles.mealMeta}>
                              ⏱ {recipe.readyInMinutes} min · 🍽 {plan.peopleCount} pers.
                            </Text>
                          )}
                          {recipe && <Text style={styles.mealCta}>Voir la recette →</Text>}
                        </View>
                      </Pressable>
                    );
                  })}
              </View>
            </View>
          ))}

          <Pressable
            style={({ pressed }) => [styles.shoppingBtn, pressed && { opacity: 0.9 }]}
            onPress={handleGenerateShoppingList}
          >
            <Text style={styles.shoppingBtnText}>🧺  Générer la liste de courses</Text>
          </Pressable>
        </View>
      )}

      <RecipeDetailModal recipe={selectedRecipe} onClose={() => setSelectedRecipe(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },

  // Hero
  hero: {
    height: 300,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl + spacing.lg, // laisse dépasser la carte flottante
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(31, 42, 36, 0.55)', // teinte ink pour la lisibilité du texte
  },
  heroContent: { gap: spacing.sm },
  heroGreeting: { color: colors.accentSoft, fontSize: 15, fontWeight: '700' },
  heroTitle: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', letterSpacing: -0.5, lineHeight: 38 },
  heroSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 21, maxWidth: 320 },

  // Carte flottante qui chevauche le hero
  sheet: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: -spacing.xl,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  recapHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  editLink: { color: colors.primaryLight, fontWeight: '700', fontSize: 14 },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  pill: {
    backgroundColor: colors.checkedBg,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  pillText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  generateBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  generateBtnPressed: { transform: [{ scale: 0.98 }], opacity: 0.95 },
  generateBtnText: { color: colors.surface, fontWeight: '800', fontSize: 16 },

  // État vide : "comment ça marche"
  howSection: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.checkedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepEmoji: { fontSize: 22 },
  stepTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  stepText: { fontSize: 13, color: colors.inkMuted, marginTop: 2 },
  tipCard: {
    marginTop: spacing.lg,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  tipText: { fontSize: 14, color: colors.ink, lineHeight: 20 },

  // Aperçu
  previewSection: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  previewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deleteLink: { color: colors.danger, fontWeight: '700' },
  dayLabel: { ...typography.label, marginBottom: spacing.sm, color: colors.accent },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  mealCard: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  mealCardPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  mealImage: { width: '100%', height: 110, backgroundColor: colors.accentSoft },
  mealImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  mealImageEmoji: { fontSize: 32 },
  mealCardBody: { padding: spacing.md },
  mealTitle: { fontSize: 14, fontWeight: '700', color: colors.ink, lineHeight: 19 },
  mealMeta: { fontSize: 12, color: colors.inkMuted, marginTop: spacing.xs },
  mealCta: { fontSize: 12, color: colors.primaryLight, fontWeight: '700', marginTop: spacing.sm },
  shoppingBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  shoppingBtnText: { color: colors.ink, fontWeight: '800', fontSize: 16 },
});
