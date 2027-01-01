import type {
  CanonicalColumn,
  ColumnMapping,
  CsvDelimiter,
  DelimiterOption,
  RawCsvData,
} from './types';

export const CANONICAL_COLUMNS: CanonicalColumn[] = [
  'id',
  'parent_id',
  'name',
  'start_date',
  'end_date',
  'duration_days',
  'progress_pct',
  'dependencies',
  'phase',
];

const COLUMN_ALIASES: Record<CanonicalColumn, string[]> = {
  id: ['id', 'task_id', 'codigo', 'code', 'wbs', 'edt'],
  parent_id: ['parent_id', 'parent', 'pai', 'id_pai', 'parent_task', 'parentid'],
  name: ['name', 'task', 'task_name', 'title', 'nome', 'tarefa', 'atividade', 'descricao'],
  start_date: ['start_date', 'start', 'inicio', 'data_inicio', 'begin', 'startdate'],
  end_date: ['end_date', 'end', 'finish', 'fim', 'termino', 'data_fim', 'enddate'],
  duration_days: ['duration_days', 'duration', 'duracao', 'dias', 'days', 'workdays'],
  progress_pct: [
    'progress_pct',
    'progress',
    'percent_complete',
    'progresso',
    'concluido',
    'pct',
    'percentual',
  ],
  dependencies: [
    'dependencies',
    'dependency',
    'predecessors',
    'predecessoras',
    'dependencias',
    'deps',
  ],
  phase: ['phase', 'group', 'fase', 'grupo', 'category', 'categoria', 'workstream'],
};

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function countDelimiterInLine(line: string, delimiter: CsvDelimiter): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      count += 1;
    }
  }
  return count;
}

export function detectCsvDelimiter(rawText: string): CsvDelimiter {
  const clean = stripBom(rawText);
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 12);

  if (lines.length === 0) return ',';

  let commaTotal = 0;
  let semiTotal = 0;
  const commaCounts: number[] = [];
  const semiCounts: number[] = [];

  for (const line of lines) {
    const c = countDelimiterInLine(line, ',');
    const s = countDelimiterInLine(line, ';');
    commaTotal += c;
    semiTotal += s;
    commaCounts.push(c);
    semiCounts.push(s);
  }

  // Prefer semicolon if it appears more frequently or consistently matches header count
  if (semiTotal === 0 && commaTotal === 0) return ',';
  if (semiTotal > commaTotal) return ';';
  if (commaTotal > semiTotal) return ',';

  const semiConsistent = semiCounts.every((v) => v === semiCounts[0] && v > 0);
  const commaConsistent = commaCounts.every((v) => v === commaCounts[0] && v > 0);
  if (semiConsistent && !commaConsistent) return ';';
  return ',';
}

/**
 * RFC-4180 compliant UTF-8 CSV tokenizer supporting quoted strings, escaped quotes, and multiline cells.
 */
export function tokenizeCsv(rawText: string, delimiter: CsvDelimiter): string[][] {
  const clean = stripBom(rawText);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }

  return rows;
}

export function parseRawCsv(
  rawText: string,
  fileName: string,
  delimiterOption: DelimiterOption = 'auto',
): RawCsvData {
  const detectedDelimiter = detectCsvDelimiter(rawText);
  const activeDelimiter: CsvDelimiter =
    delimiterOption === 'auto' ? detectedDelimiter : delimiterOption;

  const matrix = tokenizeCsv(rawText, activeDelimiter);
  const headers = matrix.length > 0 ? matrix[0] : [];
  const rows = matrix.length > 1 ? matrix.slice(1) : [];

  return {
    fileName,
    rawText,
    detectedDelimiter,
    activeDelimiter,
    headers,
    rows,
  };
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
}

export function inferColumnMapping(headers: string[]): {
  mapping: ColumnMapping;
  needsReview: boolean;
} {
  const mapping: ColumnMapping = {
    id: null,
    parent_id: null,
    name: null,
    start_date: null,
    end_date: null,
    duration_days: null,
    progress_pct: null,
    dependencies: null,
    phase: null,
  };

  const usedHeaders = new Set<string>();
  const normalizedPairs = headers.map((raw) => ({
    raw,
    norm: normalizeHeader(raw),
  }));

  // Pass 1: exact canonical match
  for (const col of CANONICAL_COLUMNS) {
    const exact = normalizedPairs.find((p) => p.norm === col && !usedHeaders.has(p.raw));
    if (exact) {
      mapping[col] = exact.raw;
      usedHeaders.add(exact.raw);
    }
  }

  // Pass 2: alias match
  let usedAlias = false;
  for (const col of CANONICAL_COLUMNS) {
    if (mapping[col]) continue;
    const aliases = COLUMN_ALIASES[col];
    const hit = normalizedPairs.find(
      (p) => aliases.includes(p.norm) && !usedHeaders.has(p.raw),
    );
    if (hit) {
      mapping[col] = hit.raw;
      usedHeaders.add(hit.raw);
      usedAlias = true;
    }
  }

  const missingCritical = !mapping.name || !mapping.start_date;
  return {
    mapping,
    needsReview: missingCritical || (usedAlias && headers.length > 0 && !mapping.id),
  };
}
