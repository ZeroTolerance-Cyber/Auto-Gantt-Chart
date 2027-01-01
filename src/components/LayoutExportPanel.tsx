import {
  FileCode2,
  FileImage,
  FileText,
  Loader2,
  Presentation,
} from 'lucide-react';
import {useState} from 'react';
import {COMPLETED_GREEN_COLOR, CRITICAL_PATH_COLOR} from '../gantt/layoutEngine';
import type {PaginationPlan} from '../gantt/pagination';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';
import {validateIsoDate} from '../parsers/dateUtils';
import type {
  FitMode,
  LayoutConfig,
  PageOrientation,
  PageSizePreset,
  PngScale,
  TodayMode,
  ZoomLevel,
} from '../state/storage';

interface LayoutExportPanelProps {
  locale: Locale;
  layout: LayoutConfig;
  pagination: PaginationPlan;
  onUpdateLayout: (patch: Partial<LayoutConfig>) => void;
  hasTasks: boolean;
  exportingFormat: string | null;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onExportPptx: () => void;
}

const PAGE_SIZES: PageSizePreset[] = ['A4', 'A3', 'Letter', '16:9', '4:3', 'custom'];

export function LayoutExportPanel({
  locale,
  layout,
  pagination,
  onUpdateLayout,
  hasTasks,
  exportingFormat,
  onExportSvg,
  onExportPng,
  onExportPdf,
  onExportPptx,
}: LayoutExportPanelProps) {
  const [todayDraft, setTodayDraft] = useState(layout.simulatedTodayDate);

  const todayDraftValid = validateIsoDate(todayDraft).valid;

  const handleTodayDraftChange = (val: string) => {
    setTodayDraft(val);
    if (validateIsoDate(val).valid) {
      onUpdateLayout({simulatedTodayDate: val, todayMode: 'simulated'});
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5">
      {/* Page & Pagination Section */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'layoutPageSection')}
        </h3>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
            {t(locale, 'layoutPageSize')}
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {PAGE_SIZES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onUpdateLayout({pageSize: preset})}
                className={`px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  layout.pageSize === preset
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {preset === 'custom' ? 'Custom' : preset}
              </button>
            ))}
          </div>
        </div>

        {layout.pageSize === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                {t(locale, 'layoutCustomWidth')}
              </label>
              <input
                type="number"
                min={80}
                max={2000}
                value={layout.customWidthMm}
                onChange={(e) =>
                  onUpdateLayout({customWidthMm: Math.max(80, Number(e.target.value) || 297)})
                }
                className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                {t(locale, 'layoutCustomHeight')}
              </label>
              <input
                type="number"
                min={80}
                max={2000}
                value={layout.customHeightMm}
                onChange={(e) =>
                  onUpdateLayout({customHeightMm: Math.max(80, Number(e.target.value) || 210)})
                }
                className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
            {t(locale, 'layoutOrientation')}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {(['landscape', 'portrait'] as PageOrientation[]).map((ori) => (
              <button
                key={ori}
                type="button"
                onClick={() => onUpdateLayout({orientation: ori})}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  layout.orientation === ori
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {ori === 'landscape'
                  ? t(locale, 'orientationLandscape')
                  : t(locale, 'orientationPortrait')}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="fit-mode-select"
            className="block text-[11px] font-medium text-slate-600 mb-1"
          >
            {t(locale, 'layoutFitMode')}
          </label>
          <select
            id="fit-mode-select"
            value={layout.fitMode}
            onChange={(e) => onUpdateLayout({fitMode: e.target.value as FitMode})}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="fit_1">{t(locale, 'fitMode1')}</option>
            <option value="fit_2_h">{t(locale, 'fitMode2H')}</option>
            <option value="fit_2_v">{t(locale, 'fitMode2V')}</option>
            <option value="auto_tile">{t(locale, 'fitModeAuto')}</option>
          </select>
          <p className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-500">
            {t(locale, 'pagesSummary', {
              pages: pagination.totalPages,
              cols: pagination.cols,
              rows: pagination.rows,
              width: pagination.pageWidthMm,
              height: pagination.pageHeightMm,
            })}
          </p>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
            {t(locale, 'layoutZoom')}
          </label>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ['day', 'zoomDay'],
                ['week', 'zoomWeek'],
                ['month', 'zoomMonth'],
                ['quarter', 'zoomQuarter'],
              ] as Array<[ZoomLevel, 'zoomDay' | 'zoomWeek' | 'zoomMonth' | 'zoomQuarter']>
            ).map(([z, key]) => (
              <button
                key={z}
                type="button"
                onClick={() => onUpdateLayout({zoomLevel: z})}
                className={`px-2 py-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                  layout.zoomLevel === z
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {t(locale, key)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Overlays */}
      <section className="pt-4 border-t border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'layoutOverlays')}
        </h3>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.showPageBreaks}
            onChange={(e) => onUpdateLayout({showPageBreaks: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span>{t(locale, 'showPageBreaks')}</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.showDependencies}
            onChange={(e) => onUpdateLayout({showDependencies: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span>{t(locale, 'showDependencies')}</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.showCriticalPath}
            onChange={(e) => onUpdateLayout({showCriticalPath: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span className="inline-flex items-center gap-2">
            <span>{t(locale, 'showCriticalPath')}</span>
            <span
              aria-hidden="true"
              className="w-4 h-0.5 inline-block rounded-full"
              style={{backgroundColor: CRITICAL_PATH_COLOR}}
            />
          </span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.paintCompletedGreen}
            onChange={(e) => onUpdateLayout({paintCompletedGreen: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span className="inline-flex items-center gap-2">
            <span>{t(locale, 'paintCompletedGreen')}</span>
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 inline-block rounded-xs shrink-0"
              style={{backgroundColor: COMPLETED_GREEN_COLOR}}
            />
          </span>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.showProgressLabels}
            onChange={(e) => onUpdateLayout({showProgressLabels: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span>{t(locale, 'showProgressLabels')}</span>
        </label>
      </section>

      {/* Today Reference Marker */}
      <section className="pt-4 border-t border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'todayMarkerSection')}
        </h3>
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={layout.showTodayLine}
            onChange={(e) => onUpdateLayout({showTodayLine: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
          />
          <span>{t(locale, 'showTodayLine')}</span>
        </label>

        <div className="grid grid-cols-2 gap-1.5">
          {(['system', 'simulated'] as TodayMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onUpdateLayout({todayMode: mode})}
              className={`px-2 py-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                layout.todayMode === mode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {mode === 'system'
                ? t(locale, 'todayUseSystem')
                : t(locale, 'todayUseSimulated')}
            </button>
          ))}
        </div>

        {layout.todayMode === 'simulated' && (
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              {t(locale, 'todayDateLabel')}
            </label>
            <input
              type="text"
              value={todayDraft}
              placeholder="YYYY-MM-DD"
              maxLength={10}
              onChange={(e) => handleTodayDraftChange(e.target.value)}
              className={`w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border focus:outline-none focus:ring-2 ${
                todayDraftValid
                  ? 'border-slate-300 text-slate-900 focus:ring-blue-600'
                  : 'border-red-400 bg-red-50 text-red-700 focus:ring-red-500'
              }`}
            />
            {!todayDraftValid && (
              <p className="mt-1 text-[11px] text-red-600">
                {t(locale, 'todayInvalidIso')}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Client-Side Export Buttons */}
      <section className="pt-4 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">
            {t(locale, 'exportSection')}
          </h3>
          <div className="flex items-center gap-1">
            {([2, 3] as PngScale[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onUpdateLayout({pngScale: s})}
                className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                  layout.pngScale === s
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={!hasTasks || exportingFormat !== null}
            onClick={onExportPdf}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {exportingFormat === 'PDF' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>
              {exportingFormat === 'PDF'
                ? t(locale, 'exporting')
                : t(locale, 'exportPdf', {pages: pagination.totalPages})}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasTasks || exportingFormat !== null}
            onClick={onExportPptx}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            {exportingFormat === 'PPTX' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Presentation className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>
              {exportingFormat === 'PPTX'
                ? t(locale, 'exporting')
                : t(locale, 'exportPptx', {pages: pagination.totalPages})}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!hasTasks || exportingFormat !== null}
              onClick={onExportPng}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {exportingFormat === 'PNG' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileImage className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span>{t(locale, 'exportPng', {scale: layout.pngScale})}</span>
            </button>

            <button
              type="button"
              disabled={!hasTasks || exportingFormat !== null}
              onClick={onExportSvg}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <FileCode2 className="w-3.5 h-3.5 text-slate-600" />
              <span>SVG</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
