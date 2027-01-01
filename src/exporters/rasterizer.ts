import {getSystemTodayIso} from '../parsers/dateUtils';

const MAX_CANVAS_DIM = 8192;

export interface RasterizedImage {
  dataUrl: string;
  pixelWidth: number;
  pixelHeight: number;
  effectiveScale: number;
}

export function sanitizeFilename(raw: string, fallback = 'gantt-schedule'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function buildExportFilename(baseTitle: string, ext: string): string {
  const slug = sanitizeFilename(baseTitle, 'ganttstudio-local');
  const today = getSystemTodayIso();
  return `${slug}_${today}.${ext}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Pure client-side SVG-to-PNG rasterizer using an offscreen HTML5 Canvas.
 * Uses UTF-8 data URI to remain safe from cross-origin canvas tainting in WebView2/Electron.
 */
export function svgToPngDataUrl(
  svgString: string,
  width: number,
  height: number,
  desiredScale: number,
  backgroundColor = '#FFFFFF',
): Promise<RasterizedImage> {
  return new Promise((resolve, reject) => {
    const safeWidth = Math.max(1, Math.ceil(width));
    const safeHeight = Math.max(1, Math.ceil(height));

    const maxAllowedScaleW = MAX_CANVAS_DIM / safeWidth;
    const maxAllowedScaleH = MAX_CANVAS_DIM / safeHeight;
    const effectiveScale = Math.max(
      1,
      Math.min(desiredScale, maxAllowedScaleW, maxAllowedScaleH),
    );

    const pixelWidth = Math.round(safeWidth * effectiveScale);
    const pixelHeight = Math.round(safeHeight * effectiveScale);

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, pixelWidth, pixelHeight);
        ctx.scale(effectiveScale, effectiveScale);
        ctx.drawImage(img, 0, 0, safeWidth, safeHeight);
        const dataUrl = canvas.toDataURL('image/png');
        resolve({
          dataUrl,
          pixelWidth,
          pixelHeight,
          effectiveScale,
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    };

    img.onerror = () => {
      reject(new Error('Failed to decode SVG for PNG rasterization'));
    };

    const encoded = encodeURIComponent(svgString)
      .replace(/%20/g, ' ')
      .replace(/%3D/g, '=')
      .replace(/%3A/g, ':')
      .replace(/%2F/g, '/');
    img.src = `data:image/svg+xml;charset=utf-8,${encoded}`;
  });
}
