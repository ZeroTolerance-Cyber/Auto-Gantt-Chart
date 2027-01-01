import {computeCriticalPath, type CriticalPathResult} from '../parsers/criticalPath';
import {
  dayIndexToIso,
  getDayOfWeek,
  getYearMonth,
  isWeekend,
  validateIsoDate,
} from '../parsers/dateUtils';
import {computeScheduleStatus} from '../parsers/hierarchyBuilder';
import type {GanttTask, ScheduleStatus} from '../parsers/types';
import type {ColorPalette} from '../state/palettes';
import type {LayoutConfig, ZoomLevel} from '../state/storage';

export interface TimelineTick {
  label: string;
  startDay: number;
  endDay: number;
  x: number;
  width: number;
}

export interface RenderedBar {
  task: GanttTask;
  rowIndex: number;
  y: number;
  rowHeight: number;
  labelX: number;
  labelLines: string[];
  labelLineHeight: number;
  barX: number;
  barY: number;
  barWidth: number;
  barHeight: number;
  progressWidth: number;
  status: ScheduleStatus;
  baseColor: string;
  fillColor: string;
  hiddenChildrenCount: number;
  isCritical: boolean;
  totalFloatDays: number | null;
}

export interface DependencyPath {
  id: string;
  fromTaskId: string;
  toTaskId: string;
  d: string;
}

export interface GanttLayoutGeometry {
  leftTableWidth: number;
  colTaskWidth: number;
  colStartWidth: number;
  colEndWidth: number;
  colPctWidth: number;
  dateHeaderHeight: number;
  todayLaneHeight: number;
  headerHeight: number;
  rowHeight: number;
  dayWidth: number;
  timelineStartDay: number;
  timelineEndDay: number;
  totalDays: number;
  timelineWidth: number;
  totalWidth: number;
  bodyHeight: number;
  totalHeight: number;
  topTicks: TimelineTick[];
  subTicks: TimelineTick[];
  weekendRanges: Array<{x: number; width: number}>;
  todayX: number | null;
  bars: RenderedBar[];
  dependencies: DependencyPath[];
  criticalPaths: DependencyPath[];
}

export const DAY_WIDTH_BY_ZOOM: Record<ZoomLevel, number> = {
  day: 32,
  week: 16,
  month: 6.5,
  quarter: 3,
};

export const GANTT_METRICS = {
  colTaskWidth: 276,
  colStartWidth: 74,
  colEndWidth: 74,
  colPctWidth: 42,
  leftTableWidth: 466,
  headerHeight: 54,
  todayLaneHeight: 28,
  rowHeight: 36,
  labelLineHeight: 14.5,
};

/** Fixed crimson red for the "Today" / "Hoje" reference line regardless of active palette. */
export const TODAY_LINE_COLOR = '#540012';

/** Fixed black for the continuous Critical Path overlay regardless of active palette. */
export const CRITICAL_PATH_COLOR = '#000000';

/** Fixed green override for 100%-completed elements (tasks, parents, milestones) regardless of active palette. */
export const COMPLETED_GREEN_COLOR = '#2E5D2C';

function estimateCharWidthPx(ch: string, isBold: boolean): number {
  const weightScale = isBold ? 1.07 : 1.0;
  if (ch === ' ') return 3.3 * weightScale;
  if ('MWmw@%&'.includes(ch)) return 9.6 * weightScale;
  if ('ilI1|!.,:;\'"`()[]ftjr-'.includes(ch)) return 3.9 * weightScale;
  if (ch >= '0' && ch <= '9') return 6.7 * weightScale;
  if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) return 7.9 * weightScale;
  return 6.4 * weightScale;
}

function estimateTextWidthPx(text: string, isBold: boolean): number {
  let width = 0;
  for (let i = 0; i < text.length; i += 1) {
    width += estimateCharWidthPx(text[i], isBold);
  }
  return width * 1.04;
}

/**
 * Deterministic Excel-style word wrapper for Task/Phase descriptions.
 * Never truncates text; creates as many lines as needed to fit within maxWidthPx.
 */
export function wrapTaskLabel(
  text: string,
  maxWidthPx: number,
  isBold: boolean,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const safeMax = Math.max(48, maxWidthPx);

  if (estimateTextWidthPx(clean, isBold) <= safeMax) {
    return [clean];
  }

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const splitOversizedWord = (word: string): string[] => {
    const chunks: string[] = [];
    let part = '';
    for (let i = 0; i < word.length; i += 1) {
      const candidate = part + word[i];
      if (part && estimateTextWidthPx(candidate, isBold) > safeMax) {
        chunks.push(part);
        part = word[i];
      } else {
        part = candidate;
      }
    }
    if (part) chunks.push(part);
    return chunks;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidthPx(candidate, isBold) <= safeMax) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }

    if (estimateTextWidthPx(word, isBold) <= safeMax) {
      current = word;
    } else {
      const broken = splitOversizedWord(word);
      for (let i = 0; i < broken.length - 1; i += 1) {
        lines.push(broken[i]);
      }
      current = broken[broken.length - 1] ?? '';
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [clean];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getIsoWeekNumber(dayIndex: number): number {
  const date = new Date(dayIndex * 86_400_000);
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.getTime();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
  }
  return 1 + Math.ceil((firstThursday - target.getTime()) / 604_800_000);
}

export function buildTimelineTicks(
  startDay: number,
  endDay: number,
  dayWidth: number,
  zoom: ZoomLevel,
): {topTicks: TimelineTick[]; subTicks: TimelineTick[]} {
  const topTicks: TimelineTick[] = [];
  const subTicks: TimelineTick[] = [];

  const dayToX = (d: number) => (d - startDay) * dayWidth;

  // Tier 1: Year-Month (or Year for quarter zoom) — strict ISO YYYY-MM / YYYY
  let cur = startDay;
  while (cur <= endDay) {
    const ym = getYearMonth(cur);
    let blockEnd = cur;
    if (zoom === 'quarter') {
      while (blockEnd + 1 <= endDay && getYearMonth(blockEnd + 1).year === ym.year) {
        blockEnd += 1;
      }
      topTicks.push({
        label: String(ym.year),
        startDay: cur,
        endDay: blockEnd,
        x: dayToX(cur),
        width: (blockEnd - cur + 1) * dayWidth,
      });
    } else {
      while (
        blockEnd + 1 <= endDay &&
        getYearMonth(blockEnd + 1).year === ym.year &&
        getYearMonth(blockEnd + 1).month === ym.month
      ) {
        blockEnd += 1;
      }
      topTicks.push({
        label: `${ym.year}-${pad2(ym.month)}`,
        startDay: cur,
        endDay: blockEnd,
        x: dayToX(cur),
        width: (blockEnd - cur + 1) * dayWidth,
      });
    }
    cur = blockEnd + 1;
  }

  // Tier 2: Sub-ticks
  if (zoom === 'day') {
    for (let d = startDay; d <= endDay; d += 1) {
      const ym = getYearMonth(d);
      subTicks.push({
        label: pad2(ym.day),
        startDay: d,
        endDay: d,
        x: dayToX(d),
        width: dayWidth,
      });
    }
  } else if (zoom === 'week') {
    let d = startDay;
    while (d <= endDay) {
      const dow = getDayOfWeek(d);
      const daysUntilSun = dow === 0 ? 0 : 7 - dow;
      const weekEnd = Math.min(endDay, d + daysUntilSun);
      const wn = getIsoWeekNumber(d);
      const ym = getYearMonth(d);
      const span = weekEnd - d + 1;
      subTicks.push({
        label: span >= 4 ? `W${pad2(wn)} · ${pad2(ym.month)}-${pad2(ym.day)}` : `W${pad2(wn)}`,
        startDay: d,
        endDay: weekEnd,
        x: dayToX(d),
        width: span * dayWidth,
      });
      d = weekEnd + 1;
    }
  } else if (zoom === 'month') {
    let d = startDay;
    while (d <= endDay) {
      const ym = getYearMonth(d);
      const half = ym.day <= 15 ? 1 : 2;
      let blockEnd = d;
      while (blockEnd + 1 <= endDay) {
        const nextYm = getYearMonth(blockEnd + 1);
        const nextHalf = nextYm.day <= 15 ? 1 : 2;
        if (nextYm.year !== ym.year || nextYm.month !== ym.month || nextHalf !== half) {
          break;
        }
        blockEnd += 1;
      }
      const span = blockEnd - d + 1;
      subTicks.push({
        label: span >= 6 ? `${pad2(ym.month)}-${pad2(ym.day)}` : pad2(ym.day),
        startDay: d,
        endDay: blockEnd,
        x: dayToX(d),
        width: span * dayWidth,
      });
      d = blockEnd + 1;
    }
  } else {
    // quarter zoom: sub-ticks are YYYY-MM
    let d = startDay;
    while (d <= endDay) {
      const ym = getYearMonth(d);
      let blockEnd = d;
      while (
        blockEnd + 1 <= endDay &&
        getYearMonth(blockEnd + 1).year === ym.year &&
        getYearMonth(blockEnd + 1).month === ym.month
      ) {
        blockEnd += 1;
      }
      subTicks.push({
        label: pad2(ym.month),
        startDay: d,
        endDay: blockEnd,
        x: dayToX(d),
        width: (blockEnd - d + 1) * dayWidth,
      });
      d = blockEnd + 1;
    }
  }

  return {topTicks, subTicks};
}

function buildConnectorPath(
  sourceBar: RenderedBar,
  targetBar: RenderedBar,
  dayWidth: number,
): string {
  const startX = sourceBar.task.isMilestone
    ? sourceBar.barX + dayWidth / 2 + 9
    : sourceBar.barX + sourceBar.barWidth;
  const startY = sourceBar.task.isParent
    ? sourceBar.y + (sourceBar.rowHeight - 14) / 2 + 4
    : sourceBar.y + sourceBar.rowHeight / 2;

  const endX = targetBar.task.isMilestone
    ? targetBar.barX + dayWidth / 2 - 10
    : targetBar.barX - 2;
  const endY = targetBar.task.isParent
    ? targetBar.y + (targetBar.rowHeight - 14) / 2 + 4
    : targetBar.y + targetBar.rowHeight / 2;

  const stub = 10;
  if (endX >= startX + stub) {
    const midX = startX + stub;
    return `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;
  }
  const goingDown = endY >= startY;
  const detourY = goingDown
    ? sourceBar.y + sourceBar.rowHeight - 3
    : sourceBar.y + 3;
  const backX = endX - stub;
  return `M ${startX} ${startY} L ${startX + stub} ${startY} L ${startX + stub} ${detourY} L ${backX} ${detourY} L ${backX} ${endY} L ${endX} ${endY}`;
}

export function computeGanttGeometry(params: {
  tasks: GanttTask[];
  allTasks?: GanttTask[];
  criticalPath?: CriticalPathResult;
  palette: ColorPalette;
  layout: LayoutConfig;
  todayIso: string;
  hiddenDescendantCountByParent: Record<string, number>;
  windowStartDay?: number;
  windowEndDay?: number;
}): GanttLayoutGeometry {
  const {
    tasks,
    allTasks,
    criticalPath,
    palette,
    layout,
    todayIso,
    hiddenDescendantCountByParent,
    windowStartDay,
    windowEndDay,
  } = params;

  const fullTaskList = allTasks ?? tasks;
  const resolvedCriticalPath = criticalPath ?? computeCriticalPath(fullTaskList);
  const allTaskMap = new Map<string, GanttTask>();
  for (const t of fullTaskList) {
    allTaskMap.set(t.id, t);
  }

  const dayWidth = DAY_WIDTH_BY_ZOOM[layout.zoomLevel];
  const {
    leftTableWidth,
    colTaskWidth,
    colStartWidth,
    colEndWidth,
    colPctWidth,
    headerHeight: dateHeaderHeight,
    todayLaneHeight: configuredTodayLaneHeight,
    rowHeight,
  } = GANTT_METRICS;

  let minDay = Infinity;
  let maxDay = -Infinity;
  for (const task of tasks) {
    if (task.startDayIndex < minDay) minDay = task.startDayIndex;
    if (task.endDayIndex > maxDay) maxDay = task.endDayIndex;
  }

  const todayCheck = validateIsoDate(todayIso);
  const todayDayIndex = todayCheck.valid && todayCheck.dayIndex !== undefined ? todayCheck.dayIndex : null;

  if (!Number.isFinite(minDay) || !Number.isFinite(maxDay)) {
    const fallback = todayDayIndex ?? 20500;
    minDay = fallback;
    maxDay = fallback + 14;
  }

  // Add comfortable horizontal breathing padding around task span
  const padBefore = layout.zoomLevel === 'day' ? 2 : layout.zoomLevel === 'week' ? 4 : 7;
  const padAfter = layout.zoomLevel === 'day' ? 4 : layout.zoomLevel === 'week' ? 7 : 12;

  const timelineStartDay = windowStartDay ?? minDay - padBefore;
  const timelineEndDay = windowEndDay ?? maxDay + padAfter;
  const totalDays = Math.max(1, timelineEndDay - timelineStartDay + 1);
  const timelineWidth = Math.ceil(totalDays * dayWidth);
  const totalWidth = leftTableWidth + timelineWidth;

  const todayX =
    layout.showTodayLine &&
    todayDayIndex !== null &&
    todayDayIndex >= timelineStartDay &&
    todayDayIndex <= timelineEndDay
      ? (todayDayIndex - timelineStartDay + 0.5) * dayWidth
      : null;

  const todayLaneHeight = todayX !== null ? configuredTodayLaneHeight : 0;
  const headerHeight = dateHeaderHeight + todayLaneHeight;

  const {topTicks, subTicks} = buildTimelineTicks(
    timelineStartDay,
    timelineEndDay,
    dayWidth,
    layout.zoomLevel,
  );

  // Merge adjacent weekend days into crisp shading rects
  const weekendRanges: Array<{x: number; width: number}> = [];
  if (layout.zoomLevel === 'day' || layout.zoomLevel === 'week') {
    let d = timelineStartDay;
    while (d <= timelineEndDay) {
      if (isWeekend(d)) {
        const start = d;
        while (d + 1 <= timelineEndDay && isWeekend(d + 1)) {
          d += 1;
        }
        weekendRanges.push({
          x: (start - timelineStartDay) * dayWidth,
          width: (d - start + 1) * dayWidth,
        });
      }
      d += 1;
    }
  }

  const bars: RenderedBar[] = [];
  const barById = new Map<string, RenderedBar>();
  const labelLineHeight = GANTT_METRICS.labelLineHeight;
  let currentY = headerHeight;

  tasks.forEach((task, rowIndex) => {
    const hiddenChildrenCount = hiddenDescendantCountByParent[task.id] ?? 0;
    const indent = 12 + task.depth * 14;
    const labelX = task.isMilestone ? indent + 12 : indent;
    const rightReserve = hiddenChildrenCount > 0 ? 30 : 10;
    const maxLabelWidth = Math.max(64, colTaskWidth - labelX - rightReserve);
    const isBoldLabel = task.isParent || task.isMilestone;
    const labelLines = wrapTaskLabel(task.name, maxLabelWidth, isBoldLabel);
    const thisRowHeight =
      labelLines.length <= 1
        ? rowHeight
        : Math.max(rowHeight, Math.ceil(16 + labelLines.length * labelLineHeight));

    const y = currentY;
    currentY += thisRowHeight;

    const status = computeScheduleStatus(task, todayIso);
    const barX = (task.startDayIndex - timelineStartDay) * dayWidth;
    const spanDays = Math.max(1, task.endDayIndex - task.startDayIndex + 1);
    const barWidth = task.isMilestone ? 16 : Math.max(10, spanDays * dayWidth);
    const barHeight = task.isMilestone ? 16 : task.isParent ? 14 : 20;
    const barY = y + (thisRowHeight - barHeight) / 2;
    const progressWidth = task.isMilestone
      ? 0
      : Math.round((barWidth * task.progressPct) / 100);

    let baseColor = palette.tokens.remainingBar;
    let fillColor = palette.tokens.progressFill;

    if (layout.paintCompletedGreen && task.progressPct >= 100) {
      baseColor = COMPLETED_GREEN_COLOR;
      fillColor = COMPLETED_GREEN_COLOR;
    } else if (task.isMilestone) {
      baseColor = palette.tokens.milestone;
      fillColor = palette.tokens.milestone;
    } else if (task.isParent) {
      baseColor = palette.tokens.parentBar;
      fillColor = palette.tokens.parentBar;
    } else if (status === 'completed') {
      baseColor = palette.tokens.completedBar;
      fillColor = palette.tokens.completedBar;
    } else if (status === 'delayed') {
      baseColor = palette.tokens.delayedBar;
      fillColor = palette.tokens.delayedBar;
    } else {
      baseColor = palette.tokens.primaryBar;
      fillColor = palette.tokens.progressFill;
    }

    const isCritical =
      resolvedCriticalPath.criticalTaskIds.has(task.id) ||
      (task.isParent &&
        hiddenChildrenCount > 0 &&
        task.descendantIds.some((descId) =>
          resolvedCriticalPath.criticalTaskIds.has(descId),
        ));
    const totalFloatDays = resolvedCriticalPath.floatByTaskId[task.id] ?? null;

    const rendered: RenderedBar = {
      task,
      rowIndex,
      y,
      rowHeight: thisRowHeight,
      labelX,
      labelLines,
      labelLineHeight,
      barX,
      barY,
      barWidth,
      barHeight,
      progressWidth,
      status,
      baseColor,
      fillColor,
      hiddenChildrenCount,
      isCritical,
      totalFloatDays,
    };
    bars.push(rendered);
    barById.set(task.id, rendered);
  });

  const bodyHeight = Math.max(rowHeight, currentY - headerHeight);
  const totalHeight = headerHeight + bodyHeight;

  // Compute clean orthogonal dependency paths between visible tasks
  const dependencies: DependencyPath[] = [];
  if (layout.showDependencies) {
    for (const targetBar of bars) {
      for (const predId of targetBar.task.dependencies) {
        const sourceBar = barById.get(predId);
        if (!sourceBar) continue;

        dependencies.push({
          id: `${predId}->${targetBar.task.id}`,
          fromTaskId: predId,
          toTaskId: targetBar.task.id,
          d: buildConnectorPath(sourceBar, targetBar, dayWidth),
        });
      }
    }
  }

  // Compute continuous Critical Path connectors (bridging safely across Auto-Mode collapsed parents)
  const criticalPaths: DependencyPath[] = [];
  if (layout.showCriticalPath) {
    const resolveVisibleBarId = (taskId: string): string | null => {
      if (barById.has(taskId)) return taskId;
      let cur = allTaskMap.get(taskId)?.parentId ?? null;
      const visited = new Set<string>([taskId]);
      while (cur && !visited.has(cur)) {
        visited.add(cur);
        if (barById.has(cur)) return cur;
        cur = allTaskMap.get(cur)?.parentId ?? null;
      }
      return null;
    };

    const seenCriticalEdges = new Set<string>();
    for (const edge of resolvedCriticalPath.criticalEdges) {
      const fromVis = resolveVisibleBarId(edge.fromTaskId);
      const toVis = resolveVisibleBarId(edge.toTaskId);
      if (!fromVis || !toVis || fromVis === toVis) continue;
      const edgeKey = `${fromVis}->${toVis}`;
      if (seenCriticalEdges.has(edgeKey)) continue;
      seenCriticalEdges.add(edgeKey);

      const sourceBar = barById.get(fromVis);
      const targetBar = barById.get(toVis);
      if (!sourceBar || !targetBar) continue;

      criticalPaths.push({
        id: `cp:${edgeKey}`,
        fromTaskId: fromVis,
        toTaskId: toVis,
        d: buildConnectorPath(sourceBar, targetBar, dayWidth),
      });
    }
  }

  return {
    leftTableWidth,
    colTaskWidth,
    colStartWidth,
    colEndWidth,
    colPctWidth,
    dateHeaderHeight,
    todayLaneHeight,
    headerHeight,
    rowHeight,
    dayWidth,
    timelineStartDay,
    timelineEndDay,
    totalDays,
    timelineWidth,
    totalWidth,
    bodyHeight,
    totalHeight,
    topTicks,
    subTicks,
    weekendRanges,
    todayX,
    bars,
    dependencies,
    criticalPaths,
  };
}

export function formatIsoShortRange(startDay: number, endDay: number): string {
  return `${dayIndexToIso(startDay)} → ${dayIndexToIso(endDay)}`;
}
