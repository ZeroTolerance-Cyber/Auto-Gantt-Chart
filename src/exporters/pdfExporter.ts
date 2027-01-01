import {jsPDF} from 'jspdf';
import type {PaginationPlan} from '../gantt/pagination';
import {buildStandaloneGanttSvg, type ExportSvgOptions} from '../gantt/svgBuilder';
import {buildExportFilename, svgToPngDataUrl} from './rasterizer';

export interface PdfExportOptions extends ExportSvgOptions {
  pagination: PaginationPlan;
}

/**
 * Multi-page offline PDF exporter honoring exact page size, orientation, and fit-to-page tiles.
 */
export async function exportGanttPdf(options: PdfExportOptions): Promise<void> {
  const {pagination, layout, palette} = options;
  const {pageWidthMm, pageHeightMm, tiles} = pagination;

  const doc = new jsPDF({
    orientation: layout.orientation,
    unit: 'mm',
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });

  const marginMm = 7;
  const availW = Math.max(20, pageWidthMm - marginMm * 2);
  const availH = Math.max(20, pageHeightMm - marginMm * 2);

  for (let i = 0; i < tiles.length; i += 1) {
    const tile = tiles[i];
    if (i > 0) {
      doc.addPage([pageWidthMm, pageHeightMm], layout.orientation);
    }

    const built = buildStandaloneGanttSvg({
      ...options,
      tile,
      totalPages: tiles.length,
    });

    const raster = await svgToPngDataUrl(
      built.svgString,
      built.width,
      built.height,
      2,
      palette.tokens.canvasBg,
    );

    const imgAspect = built.width / built.height;
    const boxAspect = availW / availH;

    let renderW = availW;
    let renderH = availH;
    if (imgAspect > boxAspect) {
      renderW = availW;
      renderH = availW / imgAspect;
    } else {
      renderH = availH;
      renderW = availH * imgAspect;
    }

    const offsetX = marginMm + (availW - renderW) / 2;
    const offsetY = marginMm;

    doc.addImage(raster.dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
  }

  const filename = buildExportFilename(options.chartTitle, 'pdf');
  doc.save(filename);
}
