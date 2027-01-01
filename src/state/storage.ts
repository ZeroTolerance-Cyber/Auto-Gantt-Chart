import type {Locale} from '../i18n/types';
import {getSystemTodayIso, validateIsoDate} from '../parsers/dateUtils';
import type {DelimiterOption} from '../parsers/types';
import {
  BUILT_IN_PALETTES,
  validateImportedPalettes,
  type ColorPalette,
} from './palettes';

export type PageSizePreset = 'A4' | 'A3' | 'Letter' | '16:9' | '4:3' | 'custom';
export type PageOrientation = 'landscape' | 'portrait';
export type FitMode = 'fit_1' | 'fit_2_h' | 'fit_2_v' | 'auto_tile';
export type ZoomLevel = 'day' | 'week' | 'month' | 'quarter';
export type TodayMode = 'system' | 'simulated';
export type PngScale = 2 | 3;

export interface LayoutConfig {
  pageSize: PageSizePreset;
  customWidthMm: number;
  customHeightMm: number;
  orientation: PageOrientation;
  fitMode: FitMode;
  zoomLevel: ZoomLevel;
  showPageBreaks: boolean;
  showDependencies: boolean;
  showCriticalPath: boolean;
  paintCompletedGreen: boolean;
  showProgressLabels: boolean;
  todayMode: TodayMode;
  simulatedTodayDate: string;
  showTodayLine: boolean;
  pngScale: PngScale;
}

export interface PersistedPreferences {
  version: number;
  locale: Locale;
  activePaletteId: string;
  customPalettes: ColorPalette[];
  layout: LayoutConfig;
  autoModeEnabled: boolean;
  delimiterOption: DelimiterOption;
  chartTitle: string;
  sidebarCollapsed: boolean;
}

const STORAGE_KEY = 'ganttforge_prefs_v1';
const LEGACY_STORAGE_KEY = 'ganttstudio_local_prefs_v1';

export function getDefaultLayout(): LayoutConfig {
  return {
    pageSize: 'A4',
    customWidthMm: 297,
    customHeightMm: 210,
    orientation: 'landscape',
    fitMode: 'fit_1',
    zoomLevel: 'week',
    showPageBreaks: true,
    showDependencies: true,
    showCriticalPath: false,
    paintCompletedGreen: false,
    showProgressLabels: true,
    todayMode: 'system',
    simulatedTodayDate: getSystemTodayIso(),
    showTodayLine: true,
    pngScale: 2,
  };
}

export function getDefaultPreferences(): PersistedPreferences {
  return {
    version: 1,
    locale: 'pt-BR',
    activePaletteId: BUILT_IN_PALETTES[0].id,
    customPalettes: [],
    layout: getDefaultLayout(),
    autoModeEnabled: true,
    delimiterOption: 'auto',
    chartTitle: '',
    sidebarCollapsed: false,
  };
}

export function loadPreferences(): PersistedPreferences {
  const defaults = getDefaultPreferences();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    return mergePreferences(defaults, parsed);
  } catch {
    return defaults;
  }
}

export function savePreferences(prefs: PersistedPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors in restricted private browsing modes
  }
}

export function mergePreferences(
  base: PersistedPreferences,
  incoming: Partial<PersistedPreferences>,
): PersistedPreferences {
  const locale: Locale =
    incoming.locale === 'en' || incoming.locale === 'pt-BR' ? incoming.locale : base.locale;

  const customPalettes =
    incoming.customPalettes && Array.isArray(incoming.customPalettes)
      ? validateImportedPalettes(incoming.customPalettes) ?? base.customPalettes
      : base.customPalettes;

  const allIds = new Set([
    ...BUILT_IN_PALETTES.map((p) => p.id),
    ...customPalettes.map((p) => p.id),
  ]);

  const activePaletteId =
    typeof incoming.activePaletteId === 'string' && allIds.has(incoming.activePaletteId)
      ? incoming.activePaletteId
      : base.activePaletteId;

  const incLayout = (incoming.layout ?? {}) as Partial<LayoutConfig>;
  const validPageSizes: PageSizePreset[] = ['A4', 'A3', 'Letter', '16:9', '4:3', 'custom'];
  const validFitModes: FitMode[] = ['fit_1', 'fit_2_h', 'fit_2_v', 'auto_tile'];
  const validZooms: ZoomLevel[] = ['day', 'week', 'month', 'quarter'];

  const simulatedDate =
    typeof incLayout.simulatedTodayDate === 'string' &&
    validateIsoDate(incLayout.simulatedTodayDate).valid
      ? incLayout.simulatedTodayDate
      : base.layout.simulatedTodayDate;

  const layout: LayoutConfig = {
    pageSize: validPageSizes.includes(incLayout.pageSize as PageSizePreset)
      ? (incLayout.pageSize as PageSizePreset)
      : base.layout.pageSize,
    customWidthMm:
      typeof incLayout.customWidthMm === 'number' && incLayout.customWidthMm >= 50
        ? Math.min(2000, Math.round(incLayout.customWidthMm))
        : base.layout.customWidthMm,
    customHeightMm:
      typeof incLayout.customHeightMm === 'number' && incLayout.customHeightMm >= 50
        ? Math.min(2000, Math.round(incLayout.customHeightMm))
        : base.layout.customHeightMm,
    orientation:
      incLayout.orientation === 'portrait' || incLayout.orientation === 'landscape'
        ? incLayout.orientation
        : base.layout.orientation,
    fitMode: validFitModes.includes(incLayout.fitMode as FitMode)
      ? (incLayout.fitMode as FitMode)
      : base.layout.fitMode,
    zoomLevel: validZooms.includes(incLayout.zoomLevel as ZoomLevel)
      ? (incLayout.zoomLevel as ZoomLevel)
      : base.layout.zoomLevel,
    showPageBreaks:
      typeof incLayout.showPageBreaks === 'boolean'
        ? incLayout.showPageBreaks
        : base.layout.showPageBreaks,
    showDependencies:
      typeof incLayout.showDependencies === 'boolean'
        ? incLayout.showDependencies
        : base.layout.showDependencies,
    showCriticalPath:
      typeof incLayout.showCriticalPath === 'boolean'
        ? incLayout.showCriticalPath
        : base.layout.showCriticalPath,
    paintCompletedGreen:
      typeof incLayout.paintCompletedGreen === 'boolean'
        ? incLayout.paintCompletedGreen
        : base.layout.paintCompletedGreen,
    showProgressLabels:
      typeof incLayout.showProgressLabels === 'boolean'
        ? incLayout.showProgressLabels
        : base.layout.showProgressLabels,
    todayMode:
      incLayout.todayMode === 'system' || incLayout.todayMode === 'simulated'
        ? incLayout.todayMode
        : base.layout.todayMode,
    simulatedTodayDate: simulatedDate,
    showTodayLine:
      typeof incLayout.showTodayLine === 'boolean'
        ? incLayout.showTodayLine
        : base.layout.showTodayLine,
    pngScale: incLayout.pngScale === 3 ? 3 : 2,
  };

  const delimiterOption: DelimiterOption =
    incoming.delimiterOption === ',' ||
    incoming.delimiterOption === ';' ||
    incoming.delimiterOption === 'auto'
      ? incoming.delimiterOption
      : base.delimiterOption;

  return {
    version: 1,
    locale,
    activePaletteId,
    customPalettes,
    layout,
    autoModeEnabled:
      typeof incoming.autoModeEnabled === 'boolean'
        ? incoming.autoModeEnabled
        : base.autoModeEnabled,
    delimiterOption,
    chartTitle:
      typeof incoming.chartTitle === 'string' ? incoming.chartTitle : base.chartTitle,
    sidebarCollapsed:
      typeof incoming.sidebarCollapsed === 'boolean'
        ? incoming.sidebarCollapsed
        : base.sidebarCollapsed,
  };
}

export function getActiveTodayIso(layout: LayoutConfig): string {
  if (layout.todayMode === 'simulated' && validateIsoDate(layout.simulatedTodayDate).valid) {
    return layout.simulatedTodayDate;
  }
  return getSystemTodayIso();
}
