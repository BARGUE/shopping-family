import { Modal, View, Text, StyleSheet, ScrollView, Pressable, Image } from 'react-native';
import { colors, spacing, radius, typography } from '../theme';
import type { Recipe } from '../types';

// Arrondi lisible : 2 décimales max, sans zéros inutiles (0.5, 2, 12.25).
function formatAmount(amount: number): string {
  return String(Math.round(amount * 100) / 100);
}

export function RecipeDetailModal({
  recipe,
  onClose,
}: {
  recipe: Recipe | null;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={!!recipe}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {recipe && (
          <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
            {/* Image d'en-tête + bouton fermer */}
            <View>
              {recipe.image ? (
                <Image source={{ uri: recipe.image }} style={styles.hero} />
              ) : (
                <View style={[styles.hero, styles.heroPlaceholder]}>
                  <Text style={{ fontSize: 40 }}>🍽️</Text>
                </View>
              )}
              <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                <Text style={styles.closeBtnText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.body}>
              <Text style={typography.title}>{recipe.title}</Text>
              <Text style={[typography.bodyMuted, { marginTop: spacing.xs }]}>
                ⏱ {recipe.readyInMinutes} min · 🍽 {recipe.servings} portion
                {recipe.servings > 1 ? 's' : ''}
              </Text>

              {/* Ingrédients avec photos */}
              <Text style={[typography.label, { marginTop: spacing.xl }]}>INGRÉDIENTS</Text>
              <View style={styles.card}>
                {recipe.ingredients.map((ing, i) => (
                  <View key={`${ing.id}-${i}`}>
                    {i > 0 && <View style={styles.divider} />}
                    <View style={styles.ingredientRow}>
                      {ing.image ? (
                        <Image source={{ uri: ing.image }} style={styles.ingredientImg} />
                      ) : (
                        <View style={[styles.ingredientImg, styles.ingredientImgPlaceholder]}>
                          <Text style={{ fontSize: 16 }}>🥄</Text>
                        </View>
                      )}
                      <Text style={[typography.body, { flex: 1 }]}>{ing.name}</Text>
                      {(ing.amount > 0 || ing.unit) && (
                        <Text style={styles.qty}>
                          {ing.amount > 0 ? formatAmount(ing.amount) : ''} {ing.unit}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>

              {/* Étapes de préparation */}
              <Text style={[typography.label, { marginTop: spacing.xl }]}>PRÉPARATION</Text>
              {recipe.instructions.length > 0 ? (
                <View style={{ marginTop: spacing.sm, gap: spacing.md }}>
                  {recipe.instructions.map((step, i) => (
                    <View key={i} style={styles.stepRow}>
                      <View style={styles.stepBadge}>
                        <Text style={styles.stepBadgeText}>{i + 1}</Text>
                      </View>
                      <Text style={[typography.body, { flex: 1, lineHeight: 21 }]}>{step}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[typography.bodyMuted, { marginTop: spacing.sm }]}>
                  Aucune étape détaillée n'est disponible pour cette recette.
                </Text>
              )}
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  hero: { width: '100%', height: 220, backgroundColor: colors.accentSoft },
  heroPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  closeBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(31, 42, 36, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  body: { padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  divider: { height: 1, backgroundColor: colors.border },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  ingredientImg: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.background },
  ingredientImgPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  qty: { ...typography.bodyMuted, fontWeight: '600' },
  stepRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepBadgeText: { color: colors.surface, fontWeight: '800', fontSize: 13 },
});
