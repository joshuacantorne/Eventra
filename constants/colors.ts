export const COLORS = {
  primary: '#2563EB',
  primaryDark: '#1E40AF',
  primaryLight: '#EFF6FF',
  primaryBright: '#3B82F6',

  secondary: '#06B6D4',
  secondaryLight: '#ECFEFF',

  navy: '#0F172A',
  navyLight: '#1E293B',

  background: '#F4F7FC',
  backgroundAlt: '#E2E8F0',
  backgroundSoft: '#F8FAFC',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  surfaceTint: '#F1F5F9',

  navAccent: '#2563EB',
  navTextInactive: '#64748B',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  textOnPrimary: '#FFFFFF',
  textOnLight: '#1E40AF',

  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  borderDark: '#CBD5E1',

  success: '#059669',
  successBg: '#D1FAE5',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  info: '#2563EB',
  infoBg: '#DBEAFE',

  shadow: 'rgba(15, 23, 42, 0.08)',
  overlay: 'rgba(15, 23, 42, 0.58)',
} as const;

export const GRADIENTS = {
  hero: ['#0F172A', '#1D4ED8', '#2563EB'],
  action: ['#2563EB', '#06B6D4'],
  success: ['#059669', '#10B981'],
  warm: ['#D97706', '#F59E0B'],
  danger: ['#B91C1C', '#EF4444'],
} as const;

export const RADIUS = { sm: 10, md: 14, lg: 20, xl: 28 } as const;

export const SHADOW = {
  shadowColor: '#0F172A',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;