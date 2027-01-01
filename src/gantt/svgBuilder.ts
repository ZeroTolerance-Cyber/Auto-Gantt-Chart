import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';
import type {CriticalPathResult} from '../parsers/criticalPath';
import {dayIndexToIso, getSystemTodayIso} from '../parsers/dateUtils';
import type {GanttTask} from '../parsers/types';
import type {ColorPalette} from '../state/palettes';
import type {LayoutConfig} from '../state/storage';
import {
  COMPLETED_GREEN_COLOR,
  computeGanttGeometry,
  CRITICAL_PATH_COLOR,
  GANTT_METRICS,
  TODAY_LINE_COLOR,
} from './layoutEngine';
import type {PaginationTile} from './pagination';

const SANS_FONT =
  '"Plus Jakarta Sans", "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
const MONO_FONT =
  '"IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface ExportSvgOptions {
  tasks: GanttTask[];
  allTasks?: GanttTask[];
  criticalPath?: CriticalPathResult;
  palette: ColorPalette;
  layout: LayoutConfig;
  locale: Locale;
  todayIso: string;
  chartTitle: string;
  hiddenDescendantCountByParent: Record<string, number>;
  tile?: PaginationTile;
  totalPages?: number;
}

export interface BuiltSvgDocument {
  svgString: string;
  width: number;
  height: number;
}

/**
 * Generates a 100% self-contained, offline-safe vector SVG string for either the full chart
 * or a clean paginated slice with repeated task columns, timeline headers, legend, and metadata.
 */
export function buildStandaloneGanttSvg(options: ExportSvgOptions): BuiltSvgDocument {
  const {
    tasks,
    allTasks,
    criticalPath,
    palette,
    layout,
    locale,
    todayIso,
    chartTitle,
    hiddenDescendantCountByParent,
    tile,
    totalPages = 1,
  } = options;

  const slicedTasks = tile ? tasks.slice(tile.startRowIdx, tile.endRowIdx) : tasks;

  const geom = computeGanttGeometry({
    tasks: slicedTasks,
    allTasks: allTasks ?? tasks,
    criticalPath,
    palette,
    layout,
    todayIso,
    hiddenDescendantCountByParent,
    windowStartDay: tile?.startDayIndex,
    windowEndDay: tile?.endDayIndex,
  });

  const bannerHeight = 52;
  const footerHeight = 36;
  const totalWidth = geom.totalWidth;
  const totalHeight = bannerHeight + geom.totalHeight + footerHeight;

  const tokens = palette.tokens;
  const titleText = chartTitle.trim() || t(locale, 'appTitle');
  const dateSpanLabel = `${dayIndexToIso(geom.timelineStartDay)} — ${dayIndexToIso(geom.timelineEndDay)}`;
  const generatedIso = getSystemTodayIso();
  const pageNumber = tile?.pageNumber ?? 1;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">`,
  );

  // Defs: arrowhead marker + clipPath for timeline
  parts.push(`<defs>`);
  parts.push(
    `<marker id="gantt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`,
  );
  parts.push(`<path d="M 0 1 L 7 4 L 0 7 z" fill="${tokens.dependencyLine}" />`);
  parts.push(`</marker>`);
  parts.push(
    `<marker id="gantt-arrow-critical" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">`,
  );
  parts.push(`<path d="M 0 1 L 7 4 L 0 7 z" fill="${CRITICAL_PATH_COLOR}" />`);
  parts.push(`</marker>`);
  parts.push(
    `<clipPath id="timeline-clip"><rect x="${geom.leftTableWidth}" y="${geom.headerHeight}" width="${geom.timelineWidth}" height="${geom.bodyHeight}" /></clipPath>`,
  );
  parts.push(
    `<clipPath id="left-col-clip"><rect x="0" y="${geom.headerHeight}" width="${geom.colTaskWidth}" height="${geom.bodyHeight}" /></clipPath>`,
  );
  parts.push(`</defs>`);

  // Canvas background
  parts.push(
    `<rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${tokens.canvasBg}" />`,
  );

  // Top export title banner
  parts.push(
    `<rect x="0" y="0" width="${totalWidth}" height="${bannerHeight}" fill="${tokens.headerBg}" />`,
  );
  parts.push(
    `<text x="16" y="24" fill="${tokens.headerText}" font-family='${SANS_FONT}' font-size="15" font-weight="700">${escapeXml(titleText)}</text>`,
  );
  const subMeta = `${dateSpanLabel}  ·  ${t(locale, 'ganttReferenceDate')}: ${todayIso}  ·  ${t(locale, 'ganttGeneratedAt')}: ${generatedIso}`;
  parts.push(
    `<text x="16" y="41" fill="${tokens.headerText}" opacity="0.82" font-family='${MONO_FONT}' font-size="10.5">${escapeXml(subMeta)}</text>`,
  );

  if (totalPages > 1) {
    const pageLabel = t(locale, 'ganttPageLabel', {
      page: pageNumber,
      total: totalPages,
    });
    parts.push(
      `<text x="${totalWidth - 16}" y="31" text-anchor="end" fill="${tokens.headerText}" font-family='${MONO_FONT}' font-size="11" font-weight="600">${escapeXml(pageLabel)}</text>`,
    );
  }

  // Main chart group shifted down by bannerHeight
  parts.push(`<g transform="translate(0, ${bannerHeight})">`);

  // Date header background
  parts.push(
    `<rect x="0" y="0" width="${totalWidth}" height="${geom.dateHeaderHeight}" fill="${tokens.headerBg}" opacity="0.93" />`,
  );

  // Dedicated Today banner lane directly below date header
  if (geom.todayLaneHeight > 0) {
    parts.push(
      `<rect x="0" y="${geom.dateHeaderHeight}" width="${totalWidth}" height="${geom.todayLaneHeight}" fill="${tokens.canvasBg}" />`,
    );
    parts.push(
      `<line x1="0" y1="${geom.headerHeight}" x2="${totalWidth}" y2="${geom.headerHeight}" stroke="${tokens.gridline}" stroke-width="1" />`,
    );
  }

  // Left table column headers
  const colTaskX = 12;
  const colStartX = GANTT_METRICS.colTaskWidth + 8;
  const colEndX = GANTT_METRICS.colTaskWidth + GANTT_METRICS.colStartWidth + 8;
  const colPctX =
    GANTT_METRICS.colTaskWidth +
    GANTT_METRICS.colStartWidth +
    GANTT_METRICS.colEndWidth +
    GANTT_METRICS.colPctWidth -
    10;

  parts.push(
    `<text x="${colTaskX}" y="33" fill="${tokens.headerText}" font-family='${SANS_FONT}' font-size="11.5" font-weight="600">${escapeXml(t(locale, 'ganttColTask'))}</text>`,
  );
  parts.push(
    `<text x="${colStartX}" y="33" fill="${tokens.headerText}" font-family='${SANS_FONT}' font-size="11" font-weight="600">${escapeXml(t(locale, 'ganttColStart'))}</text>`,
  );
  parts.push(
    `<text x="${colEndX}" y="33" fill="${tokens.headerText}" font-family='${SANS_FONT}' font-size="11" font-weight="600">${escapeXml(t(locale, 'ganttColEnd'))}</text>`,
  );
  parts.push(
    `<text x="${colPctX}" y="33" text-anchor="end" fill="${tokens.headerText}" font-family='${SANS_FONT}' font-size="11" font-weight="600">${escapeXml(t(locale, 'ganttColProgress'))}</text>`,
  );

  // Timeline top ticks (Tier 1)
  for (const tick of geom.topTicks) {
    const tx = geom.leftTableWidth + tick.x;
    parts.push(
      `<line x1="${tx}" y1="0" x2="${tx}" y2="${geom.dateHeaderHeight / 2}" stroke="${tokens.headerText}" stroke-opacity="0.25" stroke-width="1" />`,
    );
    if (tick.width >= 32) {
      parts.push(
        `<text x="${tx + 6}" y="18" fill="${tokens.headerText}" font-family='${MONO_FONT}' font-size="10.5" font-weight="600">${escapeXml(tick.label)}</text>`,
      );
    }
  }

  // Horizontal separator inside header
  parts.push(
    `<line x1="${geom.leftTableWidth}" y1="${geom.dateHeaderHeight / 2}" x2="${totalWidth}" y2="${geom.dateHeaderHeight / 2}" stroke="${tokens.headerText}" stroke-opacity="0.25" stroke-width="1" />`,
  );

  // Timeline sub ticks (Tier 2) + vertical gridlines
  for (const tick of geom.subTicks) {
    const tx = geom.leftTableWidth + tick.x;
    parts.push(
      `<line x1="${tx}" y1="${geom.dateHeaderHeight / 2}" x2="${tx}" y2="${geom.dateHeaderHeight}" stroke="${tokens.headerText}" stroke-opacity="0.22" stroke-width="1" />`,
    );
    if (tick.width >= 18) {
      parts.push(
        `<text x="${tx + tick.width / 2}" y="${geom.dateHeaderHeight - 9}" text-anchor="middle" fill="${tokens.headerText}" opacity="0.9" font-family='${MONO_FONT}' font-size="9.5">${escapeXml(tick.label)}</text>`,
      );
    }
    // Body vertical gridline
    parts.push(
      `<line x1="${tx}" y1="${geom.headerHeight}" x2="${tx}" y2="${geom.totalHeight}" stroke="${tokens.gridline}" stroke-width="1" />`,
    );
  }

  // Weekend shading bands in body
  for (const band of geom.weekendRanges) {
    parts.push(
      `<rect x="${geom.leftTableWidth + band.x}" y="${geom.headerHeight}" width="${band.width}" height="${geom.bodyHeight}" fill="${tokens.weekendBg}" />`,
    );
  }

  // Row backgrounds & horizontal gridlines & left table cells
  for (const bar of geom.bars) {
    const rowY = bar.y;
    const rowH = bar.rowHeight;
    const midY = rowY + rowH / 2;
    const firstLineY =
      midY - ((bar.labelLines.length - 1) * bar.labelLineHeight) / 2 + 4;
    const singleLineCenterY = midY + 4;

    if (bar.task.isParent) {
      parts.push(
        `<rect x="0" y="${rowY}" width="${totalWidth}" height="${rowH}" fill="${tokens.weekendBg}" opacity="0.7" />`,
      );
    } else if (bar.rowIndex % 2 === 1) {
      parts.push(
        `<rect x="0" y="${rowY}" width="${totalWidth}" height="${rowH}" fill="${tokens.weekendBg}" opacity="0.32" />`,
      );
    }

    parts.push(
      `<line x1="0" y1="${rowY + rowH}" x2="${totalWidth}" y2="${rowY + rowH}" stroke="${tokens.gridline}" stroke-width="1" />`,
    );

    const indent = 12 + bar.task.depth * 14;
    const weight = bar.task.isParent || bar.task.isMilestone ? '600' : '400';

    if (bar.task.isMilestone) {
      const mx = indent + 4;
      parts.push(
        `<polygon points="${mx},${midY - 4} ${mx + 4},${midY} ${mx},${midY + 4} ${mx - 4},${midY}" fill="${bar.baseColor}" />`,
      );
    }

    const tspans = bar.labelLines
      .map(
        (line, lineIdx) =>
          `<tspan x="${bar.labelX}" dy="${lineIdx === 0 ? 0 : bar.labelLineHeight}">${escapeXml(line)}</tspan>`,
      )
      .join('');
    parts.push(
      `<text x="${bar.labelX}" y="${firstLineY}" fill="${tokens.rowText}" font-family='${SANS_FONT}' font-size="11.5" font-weight="${weight}">${tspans}</text>`,
    );

    if (bar.hiddenChildrenCount > 0) {
      const badgeText = `+${bar.hiddenChildrenCount}`;
      parts.push(
        `<text x="${geom.colTaskWidth - 8}" y="${singleLineCenterY}" text-anchor="end" fill="${tokens.progressFill}" font-family='${MONO_FONT}' font-size="9.5" font-weight="600">${escapeXml(badgeText)}</text>`,
      );
    }

    parts.push(
      `<text x="${colStartX}" y="${singleLineCenterY}" fill="${tokens.rowText}" opacity="0.82" font-family='${MONO_FONT}' font-size="10">${escapeXml(bar.task.startDate)}</text>`,
    );
    parts.push(
      `<text x="${colEndX}" y="${singleLineCenterY}" fill="${tokens.rowText}" opacity="0.82" font-family='${MONO_FONT}' font-size="10">${escapeXml(bar.task.endDate)}</text>`,
    );
    parts.push(
      `<text x="${colPctX}" y="${singleLineCenterY}" text-anchor="end" fill="${tokens.rowText}" font-family='${MONO_FONT}' font-size="10" font-weight="600">${bar.task.progressPct}%</text>`,
    );
  }

  // Vertical column dividers in left table
  const dividerXs = [
    GANTT_METRICS.colTaskWidth,
    GANTT_METRICS.colTaskWidth + GANTT_METRICS.colStartWidth,
    GANTT_METRICS.colTaskWidth + GANTT_METRICS.colStartWidth + GANTT_METRICS.colEndWidth,
    geom.leftTableWidth,
  ];
  for (const dx of dividerXs) {
    parts.push(
      `<line x1="${dx}" y1="0" x2="${dx}" y2="${geom.totalHeight}" stroke="${tokens.gridline}" stroke-width="${dx === geom.leftTableWidth ? 1.5 : 1}" />`,
    );
  }

  // Clipped timeline content (dependencies, bars, Today line)
  parts.push(`<g clip-path="url(#timeline-clip)">`);

  // Dependencies
  for (const dep of geom.dependencies) {
    parts.push(
      `<g transform="translate(${geom.leftTableWidth}, 0)"><path d="${dep.d}" fill="none" stroke="${tokens.dependencyLine}" stroke-width="1.25" marker-end="url(#gantt-arrow)" /></g>`,
    );
  }

  // Task bars & milestones
  for (const bar of geom.bars) {
    const absX = geom.leftTableWidth + bar.barX;
    const showCriticalOutline = layout.showCriticalPath && bar.isCritical;
    if (bar.task.isMilestone) {
      const cx = geom.leftTableWidth + bar.barX + geom.dayWidth / 2;
      const cy = bar.y + bar.rowHeight / 2;
      const r = 8;
      const innerR = 3.2;
      const strokeColor = showCriticalOutline ? CRITICAL_PATH_COLOR : tokens.canvasBg;
      const strokeW = showCriticalOutline ? 2.4 : 1.5;
      parts.push(
        `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="${bar.baseColor}" stroke="${strokeColor}" stroke-width="${strokeW}" />`,
      );
      parts.push(
        `<polygon points="${cx},${cy - innerR} ${cx + innerR},${cy} ${cx},${cy + innerR} ${cx - innerR},${cy}" fill="${tokens.canvasBg}" opacity="0.35" />`,
      );
      if (layout.showProgressLabels) {
        parts.push(
          `<text x="${cx + 13}" y="${cy + 3.5}" fill="${tokens.rowText}" font-family='${MONO_FONT}' font-size="9.5" font-weight="600">${escapeXml(bar.task.startDate)}</text>`,
        );
      }
    } else if (bar.task.isParent) {
      // Crisp executive parent summary bracket bar
      const topY = bar.y + (bar.rowHeight - 14) / 2;
      const h = 8;
      const tip = 6;
      const rightX = absX + bar.barWidth;
      const pathD = `M ${absX} ${topY} H ${rightX} V ${topY + h + tip} L ${rightX - tip} ${topY + h} H ${absX + tip} L ${absX} ${topY + h + tip} Z`;
      const strokeAttr = showCriticalOutline
        ? ` stroke="${CRITICAL_PATH_COLOR}" stroke-width="2" stroke-linejoin="round"`
        : '';
      parts.push(`<path d="${pathD}" fill="${bar.baseColor}"${strokeAttr} />`);
      if (bar.task.progressPct > 0 && bar.task.progressPct < 100) {
        const pw = Math.max(4, (bar.barWidth * bar.task.progressPct) / 100);
        parts.push(
          `<rect x="${absX}" y="${topY}" width="${pw}" height="${h - 2}" fill="${tokens.progressFill}" opacity="0.55" />`,
        );
      }
      if (layout.showProgressLabels) {
        parts.push(
          `<text x="${rightX + 6}" y="${topY + 9}" fill="${tokens.rowText}" font-family='${MONO_FONT}' font-size="9.5" font-weight="600">${bar.task.progressPct}%</text>`,
        );
      }
    } else {
      // Standard task bar with remaining + progress fill
      const radius = 4;
      parts.push(
        `<rect x="${absX}" y="${bar.barY}" width="${bar.barWidth}" height="${bar.barHeight}" rx="${radius}" fill="${bar.baseColor}" />`,
      );
      if (bar.progressWidth > 0 && bar.status !== 'completed' && bar.status !== 'delayed') {
        parts.push(
          `<rect x="${absX}" y="${bar.barY}" width="${bar.progressWidth}" height="${bar.barHeight}" rx="${radius}" fill="${bar.fillColor}" />`,
        );
      }
      if (showCriticalOutline) {
        parts.push(
          `<rect x="${absX}" y="${bar.barY}" width="${bar.barWidth}" height="${bar.barHeight}" rx="${radius}" fill="none" stroke="${CRITICAL_PATH_COLOR}" stroke-width="2.2" />`,
        );
      }
      if (layout.showProgressLabels) {
        const label = `${bar.task.progressPct}%`;
        const insideBarTextColor =
          layout.paintCompletedGreen && bar.task.progressPct >= 100
            ? '#FFFFFF'
            : tokens.barText;
        if (bar.barWidth >= 38) {
          parts.push(
            `<text x="${absX + bar.barWidth / 2}" y="${bar.barY + 13.5}" text-anchor="middle" fill="${insideBarTextColor}" font-family='${MONO_FONT}' font-size="9.5" font-weight="600">${label}</text>`,
          );
        } else {
          parts.push(
            `<text x="${absX + bar.barWidth + 6}" y="${bar.barY + 13.5}" fill="${tokens.rowText}" font-family='${MONO_FONT}' font-size="9.5" font-weight="600">${label}</text>`,
          );
        }
      }
    }
  }

  // Continuous Black (#000000) Critical Path Connectors
  if (layout.showCriticalPath) {
    for (const cp of geom.criticalPaths) {
      parts.push(
        `<g transform="translate(${geom.leftTableWidth}, 0)"><path d="${cp.d}" fill="none" stroke="${CRITICAL_PATH_COLOR}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#gantt-arrow-critical)" /></g>`,
      );
    }
  }

  parts.push(`</g>`); // end timeline clip

  // Fixed #540012 Dashed "Today" / "Hoje" Reference Line & Dedicated Top Banner
  if (geom.todayX !== null) {
    const tx = geom.leftTableWidth + geom.todayX;
    const bannerLabel = `${t(locale, 'ganttTodayLabel').toUpperCase()} (${todayIso})`;
    const bannerW = Math.max(122, Math.ceil(bannerLabel.length * 6.3 + 18));
    const bannerH = 20;
    const bannerX = Math.max(
      geom.leftTableWidth + 4,
      Math.min(totalWidth - bannerW - 4, tx - bannerW / 2),
    );
    const bannerY = geom.dateHeaderHeight + 3;

    parts.push(
      `<line x1="${tx}" y1="${bannerY + bannerH + 4}" x2="${tx}" y2="${geom.totalHeight}" stroke="${TODAY_LINE_COLOR}" stroke-width="2" stroke-dasharray="6 4" />`,
    );
    parts.push(
      `<rect x="${bannerX}" y="${bannerY}" width="${bannerW}" height="${bannerH}" rx="3.5" fill="${TODAY_LINE_COLOR}" />`,
    );
    parts.push(
      `<polygon points="${tx - 4.5},${bannerY + bannerH} ${tx + 4.5},${bannerY + bannerH} ${tx},${bannerY + bannerH + 4.5}" fill="${TODAY_LINE_COLOR}" />`,
    );
    parts.push(
      `<text x="${bannerX + bannerW / 2}" y="${bannerY + 13}" text-anchor="middle" fill="#FFFFFF" font-family='${MONO_FONT}' font-size="9.5" font-weight="700" letter-spacing="0.3">${escapeXml(bannerLabel)}</text>`,
    );
  }

  parts.push(`</g>`); // end main chart group

  // Footer legend strip
  const footerY = bannerHeight + geom.totalHeight;
  parts.push(
    `<rect x="0" y="${footerY}" width="${totalWidth}" height="${footerHeight}" fill="${tokens.weekendBg}" />`,
  );
  parts.push(
    `<line x1="0" y1="${footerY}" x2="${totalWidth}" y2="${footerY}" stroke="${tokens.gridline}" stroke-width="1" />`,
  );

  const legendItems: Array<{
    color: string;
    label: string;
    shape?: 'diamond' | 'line' | 'solid-line';
  }> = [
    {color: tokens.parentBar, label: t(locale, 'ganttLegendParent')},
    {color: tokens.primaryBar, label: t(locale, 'ganttLegendTask')},
    {
      color: layout.paintCompletedGreen ? COMPLETED_GREEN_COLOR : tokens.completedBar,
      label: t(locale, 'ganttLegendCompleted'),
    },
    {color: tokens.delayedBar, label: t(locale, 'ganttLegendDelayed')},
    {color: tokens.milestone, label: t(locale, 'ganttLegendMilestone'), shape: 'diamond'},
    {color: TODAY_LINE_COLOR, label: `${t(locale, 'ganttLegendToday')} (${todayIso})`, shape: 'line'},
  ];

  if (layout.showCriticalPath) {
    legendItems.push({
      color: CRITICAL_PATH_COLOR,
      label: t(locale, 'ganttLegendCriticalPath'),
      shape: 'solid-line',
    });
  }

  let lx = 16;
  const ly = footerY + 18;
  for (const item of legendItems) {
    if (item.shape === 'diamond') {
      parts.push(
        `<polygon points="${lx + 5},${ly - 5} ${lx + 10},${ly} ${lx + 5},${ly + 5} ${lx},${ly}" fill="${item.color}" />`,
      );
    } else if (item.shape === 'line') {
      parts.push(
        `<line x1="${lx}" y1="${ly}" x2="${lx + 12}" y2="${ly}" stroke="${item.color}" stroke-width="2" stroke-dasharray="3 2" />`,
      );
    } else if (item.shape === 'solid-line') {
      parts.push(
        `<line x1="${lx}" y1="${ly}" x2="${lx + 14}" y2="${ly}" stroke="${item.color}" stroke-width="2.5" stroke-linecap="round" />`,
      );
    } else {
      parts.push(
        `<rect x="${lx}" y="${ly - 5}" width="11" height="10" rx="2" fill="${item.color}" />`,
      );
    }
    const textFill = item.shape === 'solid-line' ? CRITICAL_PATH_COLOR : tokens.rowText;
    const textWeight = item.shape === 'solid-line' ? ' font-weight="600"' : '';
    parts.push(
      `<text x="${lx + 18}" y="${ly + 3.5}" fill="${textFill}" font-family='${SANS_FONT}' font-size="10.5"${textWeight}>${escapeXml(item.label)}</text>`,
    );
    lx += 26 + item.label.length * 6.4 + 14;
  }

  parts.push(`</svg>`);

  return {
    svgString: parts.join(''),
    width: totalWidth,
    height: totalHeight,
  };
}
