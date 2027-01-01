import type {TranslationKey} from '../i18n/types';

export type CsvDelimiter = ',' | ';';
export type DelimiterOption = 'auto' | CsvDelimiter;

export type CanonicalColumn =
  | 'id'
  | 'parent_id'
  | 'name'
  | 'start_date'
  | 'end_date'
  | 'duration_days'
  | 'progress_pct'
  | 'dependencies'
  | 'phase';

export type ColumnMapping = Record<CanonicalColumn, string | null>;

export interface RawCsvData {
  fileName: string;
  rawText: string;
  detectedDelimiter: CsvDelimiter;
  activeDelimiter: CsvDelimiter;
  headers: string[];
  rows: string[][];
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface DiagnosticIssue {
  id: string;
  severity: DiagnosticSeverity;
  code: TranslationKey;
  params?: Record<string, string | number>;
  rowNumber?: number;
  taskId?: string;
  field?: string;
}

export type ScheduleStatus = 'completed' | 'on_track' | 'at_risk' | 'delayed';

export interface GanttTask {
  id: string;
  parentId: string | null;
  name: string;
  phase: string;
  startDate: string; // strict ISO YYYY-MM-DD
  endDate: string; // strict ISO YYYY-MM-DD
  startDayIndex: number; // UTC day number
  endDayIndex: number; // UTC day number
  durationDays: number; // Mon-Fri working days (0 = milestone)
  progressPct: number; // 0..100
  dependencies: string[];
  isMilestone: boolean;
  isParent: boolean;
  depth: number;
  childrenIds: string[];
  descendantIds: string[];
  rowNumber: number;
  hasWarning: boolean;
  orphanWarning?: boolean;
}

export interface ParseResult {
  tasks: GanttTask[];
  taskMap: Record<string, GanttTask>;
  diagnostics: DiagnosticIssue[];
  minDayIndex: number;
  maxDayIndex: number;
  needsMappingReview: boolean;
}
