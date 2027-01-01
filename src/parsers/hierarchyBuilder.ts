import {
  addWorkingDays,
  countWorkingDays,
  dayIndexToIso,
  isoToDayIndex,
  validateIsoDate,
} from './dateUtils';
import type {
  CanonicalColumn,
  ColumnMapping,
  DiagnosticIssue,
  GanttTask,
  ParseResult,
  RawCsvData,
  ScheduleStatus,
} from './types';

function makeIssue(
  partial: Omit<DiagnosticIssue, 'id'>,
  counter: {n: number},
): DiagnosticIssue {
  counter.n += 1;
  return {
    id: `diag-${counter.n}`,
    ...partial,
  };
}

function getCell(
  row: string[],
  headerIndexMap: Record<string, number>,
  mapping: ColumnMapping,
  col: CanonicalColumn,
): string {
  const headerName = mapping[col];
  if (!headerName) return '';
  const idx = headerIndexMap[headerName];
  if (idx === undefined || idx < 0 || idx >= row.length) return '';
  return (row[idx] ?? '').trim();
}

function parseProgress(
  raw: string,
  taskName: string,
  rowNumber: number,
  taskId: string,
  diagnostics: DiagnosticIssue[],
  counter: {n: number},
): number {
  if (!raw) return 0;

  const hasPercentSign = raw.includes('%');
  const cleaned = raw.replace(/%/g, '').replace(',', '.').trim();
  const num = Number(cleaned);

  if (Number.isNaN(num) || !Number.isFinite(num)) {
    diagnostics.push(
      makeIssue(
        {
          severity: 'warning',
          code: 'diag_progress_invalid',
          params: {raw, name: taskName},
          rowNumber,
          taskId,
          field: 'progress_pct',
        },
        counter,
      ),
    );
    return 0;
  }

  // Handle clear fractional decimal notation (e.g., "0.5", "0.75", "1.0") when no % sign is present
  if (!hasPercentSign && num > 0 && num <= 1 && /[.,]/.test(raw)) {
    const normalized = Math.round(num * 100);
    diagnostics.push(
      makeIssue(
        {
          severity: 'warning',
          code: 'diag_progress_decimal_normalized',
          params: {raw, name: taskName, normalized},
          rowNumber,
          taskId,
          field: 'progress_pct',
        },
        counter,
      ),
    );
    return normalized;
  }

  if (num < 0 || num > 100) {
    const clamped = Math.max(0, Math.min(100, Math.round(num)));
    diagnostics.push(
      makeIssue(
        {
          severity: 'warning',
          code: 'diag_progress_clamped',
          params: {raw, name: taskName, clamped},
          rowNumber,
          taskId,
          field: 'progress_pct',
        },
        counter,
      ),
    );
    return clamped;
  }

  return Math.round(num);
}

function parseDuration(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(',', '.').replace(/[^\d.-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

function parseDependencies(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[|,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

interface DraftTask {
  id: string;
  parentId: string | null;
  name: string;
  phase: string;
  startDayIndex: number | null;
  endDayIndex: number | null;
  durationDays: number | null;
  progressPct: number;
  dependencies: string[];
  rowNumber: number;
  hasWarning: boolean;
  orphanWarning: boolean;
}

export function buildGanttHierarchy(
  rawCsv: RawCsvData,
  mapping: ColumnMapping,
): ParseResult {
  const diagnostics: DiagnosticIssue[] = [];
  const counter = {n: 0};

  const headerIndexMap: Record<string, number> = {};
  rawCsv.headers.forEach((h, idx) => {
    if (headerIndexMap[h] === undefined) {
      headerIndexMap[h] = idx;
    }
  });

  const drafts: DraftTask[] = [];
  const seenIds = new Set<string>();

  rawCsv.rows.forEach((row, idx) => {
    const rowNumber = idx + 2; // 1-based including header
    const rawId = getCell(row, headerIndexMap, mapping, 'id');
    const rawParent = getCell(row, headerIndexMap, mapping, 'parent_id');
    const rawName = getCell(row, headerIndexMap, mapping, 'name');
    const rawStart = getCell(row, headerIndexMap, mapping, 'start_date');
    const rawEnd = getCell(row, headerIndexMap, mapping, 'end_date');
    const rawDuration = getCell(row, headerIndexMap, mapping, 'duration_days');
    const rawProgress = getCell(row, headerIndexMap, mapping, 'progress_pct');
    const rawDeps = getCell(row, headerIndexMap, mapping, 'dependencies');
    const rawPhase = getCell(row, headerIndexMap, mapping, 'phase');

    let hasWarning = false;

    let id = rawId;
    if (!id) {
      id = `AUTO_${rowNumber}`;
      hasWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'warning',
            code: 'diag_generated_id',
            params: {row: rowNumber, newId: id},
            rowNumber,
            taskId: id,
            field: 'id',
          },
          counter,
        ),
      );
    } else if (seenIds.has(id)) {
      const original = id;
      let suffix = 2;
      while (seenIds.has(`${original}_${suffix}`)) suffix += 1;
      id = `${original}_${suffix}`;
      hasWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'warning',
            code: 'diag_duplicate_id',
            params: {id: original, row: rowNumber, newId: id},
            rowNumber,
            taskId: id,
            field: 'id',
          },
          counter,
        ),
      );
    }
    seenIds.add(id);

    const name = rawName || id;
    const durationParsed = parseDuration(rawDuration);

    // Strict ISO start_date validation
    const startCheck = validateIsoDate(rawStart);
    let startDayIndex: number | null = null;
    if (startCheck.valid && startCheck.dayIndex !== undefined) {
      startDayIndex = startCheck.dayIndex;
    } else if (rawStart) {
      hasWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'error',
            code: startCheck.isNonIsoFormat ? 'diag_non_iso_date' : 'diag_invalid_date',
            params: {field: 'start_date', value: rawStart},
            rowNumber,
            taskId: id,
            field: 'start_date',
          },
          counter,
        ),
      );
    }

    // Strict ISO end_date validation
    const endCheck = validateIsoDate(rawEnd);
    let endDayIndex: number | null = null;
    if (endCheck.valid && endCheck.dayIndex !== undefined) {
      endDayIndex = endCheck.dayIndex;
    } else if (rawEnd) {
      hasWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'error',
            code: endCheck.isNonIsoFormat ? 'diag_non_iso_date' : 'diag_invalid_date',
            params: {field: 'end_date', value: rawEnd},
            rowNumber,
            taskId: id,
            field: 'end_date',
          },
          counter,
        ),
      );
    }

    const progressPct = parseProgress(
      rawProgress,
      name,
      rowNumber,
      id,
      diagnostics,
      counter,
    );

    // Resolve end_date when start_date is valid
    if (startDayIndex !== null) {
      if (endDayIndex === null) {
        if (durationParsed === 0) {
          endDayIndex = startDayIndex;
        } else if (durationParsed !== null) {
          endDayIndex = addWorkingDays(startDayIndex, durationParsed);
          hasWarning = true;
          diagnostics.push(
            makeIssue(
              {
                severity: 'info',
                code: 'diag_computed_end_date',
                params: {
                  name,
                  computed: dayIndexToIso(endDayIndex),
                  days: durationParsed,
                },
                rowNumber,
                taskId: id,
                field: 'end_date',
              },
              counter,
            ),
          );
        } else {
          endDayIndex = startDayIndex;
          hasWarning = true;
          diagnostics.push(
            makeIssue(
              {
                severity: 'warning',
                code: 'diag_missing_end_fallback',
                params: {name, start: dayIndexToIso(startDayIndex)},
                rowNumber,
                taskId: id,
                field: 'end_date',
              },
              counter,
            ),
          );
        }
      } else if (endDayIndex < startDayIndex) {
        const badEndIso = dayIndexToIso(endDayIndex);
        const startIso = dayIndexToIso(startDayIndex);
        hasWarning = true;
        if (durationParsed !== null) {
          endDayIndex = addWorkingDays(startDayIndex, durationParsed);
          diagnostics.push(
            makeIssue(
              {
                severity: 'warning',
                code: 'diag_swapped_dates_recomputed',
                params: {
                  name,
                  start: startIso,
                  end: badEndIso,
                  computed: dayIndexToIso(endDayIndex),
                  days: durationParsed,
                },
                rowNumber,
                taskId: id,
                field: 'end_date',
              },
              counter,
            ),
          );
        } else {
          endDayIndex = startDayIndex;
          diagnostics.push(
            makeIssue(
              {
                severity: 'warning',
                code: 'diag_swapped_dates_corrected',
                params: {name, start: startIso, end: badEndIso},
                rowNumber,
                taskId: id,
                field: 'end_date',
              },
              counter,
            ),
          );
        }
      }
    }

    drafts.push({
      id,
      parentId: rawParent || null,
      name,
      phase: rawPhase,
      startDayIndex,
      endDayIndex,
      durationDays: durationParsed,
      progressPct,
      dependencies: parseDependencies(rawDeps),
      rowNumber,
      hasWarning,
      orphanWarning: false,
    });
  });

  // Index drafts by ID for parent resolution and cycle breaking
  const draftMap = new Map<string, DraftTask>();
  for (const d of drafts) {
    draftMap.set(d.id, d);
  }

  // 1) Orphan parent_id check
  for (const d of drafts) {
    if (d.parentId && !draftMap.has(d.parentId)) {
      const missingParent = d.parentId;
      d.parentId = null;
      d.hasWarning = true;
      d.orphanWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'warning',
            code: 'diag_orphan_parent',
            params: {parentId: missingParent, name: d.name},
            rowNumber: d.rowNumber,
            taskId: d.id,
            field: 'parent_id',
          },
          counter,
        ),
      );
    }
  }

  // 2) Circular parent_id cycle detection & safe breaking
  for (const d of drafts) {
    if (!d.parentId) continue;
    const visited: string[] = [d.id];
    const visitedSet = new Set<string>([d.id]);
    let curr: string | null = d.parentId;

    while (curr) {
      if (visitedSet.has(curr)) {
        // Cycle detected! Break edge on d
        const cyclePath = [...visited, curr].join(' -> ');
        d.parentId = null;
        d.hasWarning = true;
        diagnostics.push(
          makeIssue(
            {
              severity: 'warning',
              code: 'diag_circular_parent',
              params: {cycle: cyclePath},
              rowNumber: d.rowNumber,
              taskId: d.id,
              field: 'parent_id',
            },
            counter,
          ),
        );
        break;
      }
      visited.push(curr);
      visitedSet.add(curr);
      curr = draftMap.get(curr)?.parentId ?? null;
    }
  }

  // 3) Parent roll-up for parents missing start_date when children have valid dates
  const tempChildren = new Map<string, DraftTask[]>();
  for (const d of drafts) {
    if (d.parentId) {
      const list = tempChildren.get(d.parentId) ?? [];
      list.push(d);
      tempChildren.set(d.parentId, list);
    }
  }

  function resolveParentRollup(taskId: string, stack = new Set<string>()): {
    start: number | null;
    end: number | null;
  } {
    const node = draftMap.get(taskId);
    if (!node || stack.has(taskId)) return {start: null, end: null};
    if (node.startDayIndex !== null && node.endDayIndex !== null) {
      return {start: node.startDayIndex, end: node.endDayIndex};
    }

    stack.add(taskId);
    const kids = tempChildren.get(taskId) ?? [];
    let minS = Infinity;
    let maxE = -Infinity;
    for (const k of kids) {
      const res = resolveParentRollup(k.id, stack);
      if (res.start !== null && res.end !== null) {
        if (res.start < minS) minS = res.start;
        if (res.end > maxE) maxE = res.end;
      }
    }
    stack.delete(taskId);

    if (Number.isFinite(minS) && Number.isFinite(maxE)) {
      node.startDayIndex = minS;
      node.endDayIndex = maxE;
      diagnostics.push(
        makeIssue(
          {
            severity: 'info',
            code: 'diag_parent_rollup_dates',
            params: {
              name: node.name,
              start: dayIndexToIso(minS),
              end: dayIndexToIso(maxE),
            },
            rowNumber: node.rowNumber,
            taskId: node.id,
            field: 'start_date',
          },
          counter,
        ),
      );
      return {start: minS, end: maxE};
    }
    return {start: null, end: null};
  }

  for (const d of drafts) {
    if (d.startDayIndex === null) {
      resolveParentRollup(d.id);
    }
  }

  // Filter out rows that still lack a valid startDate after roll-up
  const validDrafts: DraftTask[] = [];
  const validIds = new Set<string>();
  for (const d of drafts) {
    if (d.startDayIndex === null || d.endDayIndex === null) {
      diagnostics.push(
        makeIssue(
          {
            severity: 'error',
            code: 'diag_missing_start_date',
            params: {name: d.name},
            rowNumber: d.rowNumber,
            taskId: d.id,
            field: 'start_date',
          },
          counter,
        ),
      );
      continue;
    }
    validDrafts.push(d);
    validIds.add(d.id);
  }

  // Re-check parentIds against validIds (in case a parent was skipped due to invalid date)
  for (const d of validDrafts) {
    if (d.parentId && !validIds.has(d.parentId)) {
      const missingParent = d.parentId;
      d.parentId = null;
      d.hasWarning = true;
      d.orphanWarning = true;
      diagnostics.push(
        makeIssue(
          {
            severity: 'warning',
            code: 'diag_orphan_parent',
            params: {parentId: missingParent, name: d.name},
            rowNumber: d.rowNumber,
            taskId: d.id,
            field: 'parent_id',
          },
          counter,
        ),
      );
    }
  }

  // 4) Validate dependencies & break circular dependency loops
  const depGraph = new Map<string, string[]>();
  for (const d of validDrafts) {
    const cleanDeps: string[] = [];
    for (const depId of d.dependencies) {
      if (depId === d.id) {
        d.hasWarning = true;
        diagnostics.push(
          makeIssue(
            {
              severity: 'warning',
              code: 'diag_circular_dependency',
              params: {cycle: `${d.id} -> ${d.id}`, dep: depId},
              rowNumber: d.rowNumber,
              taskId: d.id,
              field: 'dependencies',
            },
            counter,
          ),
        );
        continue;
      }
      if (!validIds.has(depId)) {
        d.hasWarning = true;
        diagnostics.push(
          makeIssue(
            {
              severity: 'warning',
              code: 'diag_missing_dependency',
              params: {dep: depId, name: d.name},
              rowNumber: d.rowNumber,
              taskId: d.id,
              field: 'dependencies',
            },
            counter,
          ),
        );
        continue;
      }
      if (!cleanDeps.includes(depId)) {
        cleanDeps.push(depId);
      }
    }
    d.dependencies = cleanDeps;
    depGraph.set(d.id, [...cleanDeps]);
  }

  // DFS cycle detection on dependency graph
  const color = new Map<string, 0 | 1 | 2>();
  const stackPath: string[] = [];

  function dfsDep(nodeId: string) {
    color.set(nodeId, 1);
    stackPath.push(nodeId);
    const deps = depGraph.get(nodeId) ?? [];
    const kept: string[] = [];

    for (const depId of deps) {
      const st = color.get(depId) ?? 0;
      if (st === 1) {
        // Back-edge cycle found! Drop this edge safely.
        const cycleStart = stackPath.indexOf(depId);
        const cycle = [...stackPath.slice(cycleStart), depId].join(' -> ');
        const node = draftMap.get(nodeId);
        if (node) {
          node.hasWarning = true;
          diagnostics.push(
            makeIssue(
              {
                severity: 'warning',
                code: 'diag_circular_dependency',
                params: {cycle, dep: depId},
                rowNumber: node.rowNumber,
                taskId: node.id,
                field: 'dependencies',
              },
              counter,
            ),
          );
        }
      } else {
        kept.push(depId);
        if (st === 0) {
          dfsDep(depId);
        }
      }
    }

    depGraph.set(nodeId, kept);
    const node = draftMap.get(nodeId);
    if (node) {
      node.dependencies = kept;
    }

    stackPath.pop();
    color.set(nodeId, 2);
  }

  for (const d of validDrafts) {
    if ((color.get(d.id) ?? 0) === 0) {
      dfsDep(d.id);
    }
  }

  // 5) Build ordered hierarchy (depth-first preserving CSV sibling order)
  const childrenByParent = new Map<string | null, DraftTask[]>();
  for (const d of validDrafts) {
    const key = d.parentId ?? null;
    const list = childrenByParent.get(key) ?? [];
    list.push(d);
    childrenByParent.set(key, list);
  }

  const orderedTasks: GanttTask[] = [];
  const taskMap: Record<string, GanttTask> = {};

  function collectDescendants(id: string): string[] {
    const kids = childrenByParent.get(id) ?? [];
    const result: string[] = [];
    for (const k of kids) {
      result.push(k.id);
      result.push(...collectDescendants(k.id));
    }
    return result;
  }

  function traverse(parentId: string | null, depth: number) {
    const siblings = childrenByParent.get(parentId) ?? [];
    for (const d of siblings) {
      const kids = childrenByParent.get(d.id) ?? [];
      const descendantIds = collectDescendants(d.id);
      const startDay = d.startDayIndex!;
      const isParent = kids.length > 0;
      const isMilestone = d.durationDays === 0;
      const endDay = isMilestone ? startDay : d.endDayIndex!;
      const computedDuration = isMilestone
        ? 0
        : d.durationDays !== null && d.durationDays > 0
          ? d.durationDays
          : Math.max(1, countWorkingDays(startDay, endDay));

      const task: GanttTask = {
        id: d.id,
        parentId: d.parentId,
        name: d.name,
        phase: d.phase,
        startDate: dayIndexToIso(startDay),
        endDate: dayIndexToIso(endDay),
        startDayIndex: startDay,
        endDayIndex: endDay,
        durationDays: computedDuration,
        progressPct: d.progressPct,
        dependencies: d.dependencies,
        isMilestone,
        isParent,
        depth,
        childrenIds: kids.map((k) => k.id),
        descendantIds,
        rowNumber: d.rowNumber,
        hasWarning: d.hasWarning,
        orphanWarning: d.orphanWarning,
      };

      orderedTasks.push(task);
      taskMap[task.id] = task;
      traverse(d.id, depth + 1);
    }
  }

  traverse(null, 0);

  let minDayIndex = Infinity;
  let maxDayIndex = -Infinity;
  for (const t of orderedTasks) {
    if (t.startDayIndex < minDayIndex) minDayIndex = t.startDayIndex;
    if (t.endDayIndex > maxDayIndex) maxDayIndex = t.endDayIndex;
  }

  if (!Number.isFinite(minDayIndex)) {
    minDayIndex = 0;
    maxDayIndex = 0;
  }

  return {
    tasks: orderedTasks,
    taskMap,
    diagnostics,
    minDayIndex,
    maxDayIndex,
    needsMappingReview: false,
  };
}

/**
 * Deterministic schedule status evaluation relative to the active ISO Today reference date.
 */
export function computeScheduleStatus(task: GanttTask, todayIso: string): ScheduleStatus {
  if (task.progressPct >= 100) {
    return 'completed';
  }

  const check = validateIsoDate(todayIso);
  if (!check.valid || check.dayIndex === undefined) {
    return 'on_track';
  }

  const today = check.dayIndex;
  if (task.endDayIndex < today) {
    return 'delayed';
  }

  if (task.startDayIndex <= today) {
    const totalSpan = Math.max(1, task.endDayIndex - task.startDayIndex + 1);
    const elapsed = today - task.startDayIndex + 1;
    const expectedPct = (elapsed / totalSpan) * 100;
    if (task.progressPct === 0 && elapsed >= 2) {
      return 'at_risk';
    }
    if (expectedPct - task.progressPct > 22) {
      return 'at_risk';
    }
  }

  return 'on_track';
}

export function getTodayDayIndex(todayIso: string): number | null {
  try {
    return isoToDayIndex(todayIso);
  } catch {
    return null;
  }
}
