import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  BookmarkPlus,
  Download,
  ImagePlus,
  Layers,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useBizCore } from '../../context/BizCoreContext';
import {
  WatermarkOutputFormat,
  WatermarkPosition,
  WatermarkPreset,
  WatermarkSourceMode,
} from '../../types/bizcore';
import { formatBytes } from '../../utils/formatting';
import { ConfirmModal } from '../ConfirmModal';

interface QueuedImage {
  id: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  objectUrl: string;
  element: HTMLImageElement;
}

type ResizePresetKey =
  | 'original'
  | 'ig-square'
  | 'ig-story'
  | 'social-post'
  | 'ecom-square'
  | 'custom-width';

interface ResizeOption {
  key: ResizePresetKey;
  label: string;
  width: number | null;
  height: number | null;
}

const RESIZE_OPTIONS: ResizeOption[] = [
  { key: 'original', label: 'Original Size', width: null, height: null },
  { key: 'ig-square', label: 'Instagram Square (1080×1080)', width: 1080, height: 1080 },
  { key: 'ig-story', label: 'Instagram Story (1080×1920)', width: 1080, height: 1920 },
  { key: 'social-post', label: 'Social Link Card (1200×630)', width: 1200, height: 630 },
  { key: 'ecom-square', label: 'E-Commerce Product (1000×1000)', width: 1000, height: 1000 },
  { key: 'custom-width', label: 'Custom Max Width (Proportional)', width: 1200, height: null },
];

const POSITIONS: Array<{ value: WatermarkPosition; label: string }> = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center', label: 'Center' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-right', label: 'Bottom Right' },
  { value: 'tiled', label: 'Tiled Grid' },
];

interface RenderConfig {
  sourceMode: WatermarkSourceMode;
  watermarkImg: HTMLImageElement | null;
  customText: string;
  textColor: string;
  fontSizePx: number;
  position: WatermarkPosition;
  opacity: number;
  scalePercent: number;
  marginPx: number;
  targetWidth: number | null;
  targetHeight: number | null;
  fitMode: 'cover' | 'contain';
  outputFormat: WatermarkOutputFormat;
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image asset.'));
    img.src = src;
  });
}

function renderWatermarkedCanvas(
  canvas: HTMLCanvasElement,
  sourceImg: HTMLImageElement,
  config: RenderConfig
): void {
  const srcW = sourceImg.naturalWidth || sourceImg.width || 1;
  const srcH = sourceImg.naturalHeight || sourceImg.height || 1;

  let outW = srcW;
  let outH = srcH;

  if (config.targetWidth && config.targetHeight) {
    outW = config.targetWidth;
    outH = config.targetHeight;
  } else if (config.targetWidth && !config.targetHeight) {
    if (srcW > config.targetWidth) {
      const ratio = config.targetWidth / srcW;
      outW = Math.round(config.targetWidth);
      outH = Math.max(1, Math.round(srcH * ratio));
    }
  }

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, outW, outH);

  // Fill background for JPEG or contain letterboxing
  if (config.outputFormat === 'image/jpeg' || (config.targetWidth && config.targetHeight)) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }

  // Draw resized base photo
  if (config.targetWidth && config.targetHeight) {
    const scale =
      config.fitMode === 'cover'
        ? Math.max(outW / srcW, outH / srcH)
        : Math.min(outW / srcW, outH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const offsetX = (outW - drawW) / 2;
    const offsetY = (outH - drawH) / 2;
    ctx.drawImage(sourceImg, offsetX, offsetY, drawW, drawH);
  } else {
    ctx.drawImage(sourceImg, 0, 0, outW, outH);
  }

  if (config.sourceMode === 'none') return;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.1, config.opacity / 100));

  const margin = Math.max(0, config.marginPx);

  if (
    (config.sourceMode === 'global-logo' || config.sourceMode === 'custom-image') &&
    config.watermarkImg
  ) {
    const wm = config.watermarkImg;
    const wmNaturalW = wm.naturalWidth || wm.width || 100;
    const wmNaturalH = wm.naturalHeight || wm.height || 100;
    const targetWmW = Math.max(16, (outW * config.scalePercent) / 100);
    const targetWmH = targetWmW * (wmNaturalH / wmNaturalW);

    if (config.position === 'tiled') {
      const stepX = targetWmW + Math.max(48, margin * 2);
      const stepY = targetWmH + Math.max(48, margin * 2);
      for (let y = margin; y < outH; y += stepY) {
        for (let x = margin; x < outW; x += stepX) {
          ctx.drawImage(wm, x, y, targetWmW, targetWmH);
        }
      }
    } else {
      let x = margin;
      let y = margin;
      if (config.position === 'top-right') {
        x = outW - targetWmW - margin;
        y = margin;
      } else if (config.position === 'center') {
        x = (outW - targetWmW) / 2;
        y = (outH - targetWmH) / 2;
      } else if (config.position === 'bottom-left') {
        x = margin;
        y = outH - targetWmH - margin;
      } else if (config.position === 'bottom-right') {
        x = outW - targetWmW - margin;
        y = outH - targetWmH - margin;
      }
      ctx.drawImage(wm, x, y, targetWmW, targetWmH);
    }
  } else if (config.sourceMode === 'text' && config.customText.trim()) {
    const text = config.customText.trim();
    const scaledFont = Math.max(
      12,
      Math.round(config.fontSizePx * (outW / 1000) * (config.scalePercent / 18))
    );
    ctx.font = `700 ${scaledFont}px "Plus Jakarta Sans", Inter, sans-serif`;
    ctx.fillStyle = config.textColor || '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;

    const metrics = ctx.measureText(text);
    const textW = metrics.width;
    const textH = scaledFont;

    if (config.position === 'tiled') {
      ctx.textBaseline = 'top';
      const stepX = textW + Math.max(72, margin * 2);
      const stepY = textH + Math.max(64, margin * 2);
      for (let y = margin; y < outH; y += stepY) {
        for (let x = margin; x < outW; x += stepX) {
          ctx.fillText(text, x, y);
        }
      }
    } else {
      ctx.textBaseline = 'top';
      let x = margin;
      let y = margin;
      if (config.position === 'top-right') {
        x = outW - textW - margin;
        y = margin;
      } else if (config.position === 'center') {
        x = (outW - textW) / 2;
        y = (outH - textH) / 2;
      } else if (config.position === 'bottom-left') {
        x = margin;
        y = outH - textH - margin;
      } else if (config.position === 'bottom-right') {
        x = outW - textW - margin;
        y = outH - textH - margin;
      }
      ctx.fillText(text, x, y);
    }
  }

  ctx.restore();
}

function extensionForMime(mime: WatermarkOutputFormat): string {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  return 'png';
}

function stripExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export const WatermarkStudioView: React.FC = () => {
  const {
    settings,
    watermarkPresets,
    saveWatermarkPreset,
    deleteWatermarkPreset,
    recordWatermarkExport,
    setActiveView,
    pushToast,
    isSaving,
  } = useBizCore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const customWmInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const [queue, setQueue] = useState<QueuedImage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Watermark & Resize Config State
  const [sourceMode, setSourceMode] = useState<WatermarkSourceMode>(
    settings.logoDataUrl ? 'global-logo' : 'text'
  );
  const [globalLogoImg, setGlobalLogoImg] = useState<HTMLImageElement | null>(null);
  const [customWmImg, setCustomWmImg] = useState<HTMLImageElement | null>(null);
  const [customWmName, setCustomWmName] = useState<string | null>(null);
  const [customText, setCustomText] = useState<string>(
    settings.businessName || 'BizCore Suite'
  );
  const [textColor, setTextColor] = useState<string>('#ffffff');
  const [fontSizePx, setFontSizePx] = useState<number>(34);
  const [position, setPosition] = useState<WatermarkPosition>('bottom-right');
  const [opacity, setOpacity] = useState<number>(80);
  const [scalePercent, setScalePercent] = useState<number>(18);
  const [marginPx, setMarginPx] = useState<number>(24);

  const [resizeKey, setResizeKey] = useState<ResizePresetKey>('original');
  const [customMaxWidth, setCustomMaxWidth] = useState<number>(1200);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [outputFormat, setOutputFormat] = useState<WatermarkOutputFormat>('image/webp');
  const [quality, setQuality] = useState<number>(0.88);

  // Presets & Batch Progress
  const [presetName, setPresetName] = useState('');
  const [deleteTargetPreset, setDeleteTargetPreset] = useState<WatermarkPreset | null>(null);
  const [processing, setProcessing] = useState<{ active: boolean; done: number; total: number }>({
    active: false,
    done: 0,
    total: 0,
  });

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      queue.forEach((item) => URL.revokeObjectURL(item.objectUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Decode Global Logo whenever settings.logoDataUrl changes
  useEffect(() => {
    let active = true;
    if (!settings.logoDataUrl) {
      setGlobalLogoImg(null);
      return;
    }
    loadImageFromSrc(settings.logoDataUrl)
      .then((img) => {
        if (active) setGlobalLogoImg(img);
      })
      .catch(() => {
        if (active) setGlobalLogoImg(null);
      });
    return () => {
      active = false;
    };
  }, [settings.logoDataUrl]);

  const activeDimensions = useMemo((): { width: number | null; height: number | null } => {
    const found = RESIZE_OPTIONS.find((opt) => opt.key === resizeKey);
    if (!found || resizeKey === 'original') return { width: null, height: null };
    if (resizeKey === 'custom-width') {
      return { width: Math.max(100, customMaxWidth), height: null };
    }
    return { width: found.width, height: found.height };
  }, [customMaxWidth, resizeKey]);

  const activeRenderConfig = useMemo<RenderConfig>(() => {
    const watermarkImg =
      sourceMode === 'global-logo'
        ? globalLogoImg
        : sourceMode === 'custom-image'
          ? customWmImg
          : null;
    return {
      sourceMode,
      watermarkImg,
      customText,
      textColor,
      fontSizePx,
      position,
      opacity,
      scalePercent,
      marginPx,
      targetWidth: activeDimensions.width,
      targetHeight: activeDimensions.height,
      fitMode,
      outputFormat,
    };
  }, [
    activeDimensions.height,
    activeDimensions.width,
    customText,
    customWmImg,
    fitMode,
    fontSizePx,
    globalLogoImg,
    marginPx,
    opacity,
    outputFormat,
    position,
    scalePercent,
    sourceMode,
    textColor,
  ]);

  const selectedImage = useMemo(() => {
    if (queue.length === 0) return null;
    return queue.find((item) => item.id === selectedId) ?? queue[0];
  }, [queue, selectedId]);

  // Redraw live preview canvas whenever selected image or settings change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !selectedImage) return;
    renderWatermarkedCanvas(canvas, selectedImage.element, activeRenderConfig);
  }, [activeRenderConfig, selectedImage]);

  const ingestFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) =>
        ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
        /\.(jpe?g|png|webp)$/i.test(f.name)
      );

      if (list.length === 0) {
        pushToast({
          type: 'error',
          title: 'Unsupported Files',
          description: 'Please upload JPG, PNG, or WebP images.',
        });
        return;
      }

      const decoded: QueuedImage[] = [];
      for (const file of list) {
        const objectUrl = URL.createObjectURL(file);
        try {
          const element = await loadImageFromSrc(objectUrl);
          decoded.push({
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            fileName: file.name,
            sizeBytes: file.size,
            width: element.naturalWidth,
            height: element.naturalHeight,
            objectUrl,
            element,
          });
        } catch {
          URL.revokeObjectURL(objectUrl);
        }
      }

      if (decoded.length > 0) {
        setQueue((prev) => [...prev, ...decoded]);
        setSelectedId((prev) => prev ?? decoded[0].id);
      }
    },
    [pushToast]
  );

  const handleLoadSampleStudioImage = async () => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 1400;
    offscreen.height = 1050;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1400, 1050);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e293b');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1400, 1050);

    // Subtle geometric studio product grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 1400; x += 70) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1050);
      ctx.stroke();
    }
    for (let y = 0; y < 1050; y += 70) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1400, y);
      ctx.stroke();
    }

    // Product silhouette card
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(380, 220, 640, 560);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRODUCT CATALOG PHOTO', 700, 480);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 28px "JetBrains Mono", monospace';
    ctx.fillText('1400 × 1050 · READY FOR BATCH EXPORT', 700, 540);

    const blob = await new Promise<Blob | null>((resolve) =>
      offscreen.toBlob(resolve, 'image/png', 1)
    );
    if (!blob) return;
    const file = new File([blob], 'sample-catalog-product.png', { type: 'image/png' });
    await ingestFiles([file]);
  };

  const handleUploadCustomWatermark = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageFromSrc(objectUrl);
      setCustomWmImg(img);
      setCustomWmName(file.name);
      setSourceMode('custom-image');
    } catch {
      URL.revokeObjectURL(objectUrl);
      pushToast({
        type: 'error',
        title: 'Invalid Watermark Image',
        description: 'Could not decode the uploaded watermark graphic.',
      });
    }
  };

  const handleRemoveImage = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.objectUrl);
      const next = prev.filter((item) => item.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClearQueue = () => {
    queue.forEach((item) => URL.revokeObjectURL(item.objectUrl));
    setQueue([]);
    setSelectedId(null);
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    const saved = await saveWatermarkPreset({
      name: presetName.trim(),
      position,
      opacity,
      scalePercent,
      marginPx,
      targetWidth: activeDimensions.width,
      targetHeight: activeDimensions.height,
      outputFormat,
      quality,
      sourceMode,
      customText,
      textColor,
      fontSizePx,
    });
    if (saved) setPresetName('');
  };

  const handleApplyPreset = (preset: WatermarkPreset) => {
    setPosition(preset.position);
    setOpacity(preset.opacity);
    setScalePercent(preset.scalePercent);
    setMarginPx(preset.marginPx);
    setOutputFormat(preset.outputFormat);
    setQuality(preset.quality);
    if (preset.sourceMode) setSourceMode(preset.sourceMode);
    if (preset.customText !== undefined) setCustomText(preset.customText);
    if (preset.textColor) setTextColor(preset.textColor);
    if (preset.fontSizePx) setFontSizePx(preset.fontSizePx);

    if (!preset.targetWidth && !preset.targetHeight) {
      setResizeKey('original');
    } else if (preset.targetWidth === 1080 && preset.targetHeight === 1080) {
      setResizeKey('ig-square');
    } else if (preset.targetWidth === 1080 && preset.targetHeight === 1920) {
      setResizeKey('ig-story');
    } else if (preset.targetWidth === 1200 && preset.targetHeight === 630) {
      setResizeKey('social-post');
    } else if (preset.targetWidth === 1000 && preset.targetHeight === 1000) {
      setResizeKey('ecom-square');
    } else if (preset.targetWidth) {
      setResizeKey('custom-width');
      setCustomMaxWidth(preset.targetWidth);
    }
  };

  const handleProcessAndDownloadZip = async () => {
    if (queue.length === 0) return;

    setProcessing({ active: true, done: 0, total: queue.length });
    const zip = new JSZip();
    const ext = extensionForMime(outputFormat);
    const workCanvas = document.createElement('canvas');

    try {
      for (let i = 0; i < queue.length; i += 1) {
        const item = queue[i];
        renderWatermarkedCanvas(workCanvas, item.element, activeRenderConfig);

        const blob = await new Promise<Blob | null>((resolve) =>
          workCanvas.toBlob(
            resolve,
            outputFormat,
            outputFormat === 'image/png' ? undefined : quality
          )
        );

        if (blob) {
          const outName = `${stripExtension(item.fileName)}-processed.${ext}`;
          zip.file(outName, blob);
        }

        setProcessing({ active: true, done: i + 1, total: queue.length });
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `bizcore-images-${stamp}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await recordWatermarkExport(queue.length, outputFormat);
      pushToast({
        type: 'success',
        title: 'Batch Export Complete',
        description: `Packaged ${queue.length} image(s) into a .ZIP archive.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Export Failed',
        description: err instanceof Error ? err.message : 'Unable to process image batch.',
      });
    } finally {
      setProcessing({ active: false, done: 0, total: 0 });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Bulk Image Watermark &amp; Resizer Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            100% browser-side HTML5 Canvas image batch watermarking, resizing, and ZIP packaging.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {queue.length > 0 && (
            <button
              type="button"
              onClick={handleClearQueue}
              className="focus-accent min-h-10 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Clear Batch ({queue.length})
            </button>
          )}
          <button
            type="button"
            disabled={queue.length === 0 || processing.active}
            onClick={() => void handleProcessAndDownloadZip()}
            className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--brand-accent-contrast)',
            }}
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {processing.active
                ? `Processing ${processing.done}/${processing.total}...`
                : `Process & Download All (.ZIP)`}
            </span>
          </button>
        </div>
      </div>

      {/* Batch Progress Indicator */}
      {processing.active && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>Rendering canvases and compressing ZIP bundle...</span>
            <span className="tabular-nums font-mono">
              {processing.done} / {processing.total}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full transition-all"
              style={{
                width: `${(processing.done / Math.max(1, processing.total)) * 100}%`,
                backgroundColor: 'var(--brand-accent)',
              }}
            />
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Controls Column */}
        <div className="space-y-5 lg:col-span-5">
          {/* Watermark Source & Placement */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Watermark Overlay
            </h2>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'global-logo', label: 'Brand Logo' },
                  { id: 'custom-image', label: 'Custom PNG' },
                  { id: 'text', label: 'Text Stamp' },
                  { id: 'none', label: 'No Mark' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSourceMode(opt.id)}
                  className={`focus-accent rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                    sourceMode === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {sourceMode === 'global-logo' && !settings.logoDataUrl && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                No Global Business Logo is uploaded yet.{' '}
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="font-semibold underline underline-offset-2"
                >
                  Upload in Global Settings
                </button>{' '}
                or switch to Text / Custom PNG.
              </div>
            )}

            {sourceMode === 'custom-image' && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                  {customWmName ?? 'Upload a transparent PNG or SVG watermark'}
                </span>
                <input
                  ref={customWmInputRef}
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadCustomWatermark(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => customWmInputRef.current?.click()}
                  className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  Choose File
                </button>
              </div>
            )}

            {sourceMode === 'text' && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Watermark Text
                  </label>
                  <input
                    type="text"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Text Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                      {textColor}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {sourceMode !== 'none' && (
              <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Position
                  </label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value as WatermarkPosition)}
                    className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos.value} value={pos.value}>
                        {pos.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Opacity
                      </span>
                      <span className="tabular-nums font-mono text-slate-600 dark:text-slate-400">
                        {opacity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      className="mt-1.5 w-full accent-slate-900 dark:accent-slate-100"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Scale
                      </span>
                      <span className="tabular-nums font-mono text-slate-600 dark:text-slate-400">
                        {scalePercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="50"
                      value={scalePercent}
                      onChange={(e) => setScalePercent(Number(e.target.value))}
                      className="mt-1.5 w-full accent-slate-900 dark:accent-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Edge Margin (px)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="200"
                      value={marginPx}
                      onChange={(e) => setMarginPx(Math.max(0, Number(e.target.value) || 0))}
                      className="tabular-nums focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  {sourceMode === 'text' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Base Font Size (px)
                      </label>
                      <input
                        type="number"
                        min="12"
                        max="120"
                        value={fontSizePx}
                        onChange={(e) =>
                          setFontSizePx(Math.max(12, Number(e.target.value) || 28))
                        }
                        className="tabular-nums focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Resize & Format Export Controls */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Resize &amp; Output Format
            </h2>

            <div className="mt-3 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Target Dimensions Preset
                </label>
                <select
                  value={resizeKey}
                  onChange={(e) => setResizeKey(e.target.value as ResizePresetKey)}
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {RESIZE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {resizeKey === 'custom-width' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Max Output Width (px, aspect ratio preserved)
                  </label>
                  <input
                    type="number"
                    min="100"
                    max="6000"
                    step="50"
                    value={customMaxWidth}
                    onChange={(e) => setCustomMaxWidth(Math.max(100, Number(e.target.value) || 1200))}
                    className="tabular-nums focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              {activeDimensions.width && activeDimensions.height && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Fixed Frame Fit Mode
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFitMode('cover')}
                      className={`focus-accent rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        fitMode === 'cover'
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      Cover (Center Crop)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFitMode('contain')}
                      className={`focus-accent rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        fitMode === 'contain'
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      Contain (Full Image)
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Output Format
                  </label>
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as WatermarkOutputFormat)}
                    className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="image/webp">WebP (Optimized)</option>
                    <option value="image/jpeg">JPEG (Universal)</option>
                    <option value="image/png">PNG (Lossless)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Quality</span>
                    <span className="tabular-nums font-mono text-slate-600 dark:text-slate-400">
                      {outputFormat === 'image/png' ? '100%' : `${Math.round(quality * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1"
                    step="0.02"
                    disabled={outputFormat === 'image/png'}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="mt-3 w-full accent-slate-900 disabled:opacity-40 dark:accent-slate-100"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Saved Presets Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Studio Presets ({watermarkPresets.length})
            </h3>
            <form onSubmit={handleSavePreset} className="mt-3 flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Save current settings as preset..."
                className="focus-accent min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={isSaving || !presetName.trim()}
                className="focus-accent flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
            </form>

            {watermarkPresets.length > 0 && (
              <div className="mt-3 space-y-2">
                {watermarkPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="focus-accent min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {preset.name}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.targetWidth && preset.targetHeight
                          ? `${preset.targetWidth}×${preset.targetHeight}`
                          : preset.targetWidth
                            ? `Max ${preset.targetWidth}px`
                            : 'Original'}{' '}
                        · {preset.position} · {extensionForMime(preset.outputFormat).toUpperCase()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetPreset(preset)}
                      aria-label={`Delete preset ${preset.name}`}
                      className="focus-accent rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Dropzone, Live Canvas Preview & Queue */}
        <div className="space-y-5 lg:col-span-7">
          {/* Upload Dropzone */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) {
                void ingestFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files) {
                void ingestFiles(e.dataTransfer.files);
              }
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
              dragActive
                ? 'border-slate-900 bg-slate-100 dark:border-slate-100 dark:bg-slate-800/70'
                : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            <Upload className="h-6 w-6 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              Drag &amp; drop multiple JPG, PNG, or WebP photos here
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Processed locally via Canvas API — images never leave your device.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="focus-accent flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Select Images</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadSampleStudioImage()}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Sample Studio Image</span>
              </button>
            </div>
          </div>

          {/* Live Canvas Preview */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Live Canvas Preview
                </h3>
                <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {selectedImage
                    ? `${selectedImage.fileName} · Original ${selectedImage.width}×${selectedImage.height} (${formatBytes(selectedImage.sizeBytes)})`
                    : 'Upload or add an image above to preview watermark & resize settings'}
                </p>
              </div>
              {selectedImage && (
                <span className="tabular-nums font-mono text-xs text-slate-600 dark:text-slate-400">
                  {activeDimensions.width && activeDimensions.height
                    ? `Out: ${activeDimensions.width}×${activeDimensions.height}`
                    : activeDimensions.width
                      ? `Max W: ${activeDimensions.width}px`
                      : `Out: ${selectedImage.width}×${selectedImage.height}`}{' '}
                  · {extensionForMime(outputFormat).toUpperCase()}
                </span>
              )}
            </div>

            {selectedImage ? (
              <div className="mt-4 flex min-h-72 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
                <canvas
                  ref={previewCanvasRef}
                  className="max-h-[440px] max-w-full rounded shadow-sm object-contain"
                />
              </div>
            ) : (
              <div className="mt-4 flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-center dark:border-slate-800 dark:bg-slate-950/50">
                <Layers className="h-7 w-7 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Queue is empty. Add photos to inspect live rendering.
                </p>
              </div>
            )}
          </section>

          {/* Uploaded Batch Strip */}
          {queue.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Batch Queue ({queue.length} image{queue.length === 1 ? '' : 's'})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Click any thumbnail to preview
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {queue.map((item) => {
                  const isActive = selectedImage?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group relative overflow-hidden rounded-lg border transition-colors ${
                        isActive
                          ? 'border-slate-900 ring-2 ring-slate-900/20 dark:border-slate-100 dark:ring-slate-100/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className="focus-accent block w-full text-left"
                      >
                        <img
                          src={item.objectUrl}
                          alt={item.fileName}
                          className="h-24 w-full bg-slate-100 object-cover dark:bg-slate-950"
                        />
                        <div className="p-2">
                          <p className="truncate text-[11px] font-medium text-slate-900 dark:text-slate-100">
                            {item.fileName}
                          </p>
                          <p className="tabular-nums font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {item.width}×{item.height} · {formatBytes(item.sizeBytes)}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveImage(item.id)}
                        aria-label={`Remove ${item.fileName}`}
                        className="focus-accent absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/75 text-white opacity-90 hover:bg-red-600"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Delete Preset Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTargetPreset)}
        title={`Delete preset "${deleteTargetPreset?.name ?? 'Preset'}"?`}
        description="This permanently removes the watermark preset from IndexedDB."
        confirmLabel="Delete Preset"
        destructive
        onCancel={() => setDeleteTargetPreset(null)}
        onConfirm={() => {
          if (deleteTargetPreset) {
            void deleteWatermarkPreset(deleteTargetPreset.id);
          }
          setDeleteTargetPreset(null);
        }}
      />
    </div>
  );
};
