import PptxGenJS from 'pptxgenjs';
import type {PaginationPlan, PaginationTile} from '../gantt/pagination';
import {buildStandaloneGanttSvg, type ExportSvgOptions} from '../gantt/svgBuilder';
import {t} from '../i18n/dictionaries';
import {dayIndexToIso, getSystemTodayIso} from '../parsers/dateUtils';
import {buildExportFilename, svgToPngDataUrl} from './rasterizer';

export type PptxSlideRenderMode = 'high_dpi_capture';

export interface PptxExportOptions extends ExportSvgOptions {
  pagination: PaginationPlan;
  mode?: PptxSlideRenderMode;
}

interface SlideGeometryInches {
  widthIn: number;
  heightIn: number;
  layoutName: string;
}

function resolveSlideGeometry(options: PptxExportOptions): SlideGeometryInches {
  const {pageSize} = options.layout;
  if (pageSize === '16:9') {
    return {widthIn: 13.333, heightIn: 7.5, layoutName: 'LAYOUT_WIDE'};
  }
  if (pageSize === '4:3') {
    return {widthIn: 10, heightIn: 7.5, layoutName: 'LAYOUT_4x3'};
  }
  const widthIn = Math.max(6, Math.round((options.pagination.pageWidthMm / 25.4) * 100) / 100);
  const heightIn = Math.max(4.5, Math.round((options.pagination.pageHeightMm / 25.4) * 100) / 100);
  return {widthIn, heightIn, layoutName: 'CUSTOM_GANTT_SLIDE'};
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, '').toUpperCase();
}

/**
 * Modular slide layer renderer so future native editable summary tables or vector shapes
 * can be added alongside high-DPI Gantt captures without refactoring the UI layer.
 */
async function renderGanttSlideLayer(
  slide: PptxGenJS.Slide,
  tile: PaginationTile,
  totalSlides: number,
  slideGeom: SlideGeometryInches,
  options: PptxExportOptions,
): Promise<void> {
  const {palette, locale, chartTitle, todayIso} = options;
  const headerBg = stripHash(palette.tokens.headerBg);
  const headerText = stripHash(palette.tokens.headerText);
  const rowText = stripHash(palette.tokens.rowText);
  const title = chartTitle.trim() || t(locale, 'appTitle');
  const period = `${dayIndexToIso(tile.startDayIndex)} — ${dayIndexToIso(tile.endDayIndex)}`;
  const generated = getSystemTodayIso();

  // Top slide header strip
  const headerH = 0.62;
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: slideGeom.widthIn,
    h: headerH,
    fill: {color: headerBg},
    line: {color: headerBg},
  });

  slide.addText(title, {
    x: 0.35,
    y: 0.08,
    w: slideGeom.widthIn - 2.4,
    h: 0.28,
    fontFace: 'Segoe UI',
    fontSize: 14,
    bold: true,
    color: headerText,
    margin: 0,
  });

  slide.addText(`${period}  ·  ${t(locale, 'ganttReferenceDate')}: ${todayIso}`, {
    x: 0.35,
    y: 0.35,
    w: slideGeom.widthIn - 2.4,
    h: 0.2,
    fontFace: 'Consolas',
    fontSize: 9,
    color: headerText,
    margin: 0,
  });

  slide.addText(
    t(locale, 'ganttPageLabel', {page: tile.pageNumber, total: totalSlides}),
    {
      x: slideGeom.widthIn - 2.0,
      y: 0.18,
      w: 1.65,
      h: 0.25,
      align: 'right',
      fontFace: 'Consolas',
      fontSize: 9.5,
      bold: true,
      color: headerText,
      margin: 0,
    },
  );

  // High-DPI rasterized Gantt capture for this paginated tile
  const built = buildStandaloneGanttSvg({
    ...options,
    tile,
    totalPages: totalSlides,
  });

  const raster = await svgToPngDataUrl(
    built.svgString,
    built.width,
    built.height,
    2,
    palette.tokens.canvasBg,
  );

  const marginX = 0.3;
  const topY = headerH + 0.16;
  const footerH = 0.3;
  const maxW = slideGeom.widthIn - marginX * 2;
  const maxH = slideGeom.heightIn - topY - footerH - 0.12;

  const imgAspect = built.width / built.height;
  const boxAspect = maxW / maxH;
  let drawW = maxW;
  let drawH = maxH;
  if (imgAspect > boxAspect) {
    drawW = maxW;
    drawH = maxW / imgAspect;
  } else {
    drawH = maxH;
    drawW = maxH * imgAspect;
  }

  const drawX = marginX + (maxW - drawW) / 2;
  const drawY = topY + (maxH - drawH) / 2;

  slide.addImage({
    data: raster.dataUrl,
    x: drawX,
    y: drawY,
    w: drawW,
    h: drawH,
  });

  // Subtle slide footer
  slide.addText(
    `${t(locale, 'appTitle')}  ·  ${t(locale, 'ganttGeneratedAt')}: ${generated}`,
    {
      x: 0.35,
      y: slideGeom.heightIn - 0.28,
      w: slideGeom.widthIn - 0.7,
      h: 0.2,
      fontFace: 'Consolas',
      fontSize: 8,
      color: rowText,
      transparency: 35,
      margin: 0,
    },
  );
}

/**
 * Generates an offline PowerPoint (.pptx) presentation honoring 16:9, 4:3, or custom slide dimensions.
 */
export async function exportGanttPptx(options: PptxExportOptions): Promise<void> {
  const pptx = new PptxGenJS();
  const slideGeom = resolveSlideGeometry(options);

  if (slideGeom.layoutName === 'CUSTOM_GANTT_SLIDE') {
    pptx.defineLayout({
      name: slideGeom.layoutName,
      width: slideGeom.widthIn,
      height: slideGeom.heightIn,
    });
  }
  pptx.layout = slideGeom.layoutName;
  pptx.title = options.chartTitle.trim() || t(options.locale, 'appTitle');
  pptx.author = 'GanttStudio Local';

  const tiles = options.pagination.tiles;
  for (const tile of tiles) {
    const slide = pptx.addSlide();
    slide.background = {color: stripHash(options.palette.tokens.canvasBg)};
    await renderGanttSlideLayer(slide, tile, tiles.length, slideGeom, options);
  }

  const filename = buildExportFilename(options.chartTitle, 'pptx');
  await pptx.writeFile({fileName: filename});
}
