import {Download, FileSpreadsheet, Package, RotateCcw, Upload} from 'lucide-react';
import {useRef} from 'react';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';

interface SettingsPanelProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  chartTitle: string;
  onChartTitleChange: (title: string) => void;
  onDownloadSampleCsv: () => void;
  onExportConfigJson: () => void;
  onImportConfigJson: (file: File) => void;
  onResetPreferences: () => void;
  onOpenPackagingGuide: () => void;
}

export function SettingsPanel({
  locale,
  onChangeLocale,
  chartTitle,
  onChartTitleChange,
  onDownloadSampleCsv,
  onExportConfigJson,
  onImportConfigJson,
  onResetPreferences,
  onOpenPackagingGuide,
}: SettingsPanelProps) {
  const importConfigRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5">
      {/* Schedule Title */}
      <section className="space-y-1.5">
        <label
          htmlFor="chart-title-input"
          className="block text-xs font-semibold text-slate-900"
        >
          {t(locale, 'settingsChartTitleLabel')}
        </label>
        <input
          id="chart-title-input"
          type="text"
          value={chartTitle}
          onChange={(e) => onChartTitleChange(e.target.value)}
          placeholder={t(locale, 'settingsChartTitlePlaceholder')}
          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </section>

      {/* Language Switcher */}
      <section className="pt-4 border-t border-slate-200 space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'settingsLanguage')}
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeLocale('pt-BR')}
            className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
              locale === 'pt-BR'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Português (BR)
          </button>
          <button
            type="button"
            onClick={() => onChangeLocale('en')}
            className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
              locale === 'en'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            English
          </button>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {t(locale, 'settingsLanguageHint')}
        </p>
      </section>

      {/* Date Standard & Working-Day Rule Documentation */}
      <section className="pt-4 border-t border-slate-200 space-y-1.5">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'settingsDateRuleTitle')}
        </h3>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          {t(locale, 'settingsDateRuleBody')}
        </p>
      </section>

      {/* Sample CSV Download */}
      <section className="pt-4 border-t border-slate-200 space-y-2">
        <button
          type="button"
          onClick={onDownloadSampleCsv}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
          <span>{t(locale, 'downloadSampleCsv')}</span>
        </button>
      </section>

      {/* JSON View Config Import / Export */}
      <section className="pt-4 border-t border-slate-200 space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'settingsConfigJsonTitle')}
        </h3>
        <div className="space-y-2">
          <button
            type="button"
            onClick={onExportConfigJson}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{t(locale, 'settingsExportConfig')}</span>
          </button>
          <button
            type="button"
            onClick={() => importConfigRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-slate-600" />
            <span>{t(locale, 'settingsImportConfig')}</span>
          </button>
          <input
            ref={importConfigRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportConfigJson(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={onResetPreferences}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 bg-transparent border border-slate-200 rounded-md hover:border-red-200 hover:bg-red-50/40 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(locale, 'settingsResetPrefs')}</span>
          </button>
        </div>
      </section>

      {/* Windows .exe Packaging Guide */}
      <section className="pt-4 border-t border-slate-200 space-y-2">
        <h3 className="text-xs font-semibold text-slate-900">
          {t(locale, 'settingsWindowsGuideTitle')}
        </h3>
        <button
          type="button"
          onClick={onOpenPackagingGuide}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50/60 border border-blue-200 rounded-md hover:bg-blue-50 transition-colors"
        >
          <Package className="w-3.5 h-3.5" />
          <span>{t(locale, 'settingsWindowsGuideBtn')}</span>
        </button>
      </section>
    </div>
  );
}
