import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import type {GanttLayoutGeometry, RenderedBar} from '../gantt/layoutEngine';
import {
  COMPLETED_GREEN_COLOR,
  CRITICAL_PATH_COLOR,
  GANTT_METRICS,
  TODAY_LINE_COLOR,
} from '../gantt/layoutEngine';
import type {PaginationPlan} from '../gantt/pagination';
import {t} from '../i18n/dictionaries';
import type {Locale} from '../i18n/types';
import type {ScheduleStatus} from '../parsers/types';
import type {ColorPalette} from '../state/palettes';
import type {LayoutConfig} from '../state/storage';

interface GanttCanvasProps {
  locale: Locale;
  geometry: GanttLayoutGeometry;
  pagination: PaginationPlan;
  palette: ColorPalette;
  layout: LayoutConfig;
  todayIso: string;
  selectedTaskId: string | null;
  onSelectTask: (taskId: string | null) => void;
}

function StatusLabel({status, locale}: {status: ScheduleStatus; locale: Locale}) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{t(locale, 'statusCompleted')}</span>
      </span>
    );
  }
  if (status === 'delayed') {
    return (
      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
        <AlertCircle className="w-3.5 h-3.5" />
        <span>{t(locale, 'statusDelayed')}</span>
      </span>
    );
  }
  if (status === 'at_risk') {
    return (
      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
        <AlertTriangle className="w-3.5 h-3.5" />
        <span>{t(locale, 'statusAtRisk')}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
      <Clock className="w-3.5 h-3.5" />
      <span>{t(locale, 'statusOnTrack')}</span>
    </span>
  );
}

export function GanttCanvas({
  locale,
  geometry,
  pagination,
  palette,
  layout,
  todayIso,
  selectedTaskId,
  onSelectTask,
}: GanttCanvasProps) {
  const tokens = palette.tokens;
  const inspectedBar: RenderedBar | null =
    geometry.bars.find((b) => b.task.id === selectedTaskId) ?? null;

  const colStartX = GANTT_METRICS.colTaskWidth + 8;
  const colEndX = GANTT_METRICS.colTaskWidth + GANTT_METRICS.colStartWidth + 8;
  const colPctX =
    GANTT_METRICS.colTaskWidth +
    GANTT_METRICS.colStartWidth +
    GANTT_METRICS.colEndWidth +
    GANTT_METRICS.colPctWidth -
    10;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-100/70">
      {/* Scrollable Vector SVG Viewport */}
      <div className="flex-1 overflow-auto p-4">
        <div
          className="inline-block min-w-full rounded-lg border border-slate-200 overflow-hidden shadow-xs"
          style={{backgroundColor: tokens.canvasBg}}
        >
          <svg
            width={geometry.totalWidth}
            height={geometry.totalHeight}
            viewBox={`0 0 ${geometry.totalWidth} ${geometry.totalHeight}`}
            className="block select-none"
          >
            <defs>
              <marker
                id="live-gantt-arrow"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill={tokens.dependencyLine} />
              </marker>
              <marker
                id="live-gantt-arrow-critical"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 z" fill={CRITICAL_PATH_COLOR} />
              </marker>
              <clipPath id="live-timeline-clip">
                <rect
                  x={geometry.leftTableWidth}
                  y={geometry.headerHeight}
                  width={geometry.timelineWidth}
                  height={geometry.bodyHeight}
                />
              </clipPath>
            </defs>

            {/* Canvas Background */}
            <rect
              x={0}
              y={0}
              width={geometry.totalWidth}
              height={geometry.totalHeight}
              fill={tokens.canvasBg}
            />

            {/* Date Header Background */}
            <rect
              x={0}
              y={0}
              width={geometry.totalWidth}
              height={geometry.dateHeaderHeight}
              fill={tokens.headerBg}
            />

            {/* Dedicated Today Banner Lane below Date Header */}
            {geometry.todayLaneHeight > 0 && (
              <g>
                <rect
                  x={0}
                  y={geometry.dateHeaderHeight}
                  width={geometry.totalWidth}
                  height={geometry.todayLaneHeight}
                  fill={tokens.canvasBg}
                />
                <line
                  x1={0}
                  y1={geometry.headerHeight}
                  x2={geometry.totalWidth}
                  y2={geometry.headerHeight}
                  stroke={tokens.gridline}
                  strokeWidth={1}
                />
              </g>
            )}

            {/* Left Table Headers */}
            <text
              x={12}
              y={33}
              fill={tokens.headerText}
              fontSize={11.5}
              fontWeight={600}
              className="font-sans"
            >
              {t(locale, 'ganttColTask')}
            </text>
            <text
              x={colStartX}
              y={33}
              fill={tokens.headerText}
              fontSize={11}
              fontWeight={600}
              className="font-sans"
            >
              {t(locale, 'ganttColStart')}
            </text>
            <text
              x={colEndX}
              y={33}
              fill={tokens.headerText}
              fontSize={11}
              fontWeight={600}
              className="font-sans"
            >
              {t(locale, 'ganttColEnd')}
            </text>
            <text
              x={colPctX}
              y={33}
              textAnchor="end"
              fill={tokens.headerText}
              fontSize={11}
              fontWeight={600}
              className="font-sans"
            >
              {t(locale, 'ganttColProgress')}
            </text>

            {/* Timeline Tier 1 Header */}
            {geometry.topTicks.map((tick) => {
              const tx = geometry.leftTableWidth + tick.x;
              return (
                <g key={`top-${tick.startDay}`}>
                  <line
                    x1={tx}
                    y1={0}
                    x2={tx}
                    y2={geometry.dateHeaderHeight / 2}
                    stroke={tokens.headerText}
                    strokeOpacity={0.25}
                    strokeWidth={1}
                  />
                  {tick.width >= 32 && (
                    <text
                      x={tx + 6}
                      y={18}
                      fill={tokens.headerText}
                      fontSize={10.5}
                      fontWeight={600}
                      className="font-mono"
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            <line
              x1={geometry.leftTableWidth}
              y1={geometry.dateHeaderHeight / 2}
              x2={geometry.totalWidth}
              y2={geometry.dateHeaderHeight / 2}
              stroke={tokens.headerText}
              strokeOpacity={0.25}
              strokeWidth={1}
            />

            {/* Timeline Tier 2 Header + Vertical Gridlines */}
            {geometry.subTicks.map((tick) => {
              const tx = geometry.leftTableWidth + tick.x;
              return (
                <g key={`sub-${tick.startDay}`}>
                  <line
                    x1={tx}
                    y1={geometry.dateHeaderHeight / 2}
                    x2={tx}
                    y2={geometry.dateHeaderHeight}
                    stroke={tokens.headerText}
                    strokeOpacity={0.22}
                    strokeWidth={1}
                  />
                  {tick.width >= 18 && (
                    <text
                      x={tx + tick.width / 2}
                      y={geometry.dateHeaderHeight - 9}
                      textAnchor="middle"
                      fill={tokens.headerText}
                      opacity={0.9}
                      fontSize={9.5}
                      className="font-mono"
                    >
                      {tick.label}
                    </text>
                  )}
                  <line
                    x1={tx}
                    y1={geometry.headerHeight}
                    x2={tx}
                    y2={geometry.totalHeight}
                    stroke={tokens.gridline}
                    strokeWidth={1}
                  />
                </g>
              );
            })}

            {/* Weekend Shading Bands */}
            {geometry.weekendRanges.map((band, idx) => (
              <rect
                key={`wknd-${idx}`}
                x={geometry.leftTableWidth + band.x}
                y={geometry.headerHeight}
                width={band.width}
                height={geometry.bodyHeight}
                fill={tokens.weekendBg}
              />
            ))}

            {/* Task Rows (Left Table + Row Gridlines) */}
            {geometry.bars.map((bar) => {
              const isSelected = bar.task.id === selectedTaskId;
              const indent = 12 + bar.task.depth * 14;
              const midY = bar.y + bar.rowHeight / 2;
              const firstLineY =
                midY - ((bar.labelLines.length - 1) * bar.labelLineHeight) / 2 + 4;
              const singleLineCenterY = midY + 4;
              return (
                <g
                  key={`row-${bar.task.id}`}
                  onClick={() => onSelectTask(isSelected ? null : bar.task.id)}
                  className="cursor-pointer"
                >
                  {isSelected ? (
                    <rect
                      x={0}
                      y={bar.y}
                      width={geometry.totalWidth}
                      height={bar.rowHeight}
                      fill="#EFF6FF"
                    />
                  ) : bar.task.isParent ? (
                    <rect
                      x={0}
                      y={bar.y}
                      width={geometry.totalWidth}
                      height={bar.rowHeight}
                      fill={tokens.weekendBg}
                      opacity={0.7}
                    />
                  ) : bar.rowIndex % 2 === 1 ? (
                    <rect
                      x={0}
                      y={bar.y}
                      width={geometry.totalWidth}
                      height={bar.rowHeight}
                      fill={tokens.weekendBg}
                      opacity={0.32}
                    />
                  ) : null}

                  <line
                    x1={0}
                    y1={bar.y + bar.rowHeight}
                    x2={geometry.totalWidth}
                    y2={bar.y + bar.rowHeight}
                    stroke={tokens.gridline}
                    strokeWidth={1}
                  />

                  {bar.task.isMilestone && (
                    <polygon
                      points={`${indent + 4},${midY - 4} ${indent + 8},${midY} ${indent + 4},${midY + 4} ${indent},${midY}`}
                      fill={bar.baseColor}
                    />
                  )}

                  <text
                    x={bar.labelX}
                    y={firstLineY}
                    fill={tokens.rowText}
                    fontSize={11.5}
                    fontWeight={bar.task.isParent || bar.task.isMilestone ? 600 : 400}
                    className="font-sans"
                  >
                    {bar.labelLines.map((line, lineIdx) => (
                      <tspan
                        key={lineIdx}
                        x={bar.labelX}
                        dy={lineIdx === 0 ? 0 : bar.labelLineHeight}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>

                  {bar.hiddenChildrenCount > 0 && (
                    <text
                      x={geometry.colTaskWidth - 8}
                      y={singleLineCenterY}
                      textAnchor="end"
                      fill={tokens.progressFill}
                      fontSize={9.5}
                      fontWeight={600}
                      className="font-mono"
                    >
                      +{bar.hiddenChildrenCount}
                    </text>
                  )}

                  <text
                    x={colStartX}
                    y={singleLineCenterY}
                    fill={tokens.rowText}
                    opacity={0.82}
                    fontSize={10}
                    className="font-mono"
                  >
                    {bar.task.startDate}
                  </text>
                  <text
                    x={colEndX}
                    y={singleLineCenterY}
                    fill={tokens.rowText}
                    opacity={0.82}
                    fontSize={10}
                    className="font-mono"
                  >
                    {bar.task.endDate}
                  </text>
                  <text
                    x={colPctX}
                    y={singleLineCenterY}
                    textAnchor="end"
                    fill={tokens.rowText}
                    fontSize={10}
                    fontWeight={600}
                    className="font-mono"
                  >
                    {bar.task.progressPct}%
                  </text>
                </g>
              );
            })}

            {/* Left Column Vertical Dividers */}
            {[
              GANTT_METRICS.colTaskWidth,
              GANTT_METRICS.colTaskWidth + GANTT_METRICS.colStartWidth,
              GANTT_METRICS.colTaskWidth +
                GANTT_METRICS.colStartWidth +
                GANTT_METRICS.colEndWidth,
              geometry.leftTableWidth,
            ].map((dx) => (
              <line
                key={`div-${dx}`}
                x1={dx}
                y1={0}
                x2={dx}
                y2={geometry.totalHeight}
                stroke={tokens.gridline}
                strokeWidth={dx === geometry.leftTableWidth ? 1.5 : 1}
              />
            ))}

            {/* Clipped Timeline Elements */}
            <g clipPath="url(#live-timeline-clip)">
              {/* Orthogonal Dependencies */}
              {geometry.dependencies.map((dep) => (
                <g key={dep.id} transform={`translate(${geometry.leftTableWidth}, 0)`}>
                  <path
                    d={dep.d}
                    fill="none"
                    stroke={tokens.dependencyLine}
                    strokeWidth={1.25}
                    markerEnd="url(#live-gantt-arrow)"
                  />
                </g>
              ))}

              {/* Task Bars & Milestones */}
              {geometry.bars.map((bar) => {
                const absX = geometry.leftTableWidth + bar.barX;
                const isSelected = bar.task.id === selectedTaskId;
                const showCriticalOutline = layout.showCriticalPath && bar.isCritical;
                return (
                  <g
                    key={`bar-${bar.task.id}`}
                    onClick={() => onSelectTask(isSelected ? null : bar.task.id)}
                    className="cursor-pointer"
                  >
                    {bar.task.isMilestone ? (
                      <>
                        {(() => {
                          const cx =
                            geometry.leftTableWidth + bar.barX + geometry.dayWidth / 2;
                          const cy = bar.y + bar.rowHeight / 2;
                          const r = 8;
                          const innerR = 3.2;
                          return (
                            <>
                              <title>
                                {`${bar.task.name} · ${t(locale, 'ganttMilestone')} · ${bar.task.startDate}`}
                              </title>
                              <polygon
                                points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                                fill={bar.baseColor}
                                stroke={
                                  showCriticalOutline
                                    ? CRITICAL_PATH_COLOR
                                    : isSelected
                                      ? '#1D4ED8'
                                      : tokens.canvasBg
                                }
                                strokeWidth={showCriticalOutline ? 2.4 : isSelected ? 2 : 1.5}
                              />
                              <polygon
                                points={`${cx},${cy - innerR} ${cx + innerR},${cy} ${cx},${cy + innerR} ${cx - innerR},${cy}`}
                                fill={tokens.canvasBg}
                                opacity={0.35}
                                pointerEvents="none"
                              />
                              {layout.showProgressLabels && (
                                <text
                                  x={cx + 13}
                                  y={cy + 3.5}
                                  fill={tokens.rowText}
                                  fontSize={9.5}
                                  fontWeight={600}
                                  className="font-mono"
                                >
                                  {bar.task.startDate}
                                </text>
                              )}
                            </>
                          );
                        })()}
                      </>
                    ) : bar.task.isParent ? (
                      <>
                        {(() => {
                          const topY = bar.y + (bar.rowHeight - 14) / 2;
                          const h = 8;
                          const tip = 6;
                          const rightX = absX + bar.barWidth;
                          const pathD = `M ${absX} ${topY} H ${rightX} V ${topY + h + tip} L ${rightX - tip} ${topY + h} H ${absX + tip} L ${absX} ${topY + h + tip} Z`;
                          return (
                            <>
                              <path
                                d={pathD}
                                fill={bar.baseColor}
                                stroke={showCriticalOutline ? CRITICAL_PATH_COLOR : 'none'}
                                strokeWidth={showCriticalOutline ? 2 : 0}
                                strokeLinejoin="round"
                              />
                              {bar.task.progressPct > 0 && bar.task.progressPct < 100 && (
                                <rect
                                  x={absX}
                                  y={topY}
                                  width={Math.max(4, (bar.barWidth * bar.task.progressPct) / 100)}
                                  height={h - 2}
                                  fill={tokens.progressFill}
                                  opacity={0.55}
                                />
                              )}
                              {layout.showProgressLabels && (
                                <text
                                  x={rightX + 6}
                                  y={topY + 9}
                                  fill={tokens.rowText}
                                  fontSize={9.5}
                                  fontWeight={600}
                                  className="font-mono"
                                >
                                  {bar.task.progressPct}%
                                </text>
                              )}
                            </>
                          );
                        })()}
                      </>
                    ) : (
                      <>
                        <rect
                          x={absX}
                          y={bar.barY}
                          width={bar.barWidth}
                          height={bar.barHeight}
                          rx={4}
                          fill={bar.baseColor}
                          stroke={!showCriticalOutline && isSelected ? '#1D4ED8' : 'none'}
                          strokeWidth={!showCriticalOutline && isSelected ? 1.5 : 0}
                        />
                        {bar.progressWidth > 0 &&
                          bar.status !== 'completed' &&
                          bar.status !== 'delayed' && (
                            <rect
                              x={absX}
                              y={bar.barY}
                              width={bar.progressWidth}
                              height={bar.barHeight}
                              rx={4}
                              fill={bar.fillColor}
                            />
                          )}
                        {showCriticalOutline && (
                          <rect
                            x={absX}
                            y={bar.barY}
                            width={bar.barWidth}
                            height={bar.barHeight}
                            rx={4}
                            fill="none"
                            stroke={CRITICAL_PATH_COLOR}
                            strokeWidth={2.2}
                            pointerEvents="none"
                          />
                        )}
                        {layout.showProgressLabels &&
                          (bar.barWidth >= 38 ? (
                            <text
                              x={absX + bar.barWidth / 2}
                              y={bar.barY + 13.5}
                              textAnchor="middle"
                              fill={
                                layout.paintCompletedGreen && bar.task.progressPct >= 100
                                  ? '#FFFFFF'
                                  : tokens.barText
                              }
                              fontSize={9.5}
                              fontWeight={600}
                              className="font-mono"
                            >
                              {bar.task.progressPct}%
                            </text>
                          ) : (
                            <text
                              x={absX + bar.barWidth + 6}
                              y={bar.barY + 13.5}
                              fill={tokens.rowText}
                              fontSize={9.5}
                              fontWeight={600}
                              className="font-mono"
                            >
                              {bar.task.progressPct}%
                            </text>
                          ))}
                      </>
                    )}
                  </g>
                );
              })}

              {/* Continuous Black (#000000) Critical Path Connectors */}
              {layout.showCriticalPath &&
                geometry.criticalPaths.map((cp) => (
                  <g
                    key={cp.id}
                    transform={`translate(${geometry.leftTableWidth}, 0)`}
                    pointerEvents="none"
                  >
                    <path
                      d={cp.d}
                      fill="none"
                      stroke={CRITICAL_PATH_COLOR}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      markerEnd="url(#live-gantt-arrow-critical)"
                    />
                  </g>
                ))}

            </g>

            {/* Fixed #540012 Dashed "Today" / "Hoje" Reference Line & Dedicated Top Banner */}
            {geometry.todayX !== null && (() => {
              const tx = geometry.leftTableWidth + geometry.todayX;
              const bannerLabel = `${t(locale, 'ganttTodayLabel').toUpperCase()} (${todayIso})`;
              const bannerW = Math.max(122, Math.ceil(bannerLabel.length * 6.3 + 18));
              const bannerH = 20;
              const bannerX = Math.max(
                geometry.leftTableWidth + 4,
                Math.min(geometry.totalWidth - bannerW - 4, tx - bannerW / 2),
              );
              const bannerY = geometry.dateHeaderHeight + 3;
              return (
                <g pointerEvents="none">
                  <line
                    x1={tx}
                    y1={bannerY + bannerH + 4}
                    x2={tx}
                    y2={geometry.totalHeight}
                    stroke={TODAY_LINE_COLOR}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                  <rect
                    x={bannerX}
                    y={bannerY}
                    width={bannerW}
                    height={bannerH}
                    rx={3.5}
                    fill={TODAY_LINE_COLOR}
                  />
                  <polygon
                    points={`${tx - 4.5},${bannerY + bannerH} ${tx + 4.5},${bannerY + bannerH} ${tx},${bannerY + bannerH + 4.5}`}
                    fill={TODAY_LINE_COLOR}
                  />
                  <text
                    x={bannerX + bannerW / 2}
                    y={bannerY + 13}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={9.5}
                    fontWeight={700}
                    letterSpacing={0.3}
                    className="font-mono"
                  >
                    {bannerLabel}
                  </text>
                </g>
              );
            })()}

            {/* Live Dashed Page-Break Overlays */}
            {layout.showPageBreaks && pagination.totalPages > 1 && (
              <g pointerEvents="none">
                {pagination.verticalBreakDays.map((dayIdx) => {
                  const bx =
                    geometry.leftTableWidth +
                    (dayIdx - geometry.timelineStartDay) * geometry.dayWidth;
                  return (
                    <line
                      key={`vbreak-${dayIdx}`}
                      x1={bx}
                      y1={0}
                      x2={bx}
                      y2={geometry.totalHeight}
                      stroke="#2563EB"
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                      opacity={0.75}
                    />
                  );
                })}

                {pagination.horizontalBreakRows.map((rowIdx) => {
                  const by =
                    geometry.bars[rowIdx]?.y ??
                    geometry.headerHeight + rowIdx * geometry.rowHeight;
                  return (
                    <line
                      key={`hbreak-${rowIdx}`}
                      x1={0}
                      y1={by}
                      x2={geometry.totalWidth}
                      y2={by}
                      stroke="#2563EB"
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                      opacity={0.75}
                    />
                  );
                })}

                {/* Page tile labels */}
                {pagination.tiles.map((tile) => {
                  const tx =
                    geometry.leftTableWidth +
                    (tile.startDayIndex - geometry.timelineStartDay) * geometry.dayWidth +
                    6;
                  const ty =
                    (geometry.bars[tile.startRowIdx]?.y ??
                      geometry.headerHeight + tile.startRowIdx * geometry.rowHeight) + 14;
                  return (
                    <g key={`tile-lbl-${tile.pageNumber}`}>
                      <rect
                        x={tx - 2}
                        y={ty - 10}
                        width={26}
                        height={14}
                        rx={2}
                        fill="#1E40AF"
                        opacity={0.85}
                      />
                      <text
                        x={tx + 11}
                        y={ty}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={8.5}
                        fontWeight={600}
                        className="font-mono"
                      >
                        P{tile.pageNumber}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Selected Task Inspector Strip */}
      {inspectedBar && (
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-[11px] text-slate-500">
              {inspectedBar.task.id}
            </span>
            <span className="font-semibold text-slate-900 truncate">
              {inspectedBar.task.name}
            </span>
            {inspectedBar.task.phase && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">{inspectedBar.task.phase}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
            <StatusLabel status={inspectedBar.status} locale={locale} />
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-slate-700">
              {inspectedBar.task.startDate} → {inspectedBar.task.endDate}
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-slate-600">
              {inspectedBar.task.isMilestone
                ? t(locale, 'ganttMilestone')
                : `${inspectedBar.task.durationDays} ${t(locale, 'ganttWorkingDaysShort')}`}
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {inspectedBar.task.progressPct}%
            </span>
            {inspectedBar.isCritical ? (
              <>
                <span className="text-slate-300">·</span>
                <span
                  className="font-semibold"
                  style={{color: CRITICAL_PATH_COLOR}}
                >
                  {t(locale, 'criticalPathBadge')}
                </span>
              </>
            ) : inspectedBar.totalFloatDays !== null ? (
              <>
                <span className="text-slate-300">·</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {t(locale, 'criticalPathFloat', {days: inspectedBar.totalFloatDays})}
                </span>
              </>
            ) : null}
            {inspectedBar.task.dependencies.length > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">
                  {t(locale, 'taskInspectorDependencies')}:{' '}
                  <span className="font-mono text-slate-800">
                    {inspectedBar.task.dependencies.join(', ')}
                  </span>
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => onSelectTask(null)}
              className="p-1 text-slate-400 hover:text-slate-700"
              aria-label="Close inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Clean Palette Legend & Pagination Metadata Strip */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{backgroundColor: tokens.parentBar}}
            />
            {t(locale, 'ganttLegendParent')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{backgroundColor: tokens.primaryBar}}
            />
            {t(locale, 'ganttLegendTask')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{
                backgroundColor: layout.paintCompletedGreen
                  ? COMPLETED_GREEN_COLOR
                  : tokens.completedBar,
              }}
            />
            {t(locale, 'ganttLegendCompleted')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{backgroundColor: tokens.delayedBar}}
            />
            {t(locale, 'ganttLegendDelayed')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 inline-block rotate-45"
              style={{backgroundColor: tokens.milestone}}
            />
            {t(locale, 'ganttLegendMilestone')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3.5 h-0.5 inline-block border-t-2 border-dashed"
              style={{borderColor: TODAY_LINE_COLOR}}
            />
            <span className="font-mono tabular-nums">
              {t(locale, 'ganttLegendToday')}: {todayIso}
            </span>
          </span>
          {layout.showCriticalPath && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-4 h-[2.5px] rounded-full inline-block"
                style={{backgroundColor: CRITICAL_PATH_COLOR}}
              />
              <span className="font-medium" style={{color: CRITICAL_PATH_COLOR}}>
                {t(locale, 'ganttLegendCriticalPath')}
              </span>
            </span>
          )}
        </div>

        <div className="font-mono tabular-nums text-slate-500">
          {t(locale, 'pagesSummary', {
            pages: pagination.totalPages,
            cols: pagination.cols,
            rows: pagination.rows,
            width: pagination.pageWidthMm,
            height: pagination.pageHeightMm,
          })}
        </div>
      </div>
    </div>
  );
}
