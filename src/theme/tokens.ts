/**
 * Design tokens (PO Decision 1A / UX-D05).
 * Brand colours approved; typography & contrast remain provisional pending UX audit.
 */
export const tokens = {
  colors: {
    brandDeepBlue: '#000066',
    brandCyan: '#03FEFE',
    brandWhite: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted: '#F5F7FA',
    textPrimary: '#1A1A1A',
    textSecondary: '#4A4A4A',
    textOnBrand: '#FFFFFF',
    border: '#E0E4EA',
    danger: '#B00020',
    success: '#2E7D32',
    warning: '#B26A00',
  },
  typography: {
    fontFamily: undefined as string | undefined,
    sizeXs: 12,
    sizeSm: 14,
    sizeMd: 16,
    sizeLg: 20,
    sizeXl: 28,
    sizeXxl: 40,
    lineHeightMd: 22,
  },
  spacing: {
    space1: 4,
    space2: 8,
    space3: 12,
    space4: 16,
    space5: 24,
    space6: 32,
  },
  touch: {
    minTouch: 48,
  },
  radii: {
    radiusSm: 8,
    radiusMd: 12,
    radiusLg: 20,
  },
  shadow: {
    shadowSoft: {
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: {width: 0, height: 2},
      elevation: 2,
    },
  },
  dark: {
    darkSurface: '#0F1114',
    darkSurfaceMuted: '#1A1D22',
    darkTextPrimary: '#F5F7FA',
    darkTextSecondary: '#B0B5BC',
    darkBorder: '#2A2F36',
  },
} as const;

export type Tokens = typeof tokens;

export type ThemeColors = {
  brandDeepBlue: string;
  brandCyan: string;
  brandWhite: string;
  surface: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  textOnBrand: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
};

export function colorsForMode(mode: 'light' | 'dark'): ThemeColors {
  if (mode === 'dark') {
    return {
      brandDeepBlue: tokens.colors.brandDeepBlue,
      brandCyan: tokens.colors.brandCyan,
      brandWhite: tokens.colors.brandWhite,
      surface: tokens.dark.darkSurface,
      surfaceMuted: tokens.dark.darkSurfaceMuted,
      textPrimary: tokens.dark.darkTextPrimary,
      textSecondary: tokens.dark.darkTextSecondary,
      textOnBrand: tokens.colors.textOnBrand,
      border: tokens.dark.darkBorder,
      danger: tokens.colors.danger,
      success: tokens.colors.success,
      warning: tokens.colors.warning,
    };
  }
  return {...tokens.colors};
}
