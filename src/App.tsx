import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  LayoutGrid,
  ListTree,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Upload,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {ColumnMapperModal} from './components/ColumnMapperModal';
import {DiagnosticsDrawer} from './components/DiagnosticsDrawer';
import {GanttCanvas} from './components/GanttCanvas';
import {LayoutExportPanel} from './components/LayoutExportPanel';
import {PackagingGuideModal} from './components/PackagingGuideModal';
import {PalettesPanel} from './components/PalettesPanel';
import {SettingsPanel} from './components/SettingsPanel';
import {TasksPanel} from './components/TasksPanel';
import {exportGanttPdf} from './exporters/pdfExporter';
import {exportGanttPptx} from './exporters/pptxExporter';
import {triggerBlobDownload} from './exporters/rasterizer';
import {exportGanttSvg, exportGanttPng} from './exporters/svgPngExporter';
import {computeGanttGeometry, GANTT_METRICS} from './gantt/layoutEngine';
import {computePaginationPlan} from './gantt/pagination';
import {t} from './i18n/dictionaries';
import type {Locale} from './i18n/types';
import {computeCriticalPath} from './parsers/criticalPath';
import {inferColumnMapping, parseRawCsv} from './parsers/csvTokenizer';
import {buildGanttHierarchy} from './parsers/hierarchyBuilder';
import type {
  ColumnMapping,
  DelimiterOption,
  GanttTask,
  RawCsvData,
} from './parsers/types';
import {
  BUILT_IN_PALETTES,
  createCustomPaletteFrom,
  validateImportedPalettes,
  type ColorPalette,
} from './state/palettes';
import {
  SAMPLE_CSV_CONTENT,
  SAMPLE_CSV_FILENAME,
  SAMPLE_SIMULATED_TODAY,
} from './state/sampleData';
import {
  getActiveTodayIso,
  getDefaultPreferences,
  loadPreferences,
  mergePreferences,
  savePreferences,
  type LayoutConfig,
  type PersistedPreferences,
} from './state/storage';

type SidebarTab = 'tasks' | 'palettes' | 'layout' | 'settings';

export default function App() {
  const [prefs, setPrefs] = useState<PersistedPreferences>(() => loadPreferences());
  const [activeTab, setActiveTab] = useState<SidebarTab>('tasks');

  // CSV & parsed data state
  const [rawCsv, setRawCsv] = useState<RawCsvData | null>(null);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping | null>(null);
  const [showColumnMapper, setShowColumnMapper] = useState(false);

  // Task filtering & Auto Mode state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [collapsedBranchIds, setCollapsedBranchIds] = useState<Set<string>>(new Set());
  const [autoModeOverrideParentIds, setAutoModeOverrideParentIds] = useState<Set<string>>(
    new Set(),
  );
  const [inspectedTaskId, setInspectedTaskId] = useState<string | null>(null);

  // Drawers, modals, drag-and-drop & notifications
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [packagingOpen, setPackagingOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [toast, setToast] = useState<{message: string; tone: 'ok' | 'error'} | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const locale: Locale = prefs.locale;

  // Persist user preferences locally
  useEffect(() => {
    savePreferences(prefs);
    document.documentElement.lang = prefs.locale;
  }, [prefs]);

  const showToast = (message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({message, tone});
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Active palette resolution
  const allPalettes = useMemo(
    () => [...BUILT_IN_PALETTES, ...prefs.customPalettes],
    [prefs.customPalettes],
  );

  const activePalette: ColorPalette = useMemo(
    () =>
      allPalettes.find((p) => p.id === prefs.activePaletteId) ?? BUILT_IN_PALETTES[0],
    [allPalettes, prefs.activePaletteId],
  );

  // Deterministic CSV parsing & hierarchy build
  const parseResult = useMemo(() => {
    if (!rawCsv || !columnMapping) return null;
    return buildGanttHierarchy(rawCsv, columnMapping);
  }, [rawCsv, columnMapping]);

  const tasks: GanttTask[] = parseResult?.tasks ?? [];
  const diagnostics = parseResult?.diagnostics ?? [];

  // Initialize task selection whenever a new dataset is parsed
  const loadCsvText = (
    text: string,
    fileName: string,
    delimiterOpt: DelimiterOption,
    isSample = false,
  ) => {
    const parsedRaw = parseRawCsv(text, fileName, delimiterOpt);
    const inferred = inferColumnMapping(parsedRaw.headers);
    const built = buildGanttHierarchy(parsedRaw, inferred.mapping);

    setRawCsv(parsedRaw);
    setColumnMapping(inferred.mapping);
    setSelectedTaskIds(new Set(built.tasks.map((task) => task.id)));
    setCollapsedBranchIds(new Set());
    setAutoModeOverrideParentIds(new Set());
    setInspectedTaskId(null);
    setSearchQuery('');

    if (inferred.needsReview) {
      setShowColumnMapper(true);
    }

    if (built.diagnostics.length > 0) {
      setDiagnosticsOpen(true);
    }

    if (isSample) {
      setPrefs((prev) => ({
        ...prev,
        chartTitle:
          prev.locale === 'pt-BR'
            ? 'Implantação ERP 2026 — Cronograma Mestre'
            : 'ERP Rollout 2026 — Master Schedule',
        layout: {
          ...prev.layout,
          todayMode: 'simulated',
          simulatedTodayDate: SAMPLE_SIMULATED_TODAY,
          showTodayLine: true,
        },
      }));
      showToast(t(locale, 'toastSampleLoaded'));
    } else {
      setPrefs((prev) => ({
        ...prev,
        chartTitle: fileName.replace(/\.csv$/i, ''),
      }));
      showToast(t(locale, 'toastCsvLoaded', {count: built.tasks.length}));
    }
  };

  const handleFileSelected = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      loadCsvText(content, file.name, prefs.delimiterOption, false);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDelimiterChange = (nextOpt: DelimiterOption) => {
    setPrefs((prev) => ({...prev, delimiterOption: nextOpt}));
    if (rawCsv) {
      const reparsed = parseRawCsv(rawCsv.rawText, rawCsv.fileName, nextOpt);
      const inferred = inferColumnMapping(reparsed.headers);
      const built = buildGanttHierarchy(reparsed, inferred.mapping);
      setRawCsv(reparsed);
      setColumnMapping(inferred.mapping);
      setSelectedTaskIds(new Set(built.tasks.map((task) => task.id)));
      if (inferred.needsReview) setShowColumnMapper(true);
    }
  };

  const handleApplyColumnMapping = (nextMapping: ColumnMapping) => {
    setColumnMapping(nextMapping);
    setShowColumnMapper(false);
    if (rawCsv) {
      const built = buildGanttHierarchy(rawCsv, nextMapping);
      setSelectedTaskIds(new Set(built.tasks.map((task) => task.id)));
      if (built.diagnostics.length > 0) setDiagnosticsOpen(true);
    }
  };

  // Compute visible tasks on the Gantt chart honoring:
  // 1) Manual per-task checkboxes
  // 2) Auto Mode (hides descendants of 100%-complete parents unless manually overridden via Inspect)
  const {visibleTasks, hiddenDescendantCountByParent} = useMemo(() => {
    const taskMap = new Map<string, GanttTask>();
    for (const task of tasks) taskMap.set(task.id, task);

    const hiddenCounts: Record<string, number> = {};
    const autoHiddenIds = new Set<string>();

    if (prefs.autoModeEnabled) {
      for (const task of tasks) {
        if (
          task.isParent &&
          task.progressPct >= 100 &&
          !autoModeOverrideParentIds.has(task.id)
        ) {
          hiddenCounts[task.id] = task.descendantIds.length;
          for (const dId of task.descendantIds) {
            autoHiddenIds.add(dId);
          }
        }
      }
    }

    const filtered = tasks.filter((task) => {
      if (!selectedTaskIds.has(task.id)) return false;
      if (autoHiddenIds.has(task.id)) return false;
      return true;
    });

    return {
      visibleTasks: filtered,
      hiddenDescendantCountByParent: hiddenCounts,
    };
  }, [tasks, selectedTaskIds, prefs.autoModeEnabled, autoModeOverrideParentIds]);

  const activeTodayIso = useMemo(() => getActiveTodayIso(prefs.layout), [prefs.layout]);

  const criticalPath = useMemo(() => computeCriticalPath(tasks), [tasks]);

  const geometry = useMemo(
    () =>
      computeGanttGeometry({
        tasks: visibleTasks,
        allTasks: tasks,
        criticalPath,
        palette: activePalette,
        layout: prefs.layout,
        todayIso: activeTodayIso,
        hiddenDescendantCountByParent,
      }),
    [
      visibleTasks,
      tasks,
      criticalPath,
      activePalette,
      prefs.layout,
      activeTodayIso,
      hiddenDescendantCountByParent,
    ],
  );

  const pagination = useMemo(
    () =>
      computePaginationPlan(
        {
          rowCount: Math.max(1, visibleTasks.length),
          rowHeights: geometry.bars.map((b) => b.rowHeight),
          timelineStartDay: geometry.timelineStartDay,
          timelineEndDay: geometry.timelineEndDay,
          leftTableWidth: GANTT_METRICS.leftTableWidth,
          dayWidth: geometry.dayWidth,
          rowHeight: GANTT_METRICS.rowHeight,
          headerHeight: geometry.headerHeight,
          chromeHeight: 88,
        },
        prefs.layout,
      ),
    [visibleTasks.length, geometry, prefs.layout],
  );

  // Task selection & hierarchy handlers
  const handleToggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleToggleBranchCollapse = (taskId: string) => {
    setCollapsedBranchIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleToggleAutoOverride = (parentId: string) => {
    setAutoModeOverrideParentIds((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) next.delete(parentId);
      else next.add(parentId);
      return next;
    });
  };

  // Palette CRUD & JSON import/export
  const handleCreatePalette = () => {
    const newPal = createCustomPaletteFrom(
      activePalette,
      `${activePalette.name} (Custom ${prefs.customPalettes.length + 1})`,
    );
    setPrefs((prev) => ({
      ...prev,
      customPalettes: [...prev.customPalettes, newPal],
      activePaletteId: newPal.id,
    }));
  };

  const handleDuplicatePalette = (palette: ColorPalette) => {
    const dup = createCustomPaletteFrom(palette, `${palette.name} (Copy)`);
    setPrefs((prev) => ({
      ...prev,
      customPalettes: [...prev.customPalettes, dup],
      activePaletteId: dup.id,
    }));
  };

  const handleUpdateCustomPalette = (updated: ColorPalette) => {
    setPrefs((prev) => ({
      ...prev,
      customPalettes: prev.customPalettes.map((p) =>
        p.id === updated.id ? updated : p,
      ),
    }));
  };

  const handleDeleteCustomPalette = (id: string) => {
    setPrefs((prev) => {
      const remaining = prev.customPalettes.filter((p) => p.id !== id);
      return {
        ...prev,
        customPalettes: remaining,
        activePaletteId:
          prev.activePaletteId === id ? BUILT_IN_PALETTES[0].id : prev.activePaletteId,
      };
    });
  };

  const handleExportPalettesJson = () => {
    const payload =
      prefs.customPalettes.length > 0 ? prefs.customPalettes : [activePalette];
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'ganttstudio-palettes.json');
  };

  const handleImportPalettesJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const validated = validateImportedPalettes(parsed);
        if (!validated) {
          showToast(t(locale, 'toastInvalidJson'), 'error');
          return;
        }
        setPrefs((prev) => ({
          ...prev,
          customPalettes: [...prev.customPalettes, ...validated],
          activePaletteId: validated[0].id,
        }));
        showToast(t(locale, 'toastPaletteImported', {count: validated.length}));
      } catch {
        showToast(t(locale, 'toastInvalidJson'), 'error');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  // Full View Config JSON import/export
  const handleExportConfigJson = () => {
    const blob = new Blob([JSON.stringify(prefs, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'ganttstudio-view-config.json');
  };

  const handleImportConfigJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as Partial<PersistedPreferences>;
        if (!parsed || typeof parsed !== 'object') {
          showToast(t(locale, 'toastInvalidJson'), 'error');
          return;
        }
        setPrefs((prev) => mergePreferences(prev, parsed));
        showToast(t(locale, 'toastConfigImported'));
      } catch {
        showToast(t(locale, 'toastInvalidJson'), 'error');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleResetPreferences = () => {
    setPrefs(getDefaultPreferences());
    showToast(t(locale, 'toastPrefsReset'));
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], {
      type: 'text/csv;charset=utf-8',
    });
    triggerBlobDownload(blob, SAMPLE_CSV_FILENAME);
  };

  const updateLayout = (patch: Partial<LayoutConfig>) => {
    setPrefs((prev) => ({
      ...prev,
      layout: {...prev.layout, ...patch},
    }));
  };

  // Export handlers
  const exportBaseOptions = {
    tasks: visibleTasks,
    allTasks: tasks,
    criticalPath,
    palette: activePalette,
    layout: prefs.layout,
    locale,
    todayIso: activeTodayIso,
    chartTitle: prefs.chartTitle || rawCsv?.fileName.replace(/\.csv$/i, '') || t(locale, 'appTitle'),
    hiddenDescendantCountByParent,
  };

  const handleExportSvg = () => {
    try {
      exportGanttSvg(exportBaseOptions);
      showToast(t(locale, 'exportSuccess', {format: 'SVG'}));
    } catch (err) {
      showToast(
        t(locale, 'exportError', {
          format: 'SVG',
          reason: err instanceof Error ? err.message : String(err),
        }),
        'error',
      );
    }
  };

  const handleExportPng = async () => {
    setExportingFormat('PNG');
    try {
      await exportGanttPng(exportBaseOptions);
      showToast(t(locale, 'exportSuccess', {format: 'PNG'}));
    } catch (err) {
      showToast(
        t(locale, 'exportError', {
          format: 'PNG',
          reason: err instanceof Error ? err.message : String(err),
        }),
        'error',
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdf = async () => {
    setExportingFormat('PDF');
    try {
      await exportGanttPdf({...exportBaseOptions, pagination});
      showToast(t(locale, 'exportSuccess', {format: 'PDF'}));
    } catch (err) {
      showToast(
        t(locale, 'exportError', {
          format: 'PDF',
          reason: err instanceof Error ? err.message : String(err),
        }),
        'error',
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPptx = async () => {
    setExportingFormat('PPTX');
    try {
      await exportGanttPptx({...exportBaseOptions, pagination});
      showToast(t(locale, 'exportSuccess', {format: 'PPTX'}));
    } catch (err) {
      showToast(
        t(locale, 'exportError', {
          format: 'PPTX',
          reason: err instanceof Error ? err.message : String(err),
        }),
        'error',
      );
    } finally {
      setExportingFormat(null);
    }
  };

  // Drag and drop CSV anywhere in workspace
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  };

  const sidebarTabs: Array<{
    id: SidebarTab;
    label: string;
    Icon: typeof ListTree;
  }> = [
    {id: 'tasks', label: t(locale, 'tabTasks'), Icon: ListTree},
    {id: 'palettes', label: t(locale, 'tabPalettes'), Icon: Palette},
    {id: 'layout', label: t(locale, 'tabLayout'), Icon: LayoutGrid},
    {id: 'settings', label: t(locale, 'tabSettings'), Icon: Settings},
  ];

  const errorIssueCount = diagnostics.filter((d) => d.severity === 'error').length;

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden Global CSV File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      {/* Top Action Bar (Clean Single-Row Contract) */}
      <header className="h-14 px-5 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Wordmark */}
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          {t(locale, 'appTitle')}
        </span>

        {/* Zone 2: Clean Single-Line Workspace Actions */}
        <nav className="flex items-center gap-5 text-xs font-medium text-slate-600 overflow-x-auto">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{rawCsv ? t(locale, 'replaceCsv') : t(locale, 'uploadCsv')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              loadCsvText(
                SAMPLE_CSV_CONTENT,
                SAMPLE_CSV_FILENAME,
                prefs.delimiterOption,
                true,
              )
            }
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{t(locale, 'loadSample')}</span>
          </button>

          {rawCsv && (
            <button
              type="button"
              onClick={() => setDiagnosticsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                diagnostics.length > 0
                  ? errorIssueCount > 0
                    ? 'text-red-700 hover:text-red-800'
                    : 'text-amber-700 hover:text-amber-800'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {diagnostics.length > 0
                  ? t(locale, 'issuesCount', {count: diagnostics.length})
                  : t(locale, 'noIssues')}
              </span>
            </button>
          )}

          <div className="flex items-center gap-1 pl-2 border-l border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setPrefs((prev) => ({...prev, locale: 'pt-BR'}))}
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors whitespace-nowrap ${
                locale === 'pt-BR'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              PT-BR
            </button>
            <button
              type="button"
              onClick={() => setPrefs((prev) => ({...prev, locale: 'en'}))}
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors whitespace-nowrap ${
                locale === 'en'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('layout');
              if (prefs.sidebarCollapsed) {
                setPrefs((prev) => ({...prev, sidebarCollapsed: false}));
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(locale, 'exportBtn')}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Collapsible Left Sidebar + Full Gantt Viewport */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Collapsible Left Sidebar */}
        <aside
          className={`bg-white border-r border-slate-200 flex flex-col shrink-0 transition-[width] duration-150 ${
            prefs.sidebarCollapsed ? 'w-12' : 'w-80'
          }`}
        >
          {prefs.sidebarCollapsed ? (
            <div className="flex flex-col items-center py-2.5 gap-2">
              <button
                type="button"
                onClick={() =>
                  setPrefs((prev) => ({...prev, sidebarCollapsed: false}))
                }
                title={t(locale, 'expandSidebar')}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
              <div className="w-6 border-t border-slate-200 my-1" />
              {sidebarTabs.map(({id, label, Icon}) => (
                <button
                  key={id}
                  type="button"
                  title={label}
                  onClick={() => {
                    setActiveTab(id);
                    setPrefs((prev) => ({...prev, sidebarCollapsed: false}));
                  }}
                  className={`p-2 rounded-md transition-colors ${
                    activeTab === id
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          ) : (
            <>
              {/* Sidebar Tab Rail + Collapse Button */}
              <div className="px-2 pt-2 border-b border-slate-200 flex items-center justify-between gap-1 bg-slate-50/70">
                <div className="flex items-center gap-0.5 flex-1">
                  {sidebarTabs.map(({id, label, Icon}) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`flex-1 flex items-center justify-center gap-1 px-1.5 py-2 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
                        activeTab === id
                          ? 'border-blue-700 text-blue-700'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPrefs((prev) => ({...prev, sidebarCollapsed: true}))
                  }
                  title={t(locale, 'collapseSidebar')}
                  className="p-1.5 mb-0.5 text-slate-400 hover:text-slate-800 rounded shrink-0"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>

              {/* Active Sidebar Tab Content */}
              <div className="flex-1 min-h-0 overflow-hidden">
                {activeTab === 'tasks' && (
                  <TasksPanel
                    locale={locale}
                    tasks={tasks}
                    visibleTaskCount={visibleTasks.length}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    autoModeEnabled={prefs.autoModeEnabled}
                    onToggleAutoMode={(enabled) =>
                      setPrefs((prev) => ({...prev, autoModeEnabled: enabled}))
                    }
                    selectedTaskIds={selectedTaskIds}
                    onToggleTaskSelection={handleToggleTaskSelection}
                    onSelectAll={() =>
                      setSelectedTaskIds(new Set(tasks.map((task) => task.id)))
                    }
                    onDeselectAll={() => setSelectedTaskIds(new Set())}
                    collapsedBranchIds={collapsedBranchIds}
                    onToggleBranchCollapse={handleToggleBranchCollapse}
                    onExpandAll={() => setCollapsedBranchIds(new Set())}
                    onCollapseAll={() =>
                      setCollapsedBranchIds(
                        new Set(tasks.filter((task) => task.isParent).map((t) => t.id)),
                      )
                    }
                    autoModeOverrideParentIds={autoModeOverrideParentIds}
                    onToggleAutoOverride={handleToggleAutoOverride}
                    hiddenDescendantCountByParent={hiddenDescendantCountByParent}
                    highlightedTaskId={inspectedTaskId}
                    onSelectTaskForInspect={(id) => setInspectedTaskId(id)}
                    hasRawCsv={rawCsv !== null}
                    delimiterOption={prefs.delimiterOption}
                    detectedDelimiter={rawCsv?.detectedDelimiter ?? ','}
                    onDelimiterChange={handleDelimiterChange}
                    onOpenColumnMapper={() => setShowColumnMapper(true)}
                  />
                )}

                {activeTab === 'palettes' && (
                  <PalettesPanel
                    locale={locale}
                    builtInPalettes={BUILT_IN_PALETTES}
                    customPalettes={prefs.customPalettes}
                    activePaletteId={activePalette.id}
                    onSelectPalette={(id) =>
                      setPrefs((prev) => ({...prev, activePaletteId: id}))
                    }
                    onCreatePalette={handleCreatePalette}
                    onDuplicatePalette={handleDuplicatePalette}
                    onUpdateCustomPalette={handleUpdateCustomPalette}
                    onDeleteCustomPalette={handleDeleteCustomPalette}
                    onExportPalettesJson={handleExportPalettesJson}
                    onImportPalettesJson={handleImportPalettesJson}
                  />
                )}

                {activeTab === 'layout' && (
                  <LayoutExportPanel
                    locale={locale}
                    layout={prefs.layout}
                    pagination={pagination}
                    onUpdateLayout={updateLayout}
                    hasTasks={visibleTasks.length > 0}
                    exportingFormat={exportingFormat}
                    onExportSvg={handleExportSvg}
                    onExportPng={handleExportPng}
                    onExportPdf={handleExportPdf}
                    onExportPptx={handleExportPptx}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsPanel
                    locale={locale}
                    onChangeLocale={(loc) =>
                      setPrefs((prev) => ({...prev, locale: loc}))
                    }
                    chartTitle={prefs.chartTitle}
                    onChartTitleChange={(title) =>
                      setPrefs((prev) => ({...prev, chartTitle: title}))
                    }
                    onDownloadSampleCsv={handleDownloadSampleCsv}
                    onExportConfigJson={handleExportConfigJson}
                    onImportConfigJson={handleImportConfigJson}
                    onResetPreferences={handleResetPreferences}
                    onOpenPackagingGuide={() => setPackagingOpen(true)}
                  />
                )}
              </div>
            </>
          )}
        </aside>

        {/* Main Viewport Column (Gantt Canvas + Dismissible Diagnostics Drawer) */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {!rawCsv ? (
            /* Clean Empty State Dropzone */
            <div className="flex-1 flex items-center justify-center p-8 bg-slate-50">
              <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-10 text-center space-y-6">
                <div className="mx-auto w-12 h-12 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <FolderOpen className="w-6 h-6" />
                </div>

                <div className="space-y-2 max-w-lg mx-auto">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 text-balance">
                    {t(locale, 'emptyTitle')}
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {t(locale, 'emptySubtitle')}
                  </p>
                </div>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-lg px-6 py-8 bg-slate-50/70 hover:bg-blue-50/30 cursor-pointer transition-colors space-y-2"
                >
                  <p className="text-sm font-medium text-slate-800">
                    {t(locale, 'emptyDropHint')}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    {t(locale, 'emptyFormatNote')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{t(locale, 'emptyBrowseFile')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      loadCsvText(
                        SAMPLE_CSV_CONTENT,
                        SAMPLE_CSV_FILENAME,
                        prefs.delimiterOption,
                        true,
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-slate-600" />
                    <span>{t(locale, 'emptyLoadSample')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t(locale, 'downloadSampleCsv')}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <GanttCanvas
              locale={locale}
              geometry={geometry}
              pagination={pagination}
              palette={activePalette}
              layout={prefs.layout}
              todayIso={activeTodayIso}
              selectedTaskId={inspectedTaskId}
              onSelectTask={setInspectedTaskId}
            />
          )}

          {/* Dismissible Diagnostics Drawer */}
          <DiagnosticsDrawer
            locale={locale}
            issues={diagnostics}
            isOpen={diagnosticsOpen}
            onClose={() => setDiagnosticsOpen(false)}
            onFocusTask={(taskId) => {
              setInspectedTaskId(taskId);
              setActiveTab('tasks');
              if (prefs.sidebarCollapsed) {
                setPrefs((prev) => ({...prev, sidebarCollapsed: false}));
              }
            }}
          />
        </main>
      </div>

      {/* Drag & Drop Full-Window Overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-blue-950/50 backdrop-blur-[1px] flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white border-2 border-dashed border-blue-600 rounded-xl px-10 py-8 text-center shadow-2xl space-y-1.5">
            <Upload className="w-8 h-8 text-blue-700 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              {t(locale, 'dropOverlayTitle')}
            </p>
            <p className="text-xs font-mono text-slate-500">
              {t(locale, 'dropOverlaySubtitle')}
            </p>
          </div>
        </div>
      )}

      {/* Column Mapping Modal */}
      {showColumnMapper && rawCsv && columnMapping && (
        <ColumnMapperModal
          locale={locale}
          rawCsv={rawCsv}
          initialMapping={columnMapping}
          onApply={handleApplyColumnMapping}
          onClose={() => setShowColumnMapper(false)}
        />
      )}

      {/* Offline & Windows .exe Packaging Guide Modal */}
      <PackagingGuideModal
        locale={locale}
        isOpen={packagingOpen}
        onClose={() => setPackagingOpen(false)}
      />

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg border shadow-lg text-xs font-medium ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
