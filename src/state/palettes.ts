export interface PaletteTokens {
  parentBar: string;
  primaryBar: string;
  progressFill: string;
  remainingBar: string;
  completedBar: string;
  delayedBar: string;
  milestone: string;
  todayLine: string;
  gridline: string;
  weekendBg: string;
  headerBg: string;
  headerText: string;
  rowText: string;
  barText: string;
  canvasBg: string;
  dependencyLine: string;
}

export interface ColorPalette {
  id: string;
  name: string;
  isBuiltIn: boolean;
  swatches: string[];
  tokens: PaletteTokens;
}

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function isValidHex(hex: string): boolean {
  return HEX_COLOR_REGEX.test(hex.trim());
}

export function normalizeHex(hex: string, fallback = '#000000'): string {
  const trimmed = hex.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): {r: number; g: number; b: number} | null {
  if (!isValidHex(hex)) return null;
  const clean = hex.slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(rgb.r);
  const g = toLinear(rgb.g);
  const b = toLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export interface ContrastCheckItem {
  pairKey: string;
  fg: string;
  bg: string;
  ratio: number;
  passesAA: boolean;
}

export function evaluatePaletteContrast(tokens: PaletteTokens): ContrastCheckItem[] {
  const checks: Array<{pairKey: string; fg: string; bg: string}> = [
    {pairKey: 'barText / primaryBar', fg: tokens.barText, bg: tokens.primaryBar},
    {pairKey: 'barText / progressFill', fg: tokens.barText, bg: tokens.progressFill},
    {pairKey: 'barText / parentBar', fg: tokens.barText, bg: tokens.parentBar},
    {pairKey: 'headerText / headerBg', fg: tokens.headerText, bg: tokens.headerBg},
    {pairKey: 'rowText / canvasBg', fg: tokens.rowText, bg: tokens.canvasBg},
  ];

  return checks.map((c) => {
    const ratio = getContrastRatio(c.fg, c.bg);
    return {
      ...c,
      ratio,
      passesAA: ratio >= 4.5,
    };
  });
}

export const BUILT_IN_PALETTES: ColorPalette[] = [
  {
    id: 'nordic-blue-luxury',
    name: 'Nordic Blue Luxury',
    isBuiltIn: true,
    swatches: ['#0F172A', '#1D4ED8', '#3B82F6', '#93C5FD', '#DBEAFE', '#F8FAFF'],
    tokens: {
      parentBar: '#0F172A',
      primaryBar: '#3B82F6',
      progressFill: '#1D4ED8',
      remainingBar: '#93C5FD',
      completedBar: '#1D4ED8',
      delayedBar: '#DC2626',
      milestone: '#0F172A',
      todayLine: '#1D4ED8',
      gridline: '#DBEAFE',
      weekendBg: '#F8FAFF',
      headerBg: '#0F172A',
      headerText: '#F8FAFF',
      rowText: '#0F172A',
      barText: '#FFFFFF',
      canvasBg: '#FFFFFF',
      dependencyLine: '#64748B',
    },
  },
  {
    id: 'chrome-storm',
    name: 'Chrome Storm',
    isBuiltIn: true,
    swatches: ['#101316', '#282D32', '#505961', '#858F99', '#C1CAD2', '#F1F4F6'],
    tokens: {
      parentBar: '#101316',
      primaryBar: '#505961',
      progressFill: '#282D32',
      remainingBar: '#858F99',
      completedBar: '#282D32',
      delayedBar: '#B91C1C',
      milestone: '#101316',
      todayLine: '#282D32',
      gridline: '#C1CAD2',
      weekendBg: '#F1F4F6',
      headerBg: '#101316',
      headerText: '#F1F4F6',
      rowText: '#101316',
      barText: '#FFFFFF',
      canvasBg: '#FFFFFF',
      dependencyLine: '#858F99',
    },
  },
  {
    id: 'teal-mint-luxury',
    name: 'Teal Mint Luxury',
    isBuiltIn: true,
    swatches: ['#0B3D3B', '#115E59', '#14B8A6', '#5EEAD4', '#CFFAFE', '#F0FDFA'],
    tokens: {
      parentBar: '#0B3D3B',
      primaryBar: '#14B8A6',
      progressFill: '#115E59',
      remainingBar: '#5EEAD4',
      completedBar: '#115E59',
      delayedBar: '#DC2626',
      milestone: '#0B3D3B',
      todayLine: '#115E59',
      gridline: '#CFFAFE',
      weekendBg: '#F0FDFA',
      headerBg: '#0B3D3B',
      headerText: '#F0FDFA',
      rowText: '#0B3D3B',
      barText: '#FFFFFF',
      canvasBg: '#FFFFFF',
      dependencyLine: '#115E59',
    },
  },
  {
    id: 'military-green',
    name: 'Military Green',
    isBuiltIn: true,
    swatches: ['#17251F', '#344B3A', '#65745A', '#A6A078', '#D6C99A', '#F1EBDD'],
    tokens: {
      parentBar: '#17251F',
      primaryBar: '#65745A',
      progressFill: '#344B3A',
      remainingBar: '#A6A078',
      completedBar: '#344B3A',
      delayedBar: '#B45309',
      milestone: '#17251F',
      todayLine: '#344B3A',
      gridline: '#D6C99A',
      weekendBg: '#F1EBDD',
      headerBg: '#17251F',
      headerText: '#F1EBDD',
      rowText: '#17251F',
      barText: '#FFFFFF',
      canvasBg: '#FCFBF7',
      dependencyLine: '#65745A',
    },
  },
  {
    id: 'pastel-suave',
    name: 'Pastel Suave',
    isBuiltIn: true,
    swatches: ['#A5B4FC', '#93C5FD', '#86EFAC', '#FDE68A', '#FCA5A5'],
    tokens: {
      parentBar: '#A5B4FC',
      primaryBar: '#93C5FD',
      progressFill: '#A5B4FC',
      remainingBar: '#DBEAFE',
      completedBar: '#86EFAC',
      delayedBar: '#FCA5A5',
      milestone: '#FDE68A',
      todayLine: '#EF4444',
      gridline: '#E2E8F0',
      weekendBg: '#F8FAFC',
      headerBg: '#EEF2FF',
      headerText: '#1E293B',
      rowText: '#1E293B',
      barText: '#1E293B',
      canvasBg: '#FFFFFF',
      dependencyLine: '#94A3B8',
    },
  },
  {
    id: 'corporativo-classico',
    name: 'Corporativo Clássico (Status / Tráfego)',
    isBuiltIn: true,
    swatches: ['#1B365D', '#4A90E2', '#10B981', '#EF4444', '#8B5CF6'],
    tokens: {
      parentBar: '#1B365D',
      primaryBar: '#4A90E2',
      progressFill: '#1B365D',
      remainingBar: '#93C5FD',
      completedBar: '#10B981',
      delayedBar: '#EF4444',
      milestone: '#8B5CF6',
      todayLine: '#EF4444',
      gridline: '#E2E8F0',
      weekendBg: '#F8FAFC',
      headerBg: '#1B365D',
      headerText: '#FFFFFF',
      rowText: '#1E293B',
      barText: '#FFFFFF',
      canvasBg: '#FFFFFF',
      dependencyLine: '#64748B',
    },
  },
];

export function deriveSwatches(tokens: PaletteTokens): string[] {
  return [
    tokens.parentBar,
    tokens.progressFill,
    tokens.primaryBar,
    tokens.completedBar,
    tokens.delayedBar,
    tokens.milestone,
  ];
}

export function createCustomPaletteFrom(
  base: ColorPalette,
  name: string,
): ColorPalette {
  const tokens = {...base.tokens};
  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    isBuiltIn: false,
    swatches: deriveSwatches(tokens),
    tokens,
  };
}

export function validateImportedPalettes(raw: unknown): ColorPalette[] | null {
  const items = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : null;
  if (!items || items.length === 0) return null;

  const fallbackTokens = BUILT_IN_PALETTES[0].tokens;
  const parsed: ColorPalette[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.name !== 'string' || !obj.tokens || typeof obj.tokens !== 'object') {
      continue;
    }
    const rawTokens = obj.tokens as Record<string, unknown>;
    const tokens: PaletteTokens = {
      parentBar: normalizeHex(String(rawTokens.parentBar ?? ''), fallbackTokens.parentBar),
      primaryBar: normalizeHex(String(rawTokens.primaryBar ?? ''), fallbackTokens.primaryBar),
      progressFill: normalizeHex(
        String(rawTokens.progressFill ?? ''),
        fallbackTokens.progressFill,
      ),
      remainingBar: normalizeHex(
        String(rawTokens.remainingBar ?? ''),
        fallbackTokens.remainingBar,
      ),
      completedBar: normalizeHex(
        String(rawTokens.completedBar ?? ''),
        fallbackTokens.completedBar,
      ),
      delayedBar: normalizeHex(String(rawTokens.delayedBar ?? ''), fallbackTokens.delayedBar),
      milestone: normalizeHex(String(rawTokens.milestone ?? ''), fallbackTokens.milestone),
      todayLine: normalizeHex(String(rawTokens.todayLine ?? ''), fallbackTokens.todayLine),
      gridline: normalizeHex(String(rawTokens.gridline ?? ''), fallbackTokens.gridline),
      weekendBg: normalizeHex(String(rawTokens.weekendBg ?? ''), fallbackTokens.weekendBg),
      headerBg: normalizeHex(String(rawTokens.headerBg ?? ''), fallbackTokens.headerBg),
      headerText: normalizeHex(String(rawTokens.headerText ?? ''), fallbackTokens.headerText),
      rowText: normalizeHex(String(rawTokens.rowText ?? ''), fallbackTokens.rowText),
      barText: normalizeHex(String(rawTokens.barText ?? ''), fallbackTokens.barText),
      canvasBg: normalizeHex(String(rawTokens.canvasBg ?? ''), fallbackTokens.canvasBg),
      dependencyLine: normalizeHex(
        String(rawTokens.dependencyLine ?? ''),
        fallbackTokens.dependencyLine,
      ),
    };

    parsed.push({
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: obj.name.trim() || 'Custom Palette',
      isBuiltIn: false,
      swatches: deriveSwatches(tokens),
      tokens,
    });
  }

  return parsed.length > 0 ? parsed : null;
}
