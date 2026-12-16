export interface ThemeColors {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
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
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  tabBar: string;
  heroBg: string;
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

export const DARK_THEME: ThemeColors = {
  isDark: true,
  background: '#050507',
  surface: '#0E0E13',
  surfaceElevated: '#16161D',
  border: 'rgba(255, 255, 255, 0.08)',
  borderGold: 'rgba(232, 198, 108, 0.30)',
  textPrimary: '#F8F6F0',
  textSecondary: '#B9B4A6',
  textMuted: '#736E63',
  primary: '#DFB94C',
  primaryBright: '#F7DD8D',
  primaryTextOnGold: '#090806',
  primarySoft: 'rgba(223, 185, 76, 0.13)',
  income: '#34D399',
  incomeSoft: 'rgba(52, 211, 153, 0.13)',
  expense: '#FB7185',
  expenseSoft: 'rgba(251, 113, 133, 0.13)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  tabBar: '#0A0A0E',
  heroBg: '#0E0D0A',
  heroBorder: 'rgba(232, 198, 108, 0.34)',
  heroText: '#FCFBF7',
  heroSubtle: '#DEC06A',
  glassBg: 'rgba(18, 18, 24, 0.72)',
  glassHeaderBg: 'rgba(9, 9, 13, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  glassTopHighlight: 'rgba(255, 255, 255, 0.24)',
  glassActivePill: 'rgba(223, 185, 76, 0.18)',
  glassActiveBorder: 'rgba(247, 221, 141, 0.42)',
};

export const LIGHT_THEME: ThemeColors = {
  isDark: false,
  background: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceElevated: '#FAF8F3',
  border: 'rgba(20, 18, 13, 0.08)',
  borderGold: 'rgba(181, 137, 28, 0.32)',
  textPrimary: '#12110E',
  textSecondary: '#544F45',
  textMuted: '#8B8477',
  primary: '#B5891C',
  primaryBright: '#D4AF37',
  primaryTextOnGold: '#FFFFFF',
  primarySoft: 'rgba(181, 137, 28, 0.10)',
  income: '#059669',
  incomeSoft: '#ECFDF5',
  expense: '#E11D48',
  expenseSoft: '#FFF1F2',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  tabBar: '#FFFFFF',
  heroBg: '#0F0E0A',
  heroBorder: 'rgba(223, 185, 76, 0.38)',
  heroText: '#FCFBF7',
  heroSubtle: '#DEC06A',
  glassBg: 'rgba(255, 254, 250, 0.78)',
  glassHeaderBg: 'rgba(246, 244, 239, 0.82)',
  glassBorder: 'rgba(20, 18, 13, 0.10)',
  glassTopHighlight: 'rgba(255, 255, 255, 0.90)',
  glassActivePill: 'rgba(181, 137, 28, 0.14)',
  glassActiveBorder: 'rgba(181, 137, 28, 0.38)',
};
