import { loadFont as loadArabicFont } from '@remotion/google-fonts/IBMPlexSansArabic';
import { loadFont as loadLatinFont } from '@remotion/google-fonts/Inter';
import type { ExamType, SkillTier } from './types';

const arabicFont = loadArabicFont('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['arabic'],
});

const latinFont = loadLatinFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});

export const FONT_ARABIC = `${arabicFont.fontFamily}, sans-serif`;
export const FONT_LATIN = `${latinFont.fontFamily}, sans-serif`;

export interface ExamPalette {
  primary: string;
  primaryDark: string;
  primaryGlow: string;
  primarySoft: string;
  primaryBorder: string;
  accentText: string;
}

export const SEMANTIC_COLORS = {
  // High-Contrast Bright iPad Studio
  bg: '#F8FAFC',
  dotGrid: 'rgba(15, 23, 42, 0.075)',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  surfaceShadow: '0 12px 28px rgba(15, 23, 42, 0.06)',
  borderSubtle: '#CBD5E1',

  // Maximum-Contrast Charcoal Ink
  textPrimary: '#090D16',
  textSecondary: '#334155',
  textMuted: '#475569',

  // Scene 1: Trap & Error (Crimson)
  coral: '#DC2626',
  coralSoft: '#FEF2F2',
  coralBorder: 'rgba(220, 38, 38, 0.38)',

  // Scene 2: Focus & Circles (Cobalt Blue + Electric Violet)
  royalBlue: '#1D4ED8',
  royalBlueSoft: '#EFF6FF',
  royalBlueBorder: 'rgba(29, 78, 216, 0.35)',
  violet: '#7C3AED',
  violetSoft: '#F5F3FF',

  // Scene 3: Highlighter & Trick (Fluorescent Yellow + Warm Orange)
  highlighter: '#FDE047',
  orange: '#EA580C',
  orangeSoft: '#FFF7ED',
  orangeBorder: 'rgba(234, 88, 12, 0.42)',

  // Scene 4 & 5: Patterns & Correct Answer (Rich Emerald + Mint)
  emerald: '#059669',
  emeraldBright: '#059669',
  emeraldSoft: '#ECFDF5',
  emeraldBorder: 'rgba(5, 150, 105, 0.4)',
} as const;

export function getExamPalette(
  examType: ExamType,
  skillTier: SkillTier = 'foundation'
): ExamPalette {
  if (examType === 'STEP') {
    return {
      primary: '#1D4ED8',
      primaryDark: '#1E40AF',
      primaryGlow: 'rgba(29, 78, 216, 0.14)',
      primarySoft: '#EFF6FF',
      primaryBorder: 'rgba(29, 78, 216, 0.35)',
      accentText: '#1D4ED8',
    };
  }

  if (skillTier === 'speed') {
    return {
      primary: '#7C3AED',
      primaryDark: '#6D28D9',
      primaryGlow: 'rgba(124, 58, 237, 0.14)',
      primarySoft: '#F5F3FF',
      primaryBorder: 'rgba(124, 58, 237, 0.35)',
      accentText: '#6D28D9',
    };
  }

  if (skillTier === 'elite') {
    return {
      primary: '#D97706',
      primaryDark: '#B45309',
      primaryGlow: 'rgba(217, 119, 6, 0.14)',
      primarySoft: '#FFFBEB',
      primaryBorder: 'rgba(217, 119, 6, 0.38)',
      accentText: '#B45309',
    };
  }

  // Default: 'foundation'
  return {
    primary: '#0F766E',
    primaryDark: '#115E59',
    primaryGlow: 'rgba(15, 118, 110, 0.12)',
    primarySoft: '#F0FDFA',
    primaryBorder: 'rgba(15, 118, 110, 0.35)',
    accentText: '#0F766E',
  };
}
