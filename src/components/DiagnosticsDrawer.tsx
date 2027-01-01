import {AlertCircle, AlertTriangle, Info, X} from 'lucide-react';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';
import type {DiagnosticIssue} from '../parsers/types';

interface DiagnosticsDrawerProps {
  locale: Locale;
  issues: DiagnosticIssue[];
  isOpen: boolean;
  onClose: () => void;
  onFocusTask: (taskId: string) => void;
}

export function DiagnosticsDrawer({
  locale,
  issues,
  isOpen,
  onClose,
  onFocusTask,
}: DiagnosticsDrawerProps) {
  if (!isOpen) return null;

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  return (
    <div className="border-t border-slate-200 bg-white h-56 flex flex-col shrink-0">
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-slate-900">
            {t(locale, 'diagTitle')}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-red-700">
            {errorCount} {t(locale, 'diagSeverityError')}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-amber-700">
            {warningCount} {t(locale, 'diagSeverityWarning')}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-blue-700">
            {infoCount} {t(locale, 'diagSeverityInfo')}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
        >
          <span>{t(locale, 'diagClose')}</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {issues.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {t(locale, 'diagEmpty')}
          </div>
        ) : (
          issues.map((issue) => {
            const Icon =
              issue.severity === 'error'
                ? AlertCircle
                : issue.severity === 'warning'
                  ? AlertTriangle
                  : Info;
            const toneClass =
              issue.severity === 'error'
                ? 'text-red-700'
                : issue.severity === 'warning'
                  ? 'text-amber-700'
                  : 'text-blue-700';

            return (
              <div
                key={issue.id}
                onClick={() => {
                  if (issue.taskId) onFocusTask(issue.taskId);
                }}
                className={`px-4 py-2 flex items-start gap-3 text-xs ${
                  issue.taskId ? 'hover:bg-slate-50 cursor-pointer' : ''
                }`}
              >
                <span className={`inline-flex items-center gap-1 font-medium shrink-0 w-16 ${toneClass}`}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {issue.severity === 'error'
                      ? t(locale, 'diagSeverityError')
                      : issue.severity === 'warning'
                        ? t(locale, 'diagSeverityWarning')
                        : t(locale, 'diagSeverityInfo')}
                  </span>
                </span>

                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0 w-16">
                  {issue.rowNumber
                    ? t(locale, 'diagRow', {row: issue.rowNumber})
                    : '—'}
                </span>

                <span className="text-slate-700 flex-1 leading-relaxed">
                  {t(locale, issue.code, issue.params)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
