import { useCallback, useState } from 'react';
import { View, Text, SectionList, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { colors, spacing, radius, typography } from '../../src/theme';
import { getLatestShoppingList, updateShoppingListItemChecked } from '../../src/services/database';
import type { ShoppingList } from '../../src/types';

// Arrondi au supérieur, sans décimales (on ne peut pas acheter 236,59 ml -> 237)
function formatAmount(amount: number): string {
  return String(Math.ceil(amount));
}

export default function CoursesScreen() {
  const [list, setList] = useState<ShoppingList | null>(null);

  const load = useCallback(async () => {
    const latest = await getLatestShoppingList();
    // Une liste générée avant le regroupement par recette est stockée à plat :
    // on ignore ces sections invalides (l'utilisateur devra régénérer).
    if (latest) {
      latest.sections = (latest.sections ?? []).filter(
        (s) => Array.isArray(s?.items) && typeof s?.recipeTitle === 'string'
      );
    }
    setList(latest);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function toggleItem(sectionIndex: number, itemIndex: number) {
    if (!list) return;
    const sections = list.sections.map((s) => ({ ...s, items: [...s.items] }));
    const item = sections[sectionIndex].items[itemIndex];
    sections[sectionIndex].items[itemIndex] = { ...item, checked: !item.checked };
    setList({ ...list, sections });
    await updateShoppingListItemChecked(list.id, sectionIndex, itemIndex, !item.checked);
  }

  if (!list || list.sections.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={typography.h2}>Pas encore de liste</Text>
        <Text style={[typography.bodyMuted, { marginTop: spacing.xs, textAlign: 'center' }]}>
          Génère un planning de repas dans l'onglet Planning pour créer ta liste de
          courses automatiquement.
        </Text>
      </View>
    );
  }

  const remaining = list.sections.reduce(
    (n, s) => n + s.items.filter((i) => !i.checked).length,
    0
  );

  // SectionList a besoin de { title, data } ; on garde sectionIndex pour le toggle.
  const sections = list.sections.map((s, sectionIndex) => ({
    title: s.recipeTitle,
    occurrences: s.occurrences,
    sectionIndex,
    data: s.items,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={typography.title}>Liste de courses</Text>
        <Text style={typography.bodyMuted}>
          {remaining} article{remaining > 1 ? 's' : ''} restant{remaining > 1 ? 's' : ''}
        </Text>
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(_, idx) => String(idx)}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0 }}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionTitle}>
            {section.title}
            {section.occurrences > 1 ? `  ×${section.occurrences}` : ''}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <Pressable
            style={styles.row}
            onPress={() => toggleItem(section.sectionIndex, index)}
          >
            <View style={[styles.checkbox, item.checked && styles.checkboxChecked]}>
              {item.checked && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.body, item.checked && styles.strikethrough]}>
                {item.name}
              </Text>
            </View>
            <Text style={typography.bodyMuted}>
              {formatAmount(item.amount)} {item.unit}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  sectionTitle: {
    ...typography.h2,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    color: colors.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.primary },
  checkmark: { color: colors.surface, fontWeight: '800', fontSize: 14 },
  strikethrough: { textDecorationLine: 'line-through', color: colors.inkMuted },
});
