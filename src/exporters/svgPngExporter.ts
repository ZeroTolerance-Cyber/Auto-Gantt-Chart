import {buildStandaloneGanttSvg, type ExportSvgOptions} from '../gantt/svgBuilder';
import {
  buildExportFilename,
  svgToPngDataUrl,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from './rasterizer';

export function exportGanttSvg(options: ExportSvgOptions): void {
  const {svgString} = buildStandaloneGanttSvg(options);
  const blob = new Blob([svgString], {type: 'image/svg+xml;charset=utf-8'});
  const filename = buildExportFilename(options.chartTitle, 'svg');
  triggerBlobDownload(blob, filename);
}

export async function exportGanttPng(options: ExportSvgOptions): Promise<void> {
  const {svgString, width, height} = buildStandaloneGanttSvg(options);
  const scale = options.layout.pngScale;
  const raster = await svgToPngDataUrl(
    svgString,
    width,
    height,
    scale,
    options.palette.tokens.canvasBg,
  );
  const filename = buildExportFilename(options.chartTitle, 'png');
  triggerDataUrlDownload(raster.dataUrl, filename);
}
