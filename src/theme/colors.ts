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
  background: '#070709',
  surface: '#101015',
  surfaceElevated: '#171720',
  border: '#252118',
  borderGold: '#524018',
  textPrimary: '#F7F3E8',
  textSecondary: '#C8BFA8',
  textMuted: '#7E7666',
  primary: '#D4AF37',
  primaryBright: '#F2D272',
  primaryTextOnGold: '#0A0907',
  primarySoft: 'rgba(212, 175, 55, 0.14)',
  income: '#34D399',
  incomeSoft: 'rgba(52, 211, 153, 0.14)',
  expense: '#FB7185',
  expenseSoft: 'rgba(251, 113, 133, 0.14)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.15)',
  tabBar: '#0B0B0F',
  heroBg: '#12100B',
  heroBorder: '#5A461B',
  heroText: '#FBF7EC',
  heroSubtle: '#E5C76B',
  glassBg: 'rgba(18, 17, 22, 0.68)',
  glassHeaderBg: 'rgba(10, 10, 14, 0.74)',
  glassBorder: 'rgba(242, 210, 114, 0.24)',
  glassTopHighlight: 'rgba(255, 255, 255, 0.22)',
  glassActivePill: 'rgba(212, 175, 55, 0.22)',
  glassActiveBorder: 'rgba(242, 210, 114, 0.48)',
};

export const LIGHT_THEME: ThemeColors = {
  isDark: false,
  background: '#F7F4EC',
  surface: '#FFFFFF',
  surfaceElevated: '#FBF9F4',
  border: '#E6DFCE',
  borderGold: '#C9A227',
  textPrimary: '#14120D',
  textSecondary: '#4E4738',
  textMuted: '#8B826E',
  primary: '#B5891C',
  primaryBright: '#D4AF37',
  primaryTextOnGold: '#FFFFFF',
  primarySoft: 'rgba(181, 137, 28, 0.12)',
  income: '#059669',
  incomeSoft: '#ECFDF5',
  expense: '#E11D48',
  expenseSoft: '#FFF1F2',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  tabBar: '#FFFFFF',
  heroBg: '#11100C',
  heroBorder: '#6B5420',
  heroText: '#FBF7EC',
  heroSubtle: '#E5C76B',
  glassBg: 'rgba(255, 253, 248, 0.72)',
  glassHeaderBg: 'rgba(250, 248, 243, 0.78)',
  glassBorder: 'rgba(181, 137, 28, 0.28)',
  glassTopHighlight: 'rgba(255, 255, 255, 0.85)',
  glassActivePill: 'rgba(181, 137, 28, 0.16)',
  glassActiveBorder: 'rgba(181, 137, 28, 0.45)',
};
