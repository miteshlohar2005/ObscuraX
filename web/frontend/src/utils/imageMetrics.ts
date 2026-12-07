export interface ImageQualityMetrics {
  width: number;
  height: number;
  mse: number;
  psnrDb: number | null; // null if identical (MSE = 0)
  modifiedPixelsPct: number;
  modifiedLsbPct: number;
}

export interface ChannelPreviewSet {
  redUrl: string;
  greenUrl: string;
  blueUrl: string;
}

export interface ForensicsChartsData {
  width: number;
  height: number;
  luminanceBins: { bin: number; count: number }[];
  pairImbalanceBins: { pair: number; delta: number }[];
  rgbHistogram: { bucket: number; r: number; g: number; b: number }[];
  meanPairImbalance: number;
  channels: ChannelPreviewSet;
}

async function loadImageBitmap(source: Blob): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(source);
  } catch {
    return null;
  }
}

/**
 * Compute pixel-level distortion metrics between original cover and stego output.
 * Runs 100% locally in the browser using Canvas2D.
 */
export async function computeCoverStegoMetrics(
  cover: File,
  stego: Blob,
): Promise<ImageQualityMetrics | null> {
  const [bmA, bmB] = await Promise.all([loadImageBitmap(cover), loadImageBitmap(stego)]);
  if (!bmA || !bmB) {
    bmA?.close();
    bmB?.close();
    return null;
  }
  const w = bmA.width;
  const h = bmA.height;
  if (bmB.width !== w || bmB.height !== h) {
    bmA.close();
    bmB.close();
    return null;
  }

  const cA = document.createElement("canvas");
  const cB = document.createElement("canvas");
  cA.width = cB.width = w;
  cA.height = cB.height = h;
  const ctxA = cA.getContext("2d", { willReadFrequently: true });
  const ctxB = cB.getContext("2d", { willReadFrequently: true });
  if (!ctxA || !ctxB) {
    bmA.close();
    bmB.close();
    return null;
  }

  ctxA.drawImage(bmA, 0, 0);
  ctxB.drawImage(bmB, 0, 0);
  bmA.close();
  bmB.close();

  const dataA = ctxA.getImageData(0, 0, w, h).data;
  const dataB = ctxB.getImageData(0, 0, w, h).data;

  let sqErr = 0;
  let modPixels = 0;
  let modLsbs = 0;
  const nPixels = w * h;

  for (let i = 0; i < dataA.length; i += 4) {
    const dr = (dataA[i] ?? 0) - (dataB[i] ?? 0);
    const dg = (dataA[i + 1] ?? 0) - (dataB[i + 1] ?? 0);
    const db = (dataA[i + 2] ?? 0) - (dataB[i + 2] ?? 0);
    sqErr += dr * dr + dg * dg + db * db;
    if (dr !== 0 || dg !== 0 || db !== 0) modPixels++;
    if (((dataA[i] ?? 0) & 1) !== ((dataB[i] ?? 0) & 1)) modLsbs++;
    if (((dataA[i + 1] ?? 0) & 1) !== ((dataB[i + 1] ?? 0) & 1)) modLsbs++;
    if (((dataA[i + 2] ?? 0) & 1) !== ((dataB[i + 2] ?? 0) & 1)) modLsbs++;
  }

  const mse = sqErr / (nPixels * 3);
  const psnrDb = mse === 0 ? null : 10 * Math.log10((255 * 255) / mse);
  return {
    width: w,
    height: h,
    mse,
    psnrDb,
    modifiedPixelsPct: (modPixels / nPixels) * 100,
    modifiedLsbPct: (modLsbs / (nPixels * 3)) * 100,
  };
}

/**
 * Compute luminance, PoV imbalance, RGB distributions, and isolated RGB channel previews.
 * Uses downscaled canvas (up to 512px) for fast responsiveness.
 */
export async function computeImageForensics(file: File): Promise<ForensicsChartsData | null> {
  const bitmap = await loadImageBitmap(file);
  if (!bitmap) return null;

  const origW = bitmap.width;
  const origH = bitmap.height;
  const scale = Math.min(1, 512 / Math.max(origW, origH));
  const w = Math.max(1, Math.round(origW * scale));
  const h = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    return null;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const img = ctx.getImageData(0, 0, w, h);
  const { data } = img;
  const luma = new Uint32Array(256);
  const rHist = new Uint32Array(64);
  const gHist = new Uint32Array(64);
  const bHist = new Uint32Array(64);

  // Also prepare isolated channel buffers
  const rData = new Uint8ClampedArray(data.length);
  const gData = new Uint8ClampedArray(data.length);
  const bData = new Uint8ClampedArray(data.length);

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const a = data[i + 3] ?? 255;

    const y = (r * 299 + g * 587 + b * 114) / 1000;
    const yi = Math.min(255, Math.round(y));
    luma[yi] = (luma[yi] ?? 0) + 1;

    const rb = r >> 2;
    const gb = g >> 2;
    const bb = b >> 2;
    rHist[rb] = (rHist[rb] ?? 0) + 1;
    gHist[gb] = (gHist[gb] ?? 0) + 1;
    bHist[bb] = (bHist[bb] ?? 0) + 1;

    rData[i] = r;
    rData[i + 3] = a;

    gData[i + 1] = g;
    gData[i + 3] = a;

    bData[i + 2] = b;
    bData[i + 3] = a;
  }

  // Group luminance into 64 chart bins for crisp responsive Recharts rendering
  const luminanceBins = Array.from({ length: 64 }, (_, i) => {
    const base = i * 4;
    const sum =
      (luma[base] ?? 0) +
      (luma[base + 1] ?? 0) +
      (luma[base + 2] ?? 0) +
      (luma[base + 3] ?? 0);
    return { bin: base, count: sum };
  });

  const pairImbalanceBins: { pair: number; delta: number }[] = [];
  let deltaSum = 0;
  for (let p = 0; p < 128; p++) {
    const even = luma[2 * p] ?? 0;
    const odd = luma[2 * p + 1] ?? 0;
    const total = even + odd;
    const delta = total === 0 ? 0 : Math.abs(even - odd) / total;
    deltaSum += delta;
    pairImbalanceBins.push({ pair: p * 2, delta: Number(delta.toFixed(3)) });
  }

  const rgbHistogram = Array.from({ length: 64 }, (_, i) => ({
    bucket: i * 4,
    r: rHist[i] ?? 0,
    g: gHist[i] ?? 0,
    b: bHist[i] ?? 0,
  }));

  const makeChannelUrl = (buf: Uint8ClampedArray): string => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cctx = c.getContext("2d");
    if (!cctx) return "";
    cctx.putImageData(new ImageData(new Uint8ClampedArray(buf), w, h), 0, 0);
    return c.toDataURL("image/png");
  };

  return {
    width: origW,
    height: origH,
    luminanceBins,
    pairImbalanceBins,
    rgbHistogram,
    meanPairImbalance: deltaSum / 128,
    channels: {
      redUrl: makeChannelUrl(rData),
      greenUrl: makeChannelUrl(gData),
      blueUrl: makeChannelUrl(bData),
    },
  };
}
