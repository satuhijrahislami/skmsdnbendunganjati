import * as pdfjsLib from 'pdfjs-dist';
import { MAX_KOP_DATA_LENGTH } from '../types/survey';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ProcessedKopSurat {
  dataUrl: string;
  fileName: string;
  aspectRatio: number;
}

function canvasToBoundedDataUrl(canvas: HTMLCanvasElement, maxLength: number): string {
  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length <= maxLength) {
    return pngUrl;
  }
  let quality = 0.9;
  while (quality >= 0.45) {
    const jpgUrl = canvas.toDataURL('image/jpeg', quality);
    if (jpgUrl.length <= maxLength) {
      return jpgUrl;
    }
    quality -= 0.1;
  }
  // Downscale if still too large
  const scaled = document.createElement('canvas');
  scaled.width = Math.max(200, Math.round(canvas.width * 0.7));
  scaled.height = Math.max(40, Math.round(canvas.height * 0.7));
  const ctx = scaled.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, scaled.width, scaled.height);
    ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
    return scaled.toDataURL('image/jpeg', 0.8);
  }
  return canvas.toDataURL('image/jpeg', 0.6);
}

function trimBottomWhitespace(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return sourceCanvas;
  const { width, height } = sourceCanvas;
  const imgData = ctx.getImageData(0, 0, width, height).data;

  let lastNonWhiteRow = height - 1;
  for (let y = height - 1; y >= 0; y--) {
    let rowHasInk = false;
    for (let x = 0; x < width; x += 2) {
      const idx = (y * width + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const a = imgData[idx + 3];
      if (a > 20 && (r < 245 || g < 245 || b < 245)) {
        rowHasInk = true;
        break;
      }
    }
    if (rowHasInk) {
      lastNonWhiteRow = y;
      break;
    }
  }

  // Only crop if there is significant blank space at bottom (typical A4 PDF kop surat)
  const paddedHeight = Math.min(height, lastNonWhiteRow + 18);
  if (paddedHeight >= height * 0.85 || paddedHeight < 40) {
    return sourceCanvas;
  }

  const cropped = document.createElement('canvas');
  cropped.width = width;
  cropped.height = paddedHeight;
  const croppedCtx = cropped.getContext('2d');
  if (!croppedCtx) return sourceCanvas;
  croppedCtx.fillStyle = '#ffffff';
  croppedCtx.fillRect(0, 0, cropped.width, cropped.height);
  croppedCtx.drawImage(sourceCanvas, 0, 0, width, paddedHeight, 0, 0, width, paddedHeight);
  return cropped;
}

async function processImageFile(file: File): Promise<ProcessedKopSurat> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar kop surat tidak dapat dibaca.'));
      el.src = objectUrl;
    });

    const maxWidth = 1200;
    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvasToBoundedDataUrl(canvas, MAX_KOP_DATA_LENGTH - 5000);
    return {
      dataUrl,
      fileName: file.name.slice(0, 160),
      aspectRatio: Number((targetW / targetH).toFixed(3)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function processPdfFile(file: File): Promise<ProcessedKopSurat> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const page = await pdf.getPage(1);

  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(2.2, 1200 / Math.max(1, baseViewport.width));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;

  const trimmed = trimBottomWhitespace(canvas);
  const dataUrl = canvasToBoundedDataUrl(trimmed, MAX_KOP_DATA_LENGTH - 5000);
  return {
    dataUrl,
    fileName: file.name.slice(0, 160),
    aspectRatio: Number((trimmed.width / trimmed.height).toFixed(3)),
  };
}

export async function processKopSuratFile(file: File): Promise<ProcessedKopSurat> {
  const lower = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
    return processPdfFile(file);
  }

  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|tiff?)$/i.test(lower)
  ) {
    return processImageFile(file);
  }

  // Attempt image load fallback for files with missing MIME type; otherwise show clear guidance
  try {
    return await processImageFile(file);
  } catch {
    throw new Error(
      `Format file "${file.name}" belum dapat dikonversi otomatis di browser. Silakan ekspor/simpan kop surat dalam format PDF, PNG, JPG, WebP, atau SVG.`
    );
  }
}
