export interface ResolvedThemePalette {
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  signal: string;
  shock: string;
  critical: string;
  expansion: string;
  theory: string;
}

export function resolveCssVar(varName: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return val || fallback;
}

export function resolveColorToken(tokenOrColor: string | undefined, fallback: string): string {
  if (!tokenOrColor) return fallback;
  const varMatch = tokenOrColor.match(/^var\((--[^)]+)\)$/);
  if (varMatch) {
    return resolveCssVar(varMatch[1], fallback);
  }
  return tokenOrColor;
}

export function getThemePalette(): ResolvedThemePalette {
  return {
    bgCanvas: resolveCssVar('--bg-canvas', '#0b1120'),
    bgSurface: resolveCssVar('--bg-surface', '#111827'),
    bgElevated: resolveCssVar('--bg-elevated', '#1e293b'),
    borderSubtle: resolveCssVar('--border-subtle', '#1e293b'),
    borderStrong: resolveCssVar('--border-strong', '#334155'),
    textPrimary: resolveCssVar('--text-primary', '#f1f5f9'),
    textSecondary: resolveCssVar('--text-secondary', '#cbd5e1'),
    textMuted: resolveCssVar('--text-muted', '#94a3b8'),
    signal: resolveCssVar('--phys-signal', '#38bdf8'),
    shock: resolveCssVar('--phys-shock', '#f59e0b'),
    critical: resolveCssVar('--phys-critical', '#f87171'),
    expansion: resolveCssVar('--phys-expansion', '#34d399'),
    theory: resolveCssVar('--phys-theory', '#a78bfa'),
  };
}
