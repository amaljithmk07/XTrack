export interface ThemeColors {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceLow: string;
  surfaceVariant: string;
  border: string;
  borderGold: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryBright: string;
  primaryTextOnGold: string;
  primarySoft: string;
  income: string;
  incomeSoft: string;
  incomeBadgeText: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  tabBar: string;
  heroBg: string;
  heroContainer: string;
  heroBorder: string;
  heroText: string;
  heroSubtle: string;
  glassBg: string;
  glassHeaderBg: string;
  glassBorder: string;
  glassTopHighlight: string;
  glassActivePill: string;
  glassActiveBorder: string;
}

/**
 * Stitch "XTrack Precision Ledger" Light & Dark Theme Palettes.
 * Nordic Slate (#F7FAFD) + Deep Cobalt (#0037B0) + Emerald Mint (#006C4E) in Light,
 * Obsidian Slate (#101416) + Luminous Cobalt (#1D4ED8 / #B7C4FF) + Mint (#7BD8B1) in Dark.
 */
export const LIGHT_THEME: ThemeColors = {
  isDark: false,
  background: '#F7FAFD',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F4F7',
  surfaceLow: '#F1F4F7',
  surfaceVariant: '#E0E1F4',
  border: '#C4C5D7',
  borderGold: 'rgba(0, 55, 176, 0.28)',
  textPrimary: '#181C1E',
  textSecondary: '#434655',
  textMuted: '#747686',
  primary: '#0037B0',
  primaryBright: '#1D4ED8',
  primaryTextOnGold: '#FFFFFF',
  primarySoft: '#E0E1F4',
  income: '#006C4E',
  incomeSoft: '#97F5CC',
  incomeBadgeText: '#007353',
  expense: '#BA1A1A',
  expenseSoft: '#FFDAD6',
  warning: '#7F2500',
  warningSoft: 'rgba(167, 52, 0, 0.14)',
  tabBar: '#FFFFFF',
  heroBg: '#0037B0',
  heroContainer: '#1D4ED8',
  heroBorder: '#1D4ED8',
  heroText: '#FFFFFF',
  heroSubtle: '#CAD3FF',
  glassBg: 'rgba(255, 255, 255, 0.94)',
  glassHeaderBg: 'rgba(247, 250, 253, 0.92)',
  glassBorder: '#C4C5D7',
  glassTopHighlight: 'rgba(255, 255, 255, 0.96)',
  glassActivePill: '#0037B0',
  glassActiveBorder: '#1D4ED8',
};

export const DARK_THEME: ThemeColors = {
  isDark: true,
  background: '#101416',
  surface: '#181C1E',
  surfaceElevated: '#1C2023',
  surfaceLow: '#0B0F11',
  surfaceVariant: '#23293A',
  border: '#323744',
  borderGold: 'rgba(183, 196, 255, 0.34)',
  textPrimary: '#E0E3E6',
  textSecondary: '#C4C5D7',
  textMuted: '#8E90A0',
  primary: '#1D4ED8',
  primaryBright: '#B7C4FF',
  primaryTextOnGold: '#FFFFFF',
  primarySoft: 'rgba(29, 78, 216, 0.24)',
  income: '#7BD8B1',
  incomeSoft: '#017756',
  incomeBadgeText: '#9DFBD1',
  expense: '#FFB4AB',
  expenseSoft: 'rgba(147, 0, 10, 0.38)',
  warning: '#FFB59C',
  warningSoft: 'rgba(167, 52, 0, 0.28)',
  tabBar: '#181C1E',
  heroBg: '#122B72',
  heroContainer: '#1D4ED8',
  heroBorder: 'rgba(183, 196, 255, 0.32)',
  heroText: '#FFFFFF',
  heroSubtle: '#CAD3FF',
  glassBg: 'rgba(24, 28, 30, 0.92)',
  glassHeaderBg: 'rgba(16, 20, 22, 0.92)',
  glassBorder: '#3B404E',
  glassTopHighlight: 'rgba(183, 196, 255, 0.16)',
  glassActivePill: '#1D4ED8',
  glassActiveBorder: '#B7C4FF',
};
