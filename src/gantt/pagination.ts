import type {LayoutConfig, PageSizePreset} from '../state/storage';

export interface PageDimensionsMm {
  widthMm: number;
  heightMm: number;
}

export interface PaginationTile {
  pageNumber: number;
  colIndex: number;
  rowIndex: number;
  startRowIdx: number; // inclusive task row index
  endRowIdx: number; // exclusive task row index
  startDayIndex: number; // inclusive timeline day index
  endDayIndex: number; // inclusive timeline day index
}

export interface PaginationPlan {
  pageWidthMm: number;
  pageHeightMm: number;
  cols: number;
  rows: number;
  totalPages: number;
  tiles: PaginationTile[];
  verticalBreakDays: number[]; // dayIndex where a new horizontal page starts
  horizontalBreakRows: number[]; // rowIndex where a new vertical page starts
}

const BASE_SIZES_MM: Record<Exclude<PageSizePreset, 'custom'>, PageDimensionsMm> = {
  A4: {widthMm: 210, heightMm: 297},
  A3: {widthMm: 297, heightMm: 420},
  Letter: {widthMm: 215.9, heightMm: 279.4},
  '16:9': {widthMm: 338.67, heightMm: 190.5}, // standard 13.333 x 7.5 in widescreen slide
  '4:3': {widthMm: 254, heightMm: 190.5}, // standard 10 x 7.5 in classic slide
};

export function getPageDimensionsMm(layout: LayoutConfig): PageDimensionsMm {
  if (layout.pageSize === 'custom') {
    const w = Math.max(80, Math.min(2000, layout.customWidthMm || 297));
    const h = Math.max(80, Math.min(2000, layout.customHeightMm || 210));
    if (layout.orientation === 'landscape') {
      return {widthMm: Math.max(w, h), heightMm: Math.min(w, h)};
    }
    return {widthMm: Math.min(w, h), heightMm: Math.max(w, h)};
  }

  const base = BASE_SIZES_MM[layout.pageSize];
  const longSide = Math.max(base.widthMm, base.heightMm);
  const shortSide = Math.min(base.widthMm, base.heightMm);

  return layout.orientation === 'landscape'
    ? {widthMm: longSide, heightMm: shortSide}
    : {widthMm: shortSide, heightMm: longSide};
}

export interface PaginationInput {
  rowCount: number;
  rowHeights?: number[];
  timelineStartDay: number;
  timelineEndDay: number;
  leftTableWidth: number;
  dayWidth: number;
  rowHeight: number;
  headerHeight: number;
  chromeHeight: number; // title + footer height in export
}

export function computePaginationPlan(
  input: PaginationInput,
  layout: LayoutConfig,
): PaginationPlan {
  const {widthMm, heightMm} = getPageDimensionsMm(layout);
  const totalDays = Math.max(1, input.timelineEndDay - input.timelineStartDay + 1);
  const totalRows = Math.max(1, input.rowCount);
  const getRowH = (idx: number) => input.rowHeights?.[idx] ?? input.rowHeight;

  const colRanges: Array<{startDay: number; endDay: number}> = [];
  const rowRanges: Array<{startRow: number; endRow: number}> = [];

  if (layout.fitMode === 'fit_1') {
    colRanges.push({startDay: input.timelineStartDay, endDay: input.timelineEndDay});
    rowRanges.push({startRow: 0, endRow: totalRows});
  } else if (layout.fitMode === 'fit_2_h') {
    if (totalDays <= 2) {
      colRanges.push({startDay: input.timelineStartDay, endDay: input.timelineEndDay});
    } else {
      const midDay = input.timelineStartDay + Math.floor(totalDays / 2);
      colRanges.push({startDay: input.timelineStartDay, endDay: midDay - 1});
      colRanges.push({startDay: midDay, endDay: input.timelineEndDay});
    }
    rowRanges.push({startRow: 0, endRow: totalRows});
  } else if (layout.fitMode === 'fit_2_v') {
    colRanges.push({startDay: input.timelineStartDay, endDay: input.timelineEndDay});
    if (totalRows <= 1) {
      rowRanges.push({startRow: 0, endRow: totalRows});
    } else {
      let totalBodyH = 0;
      for (let r = 0; r < totalRows; r += 1) totalBodyH += getRowH(r);
      const halfH = totalBodyH / 2;
      let acc = 0;
      let midRow = Math.ceil(totalRows / 2);
      for (let r = 0; r < totalRows - 1; r += 1) {
        acc += getRowH(r);
        if (acc >= halfH) {
          midRow = r + 1;
          break;
        }
      }
      rowRanges.push({startRow: 0, endRow: midRow});
      rowRanges.push({startRow: midRow, endRow: totalRows});
    }
  } else {
    // auto_tile: map readable print density (~3.9 px/mm) into whole rows & whole days
    const pxPerMm = 3.9;
    const marginMm = 16;
    const printableW = Math.max(480, (widthMm - marginMm) * pxPerMm);
    const printableH = Math.max(360, (heightMm - marginMm) * pxPerMm);

    const availableTimelineW = Math.max(240, printableW - input.leftTableWidth);
    const daysPerPage = Math.max(7, Math.floor(availableTimelineW / input.dayWidth));

    const availableRowsH = Math.max(
      input.rowHeight * 4,
      printableH - input.headerHeight - input.chromeHeight,
    );

    for (let d = input.timelineStartDay; d <= input.timelineEndDay; d += daysPerPage) {
      colRanges.push({
        startDay: d,
        endDay: Math.min(input.timelineEndDay, d + daysPerPage - 1),
      });
    }

    let r = 0;
    while (r < totalRows) {
      const startRow = r;
      let accH = 0;
      while (r < totalRows) {
        const nextH = getRowH(r);
        if (r > startRow && accH + nextH > availableRowsH) {
          break;
        }
        accH += nextH;
        r += 1;
      }
      rowRanges.push({startRow, endRow: r});
    }
  }

  const tiles: PaginationTile[] = [];
  let pageNumber = 1;
  for (let rIdx = 0; rIdx < rowRanges.length; rIdx += 1) {
    for (let cIdx = 0; cIdx < colRanges.length; cIdx += 1) {
      tiles.push({
        pageNumber,
        colIndex: cIdx,
        rowIndex: rIdx,
        startRowIdx: rowRanges[rIdx].startRow,
        endRowIdx: rowRanges[rIdx].endRow,
        startDayIndex: colRanges[cIdx].startDay,
        endDayIndex: colRanges[cIdx].endDay,
      });
      pageNumber += 1;
    }
  }

  const verticalBreakDays = colRanges.slice(1).map((c) => c.startDay);
  const horizontalBreakRows = rowRanges.slice(1).map((r) => r.startRow);

  return {
    pageWidthMm: Math.round(widthMm * 10) / 10,
    pageHeightMm: Math.round(heightMm * 10) / 10,
    cols: colRanges.length,
    rows: rowRanges.length,
    totalPages: tiles.length,
    tiles,
    verticalBreakDays,
    horizontalBreakRows,
  };
}
