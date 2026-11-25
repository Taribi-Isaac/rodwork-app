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
    /** Placeholder / hint text — WCAG AA on white (≥ #666). */
    textPlaceholder: '#666666',
    textOnBrand: '#FFFFFF',
    border: '#E0E4EA',
    danger: '#B00020',
    success: '#2E7D32',
    warning: '#B26A00',
    /** Lighter deep-blue for primary-button gradient end (solid fallback). */
    brandDeepBlueLight: '#001A99',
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
  /**
   * Neumorphic-style card elevation.
   * soft = floating search / result rows; elevated = primary CTAs / mic.
   * No linear-gradient dependency — solid brandDeepBlue for buttons.
   */
  shadow: {
    soft: {
      shadowColor: '#000066',
      shadowOpacity: 0.1,
      shadowRadius: 10,
      shadowOffset: {width: 0, height: 3},
      elevation: 3,
    },
    elevated: {
      shadowColor: '#000066',
      shadowOpacity: 0.22,
      shadowRadius: 16,
      shadowOffset: {width: 0, height: 6},
      elevation: 8,
    },
    /** @deprecated use soft */
    shadowSoft: {
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: {width: 0, height: 2},
      elevation: 2,
    },
  },
  /** Primary button fill — solid until react-native-linear-gradient is added. */
  gradients: {
    primaryButton: {
      start: '#000066',
      end: '#001A99',
      /** Use this when gradient libs are unavailable. */
      solid: '#000066',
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
  textPlaceholder: string;
  textOnBrand: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
  brandDeepBlueLight: string;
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
      textPlaceholder: tokens.dark.darkTextSecondary,
      textOnBrand: tokens.colors.textOnBrand,
      border: tokens.dark.darkBorder,
      danger: tokens.colors.danger,
      success: tokens.colors.success,
      warning: tokens.colors.warning,
      brandDeepBlueLight: tokens.colors.brandDeepBlueLight,
    };
  }
  return {...tokens.colors};
}
