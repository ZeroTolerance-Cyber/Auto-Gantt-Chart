import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {useRef, useState} from 'react';
import {t} from '../i18n/dictionaries';
import type {Locale, TranslationKey} from '../i18n/types';
import {
  deriveSwatches,
  evaluatePaletteContrast,
  isValidHex,
  type ColorPalette,
  type PaletteTokens,
} from '../state/palettes';

interface PalettesPanelProps {
  locale: Locale;
  builtInPalettes: ColorPalette[];
  customPalettes: ColorPalette[];
  activePaletteId: string;
  onSelectPalette: (id: string) => void;
  onCreatePalette: () => void;
  onDuplicatePalette: (palette: ColorPalette) => void;
  onUpdateCustomPalette: (palette: ColorPalette) => void;
  onDeleteCustomPalette: (id: string) => void;
  onExportPalettesJson: () => void;
  onImportPalettesJson: (file: File) => void;
}

const TOKEN_FIELDS: Array<{key: keyof PaletteTokens; labelKey: TranslationKey}> = [
  {key: 'parentBar', labelKey: 'tokenParentBar'},
  {key: 'primaryBar', labelKey: 'tokenPrimaryBar'},
  {key: 'progressFill', labelKey: 'tokenProgressFill'},
  {key: 'remainingBar', labelKey: 'tokenRemainingBar'},
  {key: 'completedBar', labelKey: 'tokenCompletedBar'},
  {key: 'delayedBar', labelKey: 'tokenDelayedBar'},
  {key: 'milestone', labelKey: 'tokenMilestone'},
  {key: 'headerBg', labelKey: 'tokenHeaderBg'},
  {key: 'headerText', labelKey: 'tokenHeaderText'},
  {key: 'barText', labelKey: 'tokenBarText'},
  {key: 'rowText', labelKey: 'tokenRowText'},
  {key: 'gridline', labelKey: 'tokenGridline'},
  {key: 'weekendBg', labelKey: 'tokenWeekendBg'},
  {key: 'canvasBg', labelKey: 'tokenCanvasBg'},
  {key: 'dependencyLine', labelKey: 'tokenDependencyLine'},
];

export function PalettesPanel({
  locale,
  builtInPalettes,
  customPalettes,
  activePaletteId,
  onSelectPalette,
  onCreatePalette,
  onDuplicatePalette,
  onUpdateCustomPalette,
  onDeleteCustomPalette,
  onExportPalettesJson,
  onImportPalettesJson,
}: PalettesPanelProps) {
  const [editingPaletteId, setEditingPaletteId] = useState<string | null>(null);
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});
  const importRef = useRef<HTMLInputElement>(null);

  const editingPalette = customPalettes.find((p) => p.id === editingPaletteId) ?? null;

  const startEditing = (palette: ColorPalette) => {
    onSelectPalette(palette.id);
    setEditingPaletteId(palette.id);
    setHexDrafts({...palette.tokens});
  };

  const handleTokenChange = (key: keyof PaletteTokens, value: string) => {
    if (!editingPalette) return;
    setHexDrafts((prev) => ({...prev, [key]: value}));
    if (isValidHex(value)) {
      const nextTokens: PaletteTokens = {
        ...editingPalette.tokens,
        [key]: value.toUpperCase(),
      };
      onUpdateCustomPalette({
        ...editingPalette,
        tokens: nextTokens,
        swatches: deriveSwatches(nextTokens),
      });
    }
  };

  const renderPaletteRow = (palette: ColorPalette) => {
    const isActive = palette.id === activePaletteId;
    return (
      <div
        key={palette.id}
        onClick={() => onSelectPalette(palette.id)}
        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
          isActive
            ? 'border-blue-700 bg-blue-50/40'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isActive && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
            <span className="text-xs font-semibold text-slate-900 truncate">
              {palette.name}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicatePalette(palette);
              }}
              title={t(locale, 'paletteDuplicate')}
              className="p-1 text-slate-400 hover:text-slate-800 rounded"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            {!palette.isBuiltIn && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditing(palette);
                  }}
                  title={t(locale, 'paletteEdit')}
                  className="p-1 text-slate-400 hover:text-blue-700 rounded"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (editingPaletteId === palette.id) setEditingPaletteId(null);
                    onDeleteCustomPalette(palette.id);
                  }}
                  title={t(locale, 'paletteDelete')}
                  className="p-1 text-slate-400 hover:text-red-600 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Swatch Strip */}
        <div className="flex items-center gap-1">
          {palette.swatches.map((hex, i) => (
            <div
              key={`${palette.id}-sw-${i}`}
              title={hex}
              className="h-4 flex-1 rounded-sm border border-slate-900/10"
              style={{backgroundColor: hex}}
            />
          ))}
        </div>
      </div>
    );
  };

  if (editingPalette) {
    const contrastChecks = evaluatePaletteContrast(editingPalette.tokens);
    const failedChecks = contrastChecks.filter((c) => !c.passesAA);

    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
          <span className="text-xs font-semibold text-slate-900 truncate">
            {t(locale, 'paletteEdit')}
          </span>
          <button
            type="button"
            onClick={() => setEditingPaletteId(null)}
            className="px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 whitespace-nowrap"
          >
            {t(locale, 'paletteDoneEditing')}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t(locale, 'paletteName')}
            </label>
            <input
              type="text"
              value={editingPalette.name}
              onChange={(e) =>
                onUpdateCustomPalette({...editingPalette, name: e.target.value})
              }
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Live WCAG Contrast Status */}
          {failedChecks.length > 0 ? (
            <div className="p-2.5 rounded-md border border-amber-300 bg-amber-50 space-y-1">
              {failedChecks.map((check) => (
                <div
                  key={check.pairKey}
                  className="flex items-start gap-1.5 text-[11px] text-amber-900"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {t(locale, 'contrastWarning', {
                      ratio: check.ratio.toFixed(2),
                      pair: check.pairKey,
                    })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-2 rounded-md border border-emerald-200 bg-emerald-50 text-[11px] text-emerald-800 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {t(locale, 'contrastOk', {
                  ratio: Math.min(...contrastChecks.map((c) => c.ratio)).toFixed(2),
                })}
              </span>
            </div>
          )}

          {/* Hex Token Grid */}
          <div className="space-y-2.5">
            {TOKEN_FIELDS.map(({key, labelKey}) => {
              const currentHex = hexDrafts[key] ?? editingPalette.tokens[key];
              const valid = isValidHex(currentHex);
              return (
                <div key={key} className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-slate-700 truncate flex-1">
                    {t(locale, labelKey)}
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="color"
                      value={editingPalette.tokens[key]}
                      onChange={(e) => handleTokenChange(key, e.target.value)}
                      className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={currentHex}
                      maxLength={7}
                      onChange={(e) => handleTokenChange(key, e.target.value)}
                      className={`w-20 px-2 py-1 text-[11px] font-mono uppercase rounded border focus:outline-none focus:ring-2 ${
                        valid
                          ? 'border-slate-300 text-slate-800 focus:ring-blue-600'
                          : 'border-red-400 text-red-700 bg-red-50 focus:ring-red-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCreatePalette}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(locale, 'paletteNew')}</span>
        </button>
        <button
          type="button"
          onClick={onExportPalettesJson}
          title={t(locale, 'paletteExportJson')}
          className="p-1.5 text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => importRef.current?.click()}
          title={t(locale, 'paletteImportJson')}
          className="p-1.5 text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
        >
          <Upload className="w-3.5 h-3.5" />
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportPalettesJson(file);
            e.target.value = '';
          }}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700">
            {t(locale, 'palettesBuiltIn')}
          </h3>
          <div className="space-y-2">{builtInPalettes.map(renderPaletteRow)}</div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700">
              {t(locale, 'palettesCustom')}
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {customPalettes.length}
            </span>
          </div>
          {customPalettes.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              {t(locale, 'paletteNew')} / {t(locale, 'paletteDuplicate')}
            </p>
          ) : (
            <div className="space-y-2">{customPalettes.map(renderPaletteRow)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
