// Identité visuelle : carnet de cuisine / marché — vert sauge profond + safran,
// pour éviter le combo crème+terracotta trop vu sur les apps générées.
export const colors = {
  background: '#FAF7F0',
  surface: '#FFFFFF',
  ink: '#1F2A24',
  inkMuted: '#5C6B62',
  primary: '#2F4A3C', // vert sauge profond
  primaryLight: '#4A6B58',
  accent: '#E0A63A', // safran / moutarde
  accentSoft: '#F3DDA8',
  border: '#E3DCC9',
  danger: '#B4482E',
  checkedBg: '#EEF2EC',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
};

export const typography = {
  title: { fontSize: 28, fontWeight: '800' as const, color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  bodyMuted: { fontSize: 14, color: colors.inkMuted },
  label: { fontSize: 12, fontWeight: '700' as const, color: colors.inkMuted, letterSpacing: 0.8 },
};
