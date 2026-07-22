import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { colors, spacing, radius, typography } from '../../src/theme';
import {
  loadPreferences,
  savePreferences,
  resetPreferences,
  DEFAULT_PREFERENCES,
  type Preferences,
} from '../../src/services/preferences';
import type { MealDuration, MealDiet } from '../../src/utils/mealPlanGenerator';
import { countCachedRecipes, clearOrphanRecipes } from '../../src/services/database';

const DURATION_PRESETS: { label: string; value: number }[] = [
  { label: '1 jour', value: 1 },
  { label: '3 jours', value: 3 },
  { label: 'Semaine', value: 7 },
];

const COOK_TIME_OPTIONS: { label: string; value: MealDuration }[] = [
  { label: 'Peu importe', value: 'any' },
  { label: 'Rapide', value: 'rapide' },
  { label: 'Moyen', value: 'moyen' },
  { label: 'Long', value: 'long' },
];

const DIET_OPTIONS: { label: string; value: MealDiet }[] = [
  { label: 'Tout', value: 'any' },
  { label: 'Végétarien', value: 'vegetarian' },
  { label: 'Végan', value: 'vegan' },
];

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      hitSlop={4}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Stepper({
  value,
  onChange,
  min = 1,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
}) {
  return (
    <View style={styles.stepperRow}>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(Math.max(min, value - 1))}>
        <Text style={styles.stepperBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value + 1)}>
        <Text style={styles.stepperBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

export default function SettingsScreen() {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [cacheCount, setCacheCount] = useState(0);
  const [savedFlash, setSavedFlash] = useState(false);

  const refresh = useCallback(async () => {
    const [loaded, count] = await Promise.all([loadPreferences(), countCachedRecipes()]);
    setPrefs(loaded);
    setCacheCount(count);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  // Persiste immédiatement à chaque changement : les réglages n'ont pas de bouton
  // « Enregistrer », ils s'appliquent au prochain planning. Un flash « Enregistré »
  // confirme que la préférence a bien été prise en compte.
  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next).then(() => {
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 1200);
      });
      return next;
    });
  }, []);

  function handleReset() {
    Alert.alert('Réinitialiser les préférences ?', 'Les réglages reviendront aux valeurs par défaut.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Réinitialiser',
        style: 'destructive',
        onPress: async () => {
          await resetPreferences();
          setPrefs(DEFAULT_PREFERENCES);
        },
      },
    ]);
  }

  function handleClearCache() {
    Alert.alert(
      'Vider le cache des recettes ?',
      'Les recettes traduites non utilisées par un planning seront supprimées. Les recettes de ton planning actuel sont conservées.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Vider',
          style: 'destructive',
          onPress: async () => {
            const removed = await clearOrphanRecipes();
            setCacheCount((c) => Math.max(0, c - removed));
            Alert.alert('Cache vidé', `${removed} recette${removed > 1 ? 's' : ''} supprimée${removed > 1 ? 's' : ''}.`);
          },
        },
      ]
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg }}>
      <View style={styles.titleRow}>
        <Text style={typography.title}>Réglages</Text>
        {savedFlash && (
          <View style={styles.savedBadge}>
            <Text style={styles.savedBadgeText}>Enregistré ✓</Text>
          </View>
        )}
      </View>
      <Text style={[typography.bodyMuted, { marginTop: spacing.xs, marginBottom: spacing.lg }]}>
        Ces préférences pré-remplissent l'écran Planning. Configure ton foyer une fois,
        puis génère tes plannings en un geste.
      </Text>

      {/* --- Foyer --- */}
      <Text style={typography.label}>TAILLE DU FOYER</Text>
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.body}>Nombre de personnes</Text>
            <Text style={typography.bodyMuted}>Les quantités sont mises à l'échelle.</Text>
          </View>
          <Stepper value={prefs.peopleCount} onChange={(n) => update({ peopleCount: n })} min={1} />
        </View>
        <View style={styles.divider} />
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.body}>Repas par jour</Text>
            <Text style={typography.bodyMuted}>Minimum 2 (midi + soir).</Text>
          </View>
          <Stepper value={prefs.mealsPerDay} onChange={(n) => update({ mealsPerDay: n })} min={2} />
        </View>
      </View>

      {/* --- Durée par défaut --- */}
      <Text style={[typography.label, { marginTop: spacing.xl }]}>DURÉE PAR DÉFAUT</Text>
      <View style={styles.chipWrap}>
        {DURATION_PRESETS.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={prefs.durationDays === opt.value}
            onPress={() => update({ durationDays: opt.value })}
          />
        ))}
      </View>

      {/* --- Temps de préparation --- */}
      <Text style={[typography.label, { marginTop: spacing.xl }]}>TEMPS DE PRÉPARATION</Text>
      <View style={styles.chipWrap}>
        {COOK_TIME_OPTIONS.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={prefs.cookTime === opt.value}
            onPress={() => update({ cookTime: opt.value })}
          />
        ))}
      </View>

      {/* --- Régime --- */}
      <Text style={[typography.label, { marginTop: spacing.xl }]}>RÉGIME PRÉFÉRÉ</Text>
      <View style={styles.chipWrap}>
        {DIET_OPTIONS.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={prefs.diet === opt.value}
            onPress={() => update({ diet: opt.value })}
          />
        ))}
      </View>

      {/* --- Données --- */}
      <Text style={[typography.label, { marginTop: spacing.xl }]}>DONNÉES</Text>
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.body}>Recettes en cache</Text>
            <Text style={typography.bodyMuted}>
              Traductions stockées pour éviter de réinterroger l'API.
            </Text>
          </View>
          <Text style={styles.cacheCount}>{cacheCount}</Text>
        </View>
        <View style={styles.divider} />
        <Pressable style={styles.actionRow} onPress={handleClearCache}>
          <Text style={styles.actionText}>Vider le cache inutilisé</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable style={styles.actionRow} onPress={handleReset}>
          <Text style={[styles.actionText, styles.actionDanger]}>Réinitialiser mes préférences</Text>
        </Pressable>
      </View>

      <Text style={[typography.bodyMuted, { marginTop: spacing.xl, textAlign: 'center' }]}>
        Courses · planning de repas & liste de courses automatiques
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  savedBadge: {
    backgroundColor: colors.checkedBg,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
  },
  savedBadgeText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  divider: { height: 1, backgroundColor: colors.border },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.ink, fontWeight: '600' },
  chipTextActive: { color: colors.surface },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { fontSize: 20, color: colors.primary, fontWeight: '700' },
  stepperValue: { fontSize: 18, fontWeight: '800', color: colors.ink, minWidth: 28, textAlign: 'center' },
  cacheCount: { fontSize: 20, fontWeight: '800', color: colors.accent },
  actionRow: { paddingVertical: spacing.md },
  actionText: { fontSize: 15, color: colors.primary, fontWeight: '600' },
  actionDanger: { color: colors.danger },
});
