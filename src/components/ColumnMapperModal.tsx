import {X} from 'lucide-react';
import {useState} from 'react';
import {t} from '../i18n/dictionaries';
import type {Locale, TranslationKey} from '../i18n/types';
import type {CanonicalColumn, ColumnMapping, RawCsvData} from '../parsers/types';

interface ColumnMapperModalProps {
  locale: Locale;
  rawCsv: RawCsvData;
  initialMapping: ColumnMapping;
  onApply: (mapping: ColumnMapping) => void;
  onClose: () => void;
}

const FIELD_META: Array<{
  col: CanonicalColumn;
  labelKey: TranslationKey;
  required: boolean;
}> = [
  {col: 'id', labelKey: 'fieldId', required: false},
  {col: 'parent_id', labelKey: 'fieldParentId', required: false},
  {col: 'name', labelKey: 'fieldName', required: true},
  {col: 'start_date', labelKey: 'fieldStartDate', required: true},
  {col: 'end_date', labelKey: 'fieldEndDate', required: false},
  {col: 'duration_days', labelKey: 'fieldDurationDays', required: false},
  {col: 'progress_pct', labelKey: 'fieldProgressPct', required: false},
  {col: 'dependencies', labelKey: 'fieldDependencies', required: false},
  {col: 'phase', labelKey: 'fieldPhase', required: false},
];

export function ColumnMapperModal({
  locale,
  rawCsv,
  initialMapping,
  onApply,
  onClose,
}: ColumnMapperModalProps) {
  const [draft, setDraft] = useState<ColumnMapping>({...initialMapping});

  const canApply = Boolean(draft.name && draft.start_date);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {t(locale, 'columnMapperTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(locale, 'columnMapperSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {FIELD_META.map(({col, labelKey, required}) => (
            <div
              key={col}
              className="grid grid-cols-12 items-center gap-3 text-xs"
            >
              <div className="col-span-6">
                <span className="font-medium text-slate-800">{t(locale, labelKey)}</span>
                <span className="ml-2 text-[10.5px] text-slate-400">
                  {required ? t(locale, 'requiredField') : t(locale, 'optionalField')}
                </span>
              </div>
              <div className="col-span-6">
                <select
                  value={draft[col] ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [col]: e.target.value || null,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">{t(locale, 'columnUnmapped')}</option>
                  {rawCsv.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}

          {/* Preview of first 2 rows */}
          {rawCsv.rows.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-[11px] font-mono text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      {rawCsv.headers.slice(0, 6).map((h, i) => (
                        <th key={`prev-h-${i}`} className="px-2 py-1.5 font-semibold truncate max-w-[120px]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {rawCsv.rows.slice(0, 2).map((row, rIdx) => (
                      <tr key={`prev-r-${rIdx}`}>
                        {rawCsv.headers.slice(0, 6).map((_, cIdx) => (
                          <td key={`prev-c-${rIdx}-${cIdx}`} className="px-2 py-1 truncate max-w-[120px]">
                            {row[cIdx] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            {t(locale, 'columnMapperCancel')}
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => onApply(draft)}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50"
          >
            {t(locale, 'columnMapperApply')}
          </button>
        </div>
      </div>
    </div>
  );
}
