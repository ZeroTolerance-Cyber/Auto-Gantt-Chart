import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Columns,
  Eye,
  EyeOff,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';
import type {CsvDelimiter, DelimiterOption, GanttTask} from '../parsers/types';

interface TasksPanelProps {
  locale: Locale;
  tasks: GanttTask[];
  visibleTaskCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  autoModeEnabled: boolean;
  onToggleAutoMode: (enabled: boolean) => void;
  selectedTaskIds: Set<string>;
  onToggleTaskSelection: (taskId: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  collapsedBranchIds: Set<string>;
  onToggleBranchCollapse: (taskId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  autoModeOverrideParentIds: Set<string>;
  onToggleAutoOverride: (parentId: string) => void;
  hiddenDescendantCountByParent: Record<string, number>;
  highlightedTaskId: string | null;
  onSelectTaskForInspect: (taskId: string) => void;
  hasRawCsv: boolean;
  delimiterOption: DelimiterOption;
  detectedDelimiter: CsvDelimiter;
  onDelimiterChange: (opt: DelimiterOption) => void;
  onOpenColumnMapper: () => void;
}

export function TasksPanel({
  locale,
  tasks,
  visibleTaskCount,
  searchQuery,
  onSearchChange,
  autoModeEnabled,
  onToggleAutoMode,
  selectedTaskIds,
  onToggleTaskSelection,
  onSelectAll,
  onDeselectAll,
  collapsedBranchIds,
  onToggleBranchCollapse,
  onExpandAll,
  onCollapseAll,
  autoModeOverrideParentIds,
  onToggleAutoOverride,
  hiddenDescendantCountByParent,
  highlightedTaskId,
  onSelectTaskForInspect,
  hasRawCsv,
  delimiterOption,
  detectedDelimiter,
  onDelimiterChange,
  onOpenColumnMapper,
}: TasksPanelProps) {
  const query = searchQuery.trim().toLowerCase();

  // Keep matching tasks plus their ancestors so hierarchy stays legible during search
  const matchingIds = new Set<string>();
  const taskMap = new Map<string, GanttTask>();
  for (const task of tasks) taskMap.set(task.id, task);

  if (query) {
    for (const task of tasks) {
      const hit =
        task.name.toLowerCase().includes(query) ||
        task.id.toLowerCase().includes(query) ||
        task.phase.toLowerCase().includes(query);
      if (hit) {
        matchingIds.add(task.id);
        let pId = task.parentId;
        while (pId) {
          matchingIds.add(pId);
          pId = taskMap.get(pId)?.parentId ?? null;
        }
      }
    }
  }

  // Determine which tasks are hidden in the sidebar tree due to manual collapse OR Auto Mode (unless overridden)
  const treeVisibleTasks: GanttTask[] = [];
  for (const task of tasks) {
    if (query && !matchingIds.has(task.id)) continue;

    let hiddenByAncestor = false;
    let pId = task.parentId;
    while (pId) {
      const parent = taskMap.get(pId);
      if (!parent) break;
      const isManuallyCollapsed = collapsedBranchIds.has(pId);
      const isAutoCollapsed =
        autoModeEnabled &&
        parent.progressPct >= 100 &&
        !autoModeOverrideParentIds.has(pId);
      if (isManuallyCollapsed || isAutoCollapsed) {
        hiddenByAncestor = true;
        break;
      }
      pId = parent.parentId;
    }

    if (!hiddenByAncestor) {
      treeVisibleTasks.push(task);
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* CSV Delimiter & Mapping Strip */}
      {hasRawCsv && (
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-600" htmlFor="csv-delim-select">
              {t(locale, 'delimiter')}
            </label>
            <select
              id="csv-delim-select"
              value={delimiterOption}
              onChange={(e) => onDelimiterChange(e.target.value as DelimiterOption)}
              className="text-xs font-mono bg-white border border-slate-300 rounded px-2 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="auto">
                {t(locale, 'delimiterAuto', {char: detectedDelimiter})}
              </option>
              <option value=",">{t(locale, 'delimiterComma')}</option>
              <option value=";">{t(locale, 'delimiterSemicolon')}</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onOpenColumnMapper}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Columns className="w-3.5 h-3.5 text-slate-500" />
            <span>{t(locale, 'remapColumns')}</span>
          </button>
        </div>
      )}

      {/* Auto Mode Control */}
      <div className="px-4 py-3 border-b border-slate-200">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span className="text-xs font-semibold text-slate-900">
                {t(locale, 'autoMode')}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              {t(locale, 'autoModeDesc')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoModeEnabled}
            title={t(locale, 'autoModeTooltip')}
            onClick={() => onToggleAutoMode(!autoModeEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              autoModeEnabled ? 'bg-blue-700' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                autoModeEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Search + Bulk Actions */}
      <div className="px-4 py-3 border-b border-slate-200 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(locale, 'searchTasks')}
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-600">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              className="hover:text-blue-700 font-medium transition-colors"
            >
              {t(locale, 'selectAll')}
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={onDeselectAll}
              className="hover:text-blue-700 font-medium transition-colors"
            >
              {t(locale, 'deselectAll')}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExpandAll}
              className="hover:text-blue-700 font-medium transition-colors"
            >
              {t(locale, 'expandAll')}
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={onCollapseAll}
              className="hover:text-blue-700 font-medium transition-colors"
            >
              {t(locale, 'collapseAll')}
            </button>
          </div>
        </div>

        <div className="text-[11px] font-mono tabular-nums text-slate-500">
          {t(locale, 'visibleCount', {visible: visibleTaskCount, total: tasks.length})}
        </div>
      </div>

      {/* Scrollable Task Hierarchy */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {treeVisibleTasks.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500">
            {t(locale, 'noMatchingTasks')}
          </div>
        ) : (
          treeVisibleTasks.map((task) => {
            const isSelected = selectedTaskIds.has(task.id);
            const isCollapsed = collapsedBranchIds.has(task.id);
            const isAutoHiddenParent =
              autoModeEnabled && task.isParent && task.progressPct >= 100;
            const isOverridden = autoModeOverrideParentIds.has(task.id);
            const hiddenCount = hiddenDescendantCountByParent[task.id] ?? 0;
            const isHighlighted = highlightedTaskId === task.id;

            return (
              <div
                key={task.id}
                onClick={() => onSelectTaskForInspect(task.id)}
                className={`group flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer transition-colors ${
                  isHighlighted ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                }`}
                style={{paddingLeft: `${12 + task.depth * 14}px`}}
              >
                {task.isParent ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isAutoHiddenParent && !isOverridden) {
                        onToggleAutoOverride(task.id);
                      } else {
                        onToggleBranchCollapse(task.id);
                      }
                    }}
                    className="p-0.5 text-slate-400 hover:text-slate-800 shrink-0"
                    aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                  >
                    {isCollapsed || (isAutoHiddenParent && !isOverridden) ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                ) : (
                  <span className="w-4 shrink-0" />
                )}

                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={(e) => {
                    e.stopPropagation();
                    onToggleTaskSelection(task.id);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {task.isMilestone && (
                      <span
                        title={t(locale, 'ganttMilestone')}
                        className="w-2 h-2 rotate-45 bg-slate-800 shrink-0 inline-block"
                      />
                    )}
                    <span
                      className={`truncate ${
                        task.isParent || task.isMilestone
                          ? 'font-semibold text-slate-900'
                          : 'font-normal text-slate-700'
                      }`}
                      title={task.name}
                    >
                      {task.name}
                    </span>
                    {task.hasWarning && (
                      <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                    )}
                  </div>

                  {/* Auto Mode Precedence & Hidden Descendant Readout */}
                  {isAutoHiddenParent && (
                    <div
                      className="flex items-center gap-2 mt-0.5 text-[10.5px]"
                      title={t(locale, 'autoModeTooltip')}
                    >
                      {!isOverridden && hiddenCount > 0 ? (
                        <span className="font-mono tabular-nums text-blue-700 font-medium">
                          {t(locale, 'autoModeHiddenBadge', {count: hiddenCount})}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleAutoOverride(task.id);
                        }}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 underline underline-offset-2"
                      >
                        {isOverridden ? (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>{t(locale, 'autoModeHideAgain')}</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>{t(locale, 'autoModeInspect')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                  {task.progressPct}%
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
