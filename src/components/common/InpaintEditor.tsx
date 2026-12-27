import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Upload,
  X,
  Loader2,
  Pencil,
  RotateCcw,
  Eraser,
  Crosshair,
  Circle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../store';
import { NANO3_SHORTS } from '../../config/nano3Pricing';
import {
  isPaidPlanUser,
  isFreeImageModelAllowed,
  isGpt26ImageModel,
  canUseImageModelForPlan,
  hasFreeGpt26TrialAvailable,
} from '../../utils/freeTierTracker';
import { BRUSH_EDIT_MODELS, NANO_3 } from './imageLightbox/lightboxConfig';

interface InpaintEditorProps {
  isOpen?: boolean;
  preferNano3?: boolean;
  imageUrl: string;
  userId?: string | null;
  onClose: () => void;
  onDone?: (url: string) => void;
  onSave?: (url: string) => void;
}

interface PinpointMarker {
  id: number;
  xPct: number;
  yPct: number;
}

function getCorsSafeDisplayUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) return rawUrl;
  const resolved = resolveUrl(rawUrl);
  if (/^https?:\/\//i.test(resolved)) {
    try {
      const targetOrigin = new URL(resolved).origin;
      if (typeof window !== 'undefined' && targetOrigin === window.location.origin) {
        return resolved;
      }
    } catch {
      // Fall through to proxy
    }
    return getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolved)}`);
  }
  return resolved;
}

export function InpaintEditor({
  preferNano3 = true,
  isOpen = true,
  imageUrl,
  userId,
  onClose,
  onDone,
  onSave,
}: InpaintEditorProps) {
  const userProfile = useAppStore((s) => s.userProfile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const hasFreeGpt26Trial = hasFreeGpt26TrialAvailable(userProfile, isAdmin);

  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = React.useRef<HTMLCanvasElement>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);

  // 'pinpoint' (tap to mark a circle) | 'circle' (drag to draw a circle) | 'brush' (freehand) | 'eraser'
  const [tool, setTool] = React.useState<'pinpoint' | 'circle' | 'brush' | 'eraser'>('pinpoint');
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [brushSize, setBrushSize] = React.useState(44);
  const [instruction, setInstruction] = React.useState('');
  const [pins, setPins] = React.useState<PinpointMarker[]>([]);
  const [showMobileOptions, setShowMobileOptions] = React.useState(false);
  const [viewportBox, setViewportBox] = React.useState<{ top: number; height: number } | null>(null);

  // Lock editor strictly inside the visible mobile viewport so keyboard never pushes UI out of frame
  React.useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.visualViewport) return undefined;
    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewportBox({
        top: Math.max(0, Math.round(vv.offsetTop || 0)),
        height: Math.max(240, Math.round(vv.height || window.innerHeight)),
      });
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
      setViewportBox(null);
    };
  }, [isOpen]);

  const models = BRUSH_EDIT_MODELS;
  const [model, setModel] = React.useState<string>(() => {
    const def = preferNano3 ? NANO_3.id : models[0].id;
    return !isPaidPlan && !canUseImageModelForPlan(def, userProfile, isAdmin) ? NANO_3.id : def;
  });
  // Default to crisp 1K output (2K / 4K one tap away)
  const [nb3EditSize, setNb3EditSize] = React.useState<'1K' | '2K' | '4K'>('1K');

  React.useEffect(() => {
    if (!isPaidPlan && !canUseImageModelForPlan(model, userProfile, isAdmin)) {
      setModel(NANO_3.id);
    }
  }, [isPaidPlan, userProfile, isAdmin, model]);

  const modelMeta =
    models.find((m: { id: string }) => m.id === model) || BRUSH_EDIT_MODELS[0];

  const resolvedCost = React.useMemo(() => {
    if (model === NANO_3.id) {
      return NANO3_SHORTS[nb3EditSize] ?? NANO3_SHORTS['2K'];
    }
    return modelMeta.cost;
  }, [model, nb3EditSize, modelMeta.cost]);

  const [isEditing, setIsEditing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');
  const [imgLoaded, setImgLoaded] = React.useState(false);
  const [history, setHistory] = React.useState<Array<{ dataUrl: string; pins: PinpointMarker[] }>>([]);
  const lastPos = React.useRef<{ x: number; y: number } | null>(null);
  const circleStart = React.useRef<{ x: number; y: number } | null>(null);
  const [refImage, setRefImage] = React.useState<string | null>(null);
  const refInputRef = React.useRef<HTMLInputElement>(null);

  const safeImgSrc = React.useMemo(() => getCorsSafeDisplayUrl(imageUrl), [imageUrl]);

  const handleRefUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setRefImage(ev.target?.result as string);
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveHistory = (nextPins?: PinpointMarker[]) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width || !canvas.height) return;
    const snapshotPins = nextPins ?? pins;
    setHistory((prev) => [...prev.slice(-12), { dataUrl: canvas.toDataURL(), pins: snapshotPins }]);
  };

  const clearPreview = () => {
    const pCanvas = previewCanvasRef.current;
    if (!pCanvas) return;
    pCanvas.getContext('2d')?.clearRect(0, 0, pCanvas.width, pCanvas.height);
  };

  const initCanvas = () => {
    const canvas = canvasRef.current;
    const pCanvas = previewCanvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const w = img.naturalWidth || img.width || 1024;
    const h = img.naturalHeight || img.height || 1024;
    canvas.width = w;
    canvas.height = h;
    if (pCanvas) {
      pCanvas.width = w;
      pCanvas.height = h;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setImgLoaded(true);
    setErrorMsg('');
    setPins([]);
    setHistory([{ dataUrl: canvas.toDataURL(), pins: [] }]);
  };

  const undo = () => {
    const canvas = canvasRef.current;
    if (!canvas || history.length < 2) return;
    const prev = history[history.length - 2];
    const i = new window.Image();
    i.onload = () => {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(i, 0, 0);
    };
    i.src = prev.dataUrl;
    setPins(prev.pins || []);
    setHistory((h) => h.slice(0, -1));
  };

  const clearMask = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    clearPreview();
    setPins([]);
    setHistory([{ dataUrl: canvas.toDataURL(), pins: [] }]);
  };

  const getPos = (e: any, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const touch = e.touches?.[0] || e.changedTouches?.[0];
    const clientX = touch ? touch.clientX : e.clientX;
    const clientY = touch ? touch.clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      rectWidth: Math.max(1, rect.width),
    };
  };

  const stampPinpointCircle = (x: number, y: number, rectWidth: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const radius = Math.max(14, brushSize * (canvas.width / rectWidth));
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(213, 255, 64, 0.52)';
    ctx.strokeStyle = 'rgba(213, 255, 64, 0.95)';
    ctx.lineWidth = Math.max(2, (canvas.width / rectWidth) * 2.5);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const nextPin: PinpointMarker = {
      id: Date.now() + Math.random(),
      xPct: Math.round((x / canvas.width) * 100),
      yPct: Math.round((y / canvas.height) * 100),
    };
    const nextPins = [...pins, nextPin];
    setPins(nextPins);
    saveHistory(nextPins);
  };

  const drawBrushStroke = (e: any) => {
    if (e.cancelable) e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const pos = getPos(e, canvas);
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = 'rgba(213, 255, 64, 0.68)';
    ctx.lineWidth = brushSize * (canvas.width / pos.rectWidth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPos.current?.x ?? pos.x, lastPos.current?.y ?? pos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = { x: pos.x, y: pos.y };
  };

  const drawCirclePreview = (e: any) => {
    if (e.cancelable) e.preventDefault();
    const pCanvas = previewCanvasRef.current;
    const canvas = canvasRef.current;
    if (!pCanvas || !canvas || !circleStart.current) return;
    const ctx = pCanvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e, canvas);
    const dx = pos.x - circleStart.current.x;
    const dy = pos.y - circleStart.current.y;
    const radius = Math.max(10, Math.hypot(dx, dy));
    ctx.clearRect(0, 0, pCanvas.width, pCanvas.height);
    ctx.fillStyle = 'rgba(213, 255, 64, 0.35)';
    ctx.strokeStyle = 'rgba(213, 255, 64, 0.95)';
    ctx.lineWidth = Math.max(2, (canvas.width / pos.rectWidth) * 2.5);
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(circleStart.current.x, circleStart.current.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    lastPos.current = { x: pos.x, y: pos.y };
  };

  const commitCircle = () => {
    const canvas = canvasRef.current;
    if (!canvas || !circleStart.current) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const end = lastPos.current || circleStart.current;
    const dx = end.x - circleStart.current.x;
    const dy = end.y - circleStart.current.y;
    const rectWidth = Math.max(1, canvas.getBoundingClientRect().width);
    const minRadius = Math.max(14, brushSize * (canvas.width / rectWidth) * 0.75);
    const radius = Math.max(minRadius, Math.hypot(dx, dy));
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(213, 255, 64, 0.52)';
    ctx.strokeStyle = 'rgba(213, 255, 64, 0.95)';
    ctx.lineWidth = Math.max(2, (canvas.width / rectWidth) * 2.5);
    ctx.beginPath();
    ctx.arc(circleStart.current.x, circleStart.current.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    clearPreview();

    const nextPin: PinpointMarker = {
      id: Date.now() + Math.random(),
      xPct: Math.round((circleStart.current.x / canvas.width) * 100),
      yPct: Math.round((circleStart.current.y / canvas.height) * 100),
    };
    const nextPins = [...pins, nextPin];
    setPins(nextPins);
    saveHistory(nextPins);
  };

  const startDraw = (e: any) => {
    if (!imgLoaded) return;
    if (e.cancelable) e.preventDefault();
    setErrorMsg('');
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getPos(e, canvas);

    if (tool === 'pinpoint') {
      stampPinpointCircle(pos.x, pos.y, pos.rectWidth);
      return;
    }

    setIsDrawing(true);
    if (tool === 'circle') {
      circleStart.current = { x: pos.x, y: pos.y };
      lastPos.current = { x: pos.x, y: pos.y };
      drawCirclePreview(e);
      return;
    }

    lastPos.current = { x: pos.x, y: pos.y };
    drawBrushStroke(e);
  };

  const moveDraw = (e: any) => {
    if (!isDrawing) return;
    if (tool === 'circle') {
      drawCirclePreview(e);
    } else if (tool === 'brush' || tool === 'eraser') {
      drawBrushStroke(e);
    }
  };

  const stopDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (tool === 'circle') {
      commitCircle();
      circleStart.current = null;
    } else {
      saveHistory();
    }
    lastPos.current = null;
  };

  const buildMasks = (): {
    maskBase64: string;
    openaiMaskBase64: string;
    hasPaintedPixels: boolean;
  } | null => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width || !canvas.height) return null;
    const cctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!cctx) return null;

    const paintData = cctx.getImageData(0, 0, canvas.width, canvas.height);

    const geminiCanvas = document.createElement('canvas');
    geminiCanvas.width = canvas.width;
    geminiCanvas.height = canvas.height;
    const gctx = geminiCanvas.getContext('2d', { willReadFrequently: true })!;
    const gImg = gctx.createImageData(canvas.width, canvas.height);

    const oaiCanvas = document.createElement('canvas');
    oaiCanvas.width = canvas.width;
    oaiCanvas.height = canvas.height;
    const octx = oaiCanvas.getContext('2d', { willReadFrequently: true })!;
    const oImg = octx.createImageData(canvas.width, canvas.height);

    let paintedCount = 0;
    for (let i = 0; i < paintData.data.length; i += 4) {
      const painted = paintData.data[i + 3] > 10;
      if (painted) {
        paintedCount++;
        gImg.data[i] = 255;
        gImg.data[i + 1] = 255;
        gImg.data[i + 2] = 255;
        gImg.data[i + 3] = 255;

        oImg.data[i] = 0;
        oImg.data[i + 1] = 0;
        oImg.data[i + 2] = 0;
        oImg.data[i + 3] = 0;
      } else {
        gImg.data[i] = 0;
        gImg.data[i + 1] = 0;
        gImg.data[i + 2] = 0;
        gImg.data[i + 3] = 255;

        oImg.data[i] = 0;
        oImg.data[i + 1] = 0;
        oImg.data[i + 2] = 0;
        oImg.data[i + 3] = 255;
      }
    }

    gctx.putImageData(gImg, 0, 0);
    octx.putImageData(oImg, 0, 0);

    return {
      maskBase64: geminiCanvas.toDataURL('image/png'),
      openaiMaskBase64: oaiCanvas.toDataURL('image/png'),
      hasPaintedPixels: paintedCount > 24,
    };
  };

  const handleEdit = async () => {
    if (!instruction.trim()) {
      setErrorMsg('Describe what to change in the marked area.');
      return;
    }
    const masks = buildMasks();
    if (!masks || !masks.hasPaintedPixels) {
      setErrorMsg('Tap a spot, drag a circle, or brush over the area on the image first.');
      return;
    }
    if (!isPaidPlan && !canUseImageModelForPlan(model, userProfile, isAdmin)) {
      useAppStore.getState().showToast?.(
        'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.',
        'info'
      );
      useAppStore.getState().setActiveTab?.('pricing');
      return;
    }

    setIsEditing(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          const accessToken = data?.session?.access_token;
          if (accessToken) {
            headers.Authorization = `Bearer ${accessToken}`;
          }
        }
      } catch {
        // Proceed with utilityAuth / userId fallback
      }

      const isGoogle = model === 'nano-banana-2' || model === NANO_3.id;
      const pinpointHint =
        pins.length > 0
          ? ` Pinpoint focus target(s) at ${pins
              .map((p, idx) => `#${idx + 1} (${p.xPct}% from left, ${p.yPct}% from top)`)
              .join(', ')}.`
          : '';

      // Resolve base image as clean data URL when canvas is readable, else full absolute HTTPS URL
      let resolvedBaseImage = resolveUrl(imageUrl);
      let detectedAspectRatio = 'auto';
      const imgEl = imgRef.current;
      if (imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
        const r = imgEl.naturalWidth / imgEl.naturalHeight;
        const ratios: Array<[string, number]> = [
          ['16:9', 16 / 9],
          ['4:3', 4 / 3],
          ['1:1', 1],
          ['3:4', 3 / 4],
          ['9:16', 9 / 16],
        ];
        detectedAspectRatio = ratios.reduce((best, cur) =>
          Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best
        )[0];
        try {
          const tmp = document.createElement('canvas');
          tmp.width = imgEl.naturalWidth;
          tmp.height = imgEl.naturalHeight;
          const tctx = tmp.getContext('2d');
          if (tctx) {
            tctx.drawImage(imgEl, 0, 0);
            resolvedBaseImage = tmp.toDataURL('image/png');
          }
        } catch {
          // Cross-origin image: fall back to absolute URL so server fetches it cleanly
          if (resolvedBaseImage && resolvedBaseImage.startsWith('/') && typeof window !== 'undefined') {
            resolvedBaseImage = `${window.location.origin}${resolvedBaseImage}`;
          }
        }
      } else if (resolvedBaseImage && resolvedBaseImage.startsWith('/') && typeof window !== 'undefined') {
        resolvedBaseImage = `${window.location.origin}${resolvedBaseImage}`;
      }

      const resp = await fetch(getApiUrl('/api/edit-image'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: resolvedBaseImage,
          maskBase64: masks.maskBase64,
          openaiMaskBase64: masks.openaiMaskBase64,
          aspectRatio: detectedAspectRatio,
          prompt:
            instruction.trim() +
            pinpointHint +
            (isGoogle && refImage ? ' Reference image provided for style guidance.' : ''),
          referenceImage: refImage || undefined,
          model,
          ...(model === NANO_3.id ? { imageSize: nb3EditSize, resolution: nb3EditSize } : {}),
          userId: userId || 'local_creator',
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || `Retouch failed (${resp.status})`);
      const resultUrl: string | null = data.url || data.imageUrl || data.dataUrl || null;
      if (resultUrl) {
        onDone?.(resultUrl);
        onSave?.(resultUrl);
        onClose();
      } else {
        throw new Error('No edited image was returned by the server.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Retouch failed. Please try again.');
    } finally {
      setIsEditing(false);
    }
  };

  if (!isOpen) return null;

  const toolItems = [
    { id: 'pinpoint' as const, label: 'Pinpoint', icon: Crosshair, hint: 'Tap to mark spot' },
    { id: 'circle' as const, label: 'Circle', icon: Circle, hint: 'Drag to circle area' },
    { id: 'brush' as const, label: 'Brush', icon: Pencil, hint: 'Freehand paint' },
    { id: 'eraser' as const, label: 'Erase', icon: Eraser, hint: 'Erase mask' },
  ];

  const handleModelChange = (nextId: string) => {
    if (!isPaidPlan && !canUseImageModelForPlan(nextId, userProfile, isAdmin)) {
      useAppStore.getState().showToast?.(
        'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.',
        'info'
      );
      useAppStore.getState().setActiveTab?.('pricing');
      return;
    }
    setModel(nextId);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        style={
          viewportBox
            ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px`, bottom: 'auto' }
            : undefined
        }
        className="fixed inset-x-0 top-0 bottom-0 z-[100000] flex items-center justify-center bg-black/92 backdrop-blur-md p-0 sm:p-4 font-sans overflow-hidden"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          initial={{ scale: 0.97, y: 10 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.97, y: 10 }}
          className="relative w-full max-w-5xl h-full sm:h-[90dvh] bg-[#0B0D13] sm:border border-white/12 sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/10 bg-[#0F121A] flex-none gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Crosshair className="size-4 text-[#D5FF40] shrink-0" />
              <span className="font-bold text-white text-sm shrink-0">Pinpoint & Brush Retouch</span>
              <span className="hidden md:inline text-xs text-[#8E95A8] truncate">
                Tap to pinpoint, drag a circle, or brush any texture to edit with Nano Banana 3
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={undo}
                disabled={history.length < 2}
                aria-label="Undo"
                className="h-8 px-2 rounded-lg bg-white/5 hover:bg-white/12 disabled:opacity-30 flex items-center gap-1 text-xs font-semibold text-white/85 transition-colors cursor-pointer touch-manipulation"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={clearMask}
                aria-label="Clear Mask"
                className="h-8 px-2 rounded-lg bg-white/5 hover:bg-white/12 flex items-center gap-1 text-xs font-semibold text-white/85 transition-colors cursor-pointer touch-manipulation"
              >
                <X className="size-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Retouch Editor"
                className="size-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer touch-manipulation"
              >
                <X className="size-4 text-white" />
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
            {/* Canvas Area */}
            <div className="flex-1 min-h-[240px] relative overflow-hidden flex flex-col items-center justify-center bg-[#06080C] p-2 sm:p-4">
              {!imgLoaded && !errorMsg && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-[#9CA3AF] pointer-events-none">
                  <Loader2 className="size-4 animate-spin text-[#D5FF40]" />
                  <span>Loading canvas</span>
                </div>
              )}

              {/* Subtle floating mode hint */}
              {imgLoaded && history.length < 2 && (
                <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/75 border border-[#D5FF40]/35 text-[11px] font-semibold text-[#D5FF40] whitespace-nowrap shadow-lg">
                  {tool === 'pinpoint'
                    ? 'Tap anywhere on the image to pinpoint'
                    : tool === 'circle'
                    ? 'Drag on the image to draw a circle'
                    : tool === 'brush'
                    ? 'Paint over the area you want to edit'
                    : 'Paint over mask to erase'}
                </div>
              )}

              <div className="relative inline-flex max-w-full max-h-full items-center justify-center">
                <img
                  ref={imgRef}
                  src={safeImgSrc}
                  alt="Retouch source"
                  onLoad={initCanvas}
                  onError={() =>
                    setErrorMsg('Could not load source image onto the retouch canvas.')
                  }
                  crossOrigin="anonymous"
                  className="block rounded-xl max-w-full max-h-full object-contain select-none"
                  draggable={false}
                />
                {/* Committed mask canvas */}
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 rounded-xl touch-none"
                  style={{
                    width: '100%',
                    height: '100%',
                    cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                  }}
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={stopDraw}
                  onMouseLeave={stopDraw}
                  onTouchStart={startDraw}
                  onTouchMove={moveDraw}
                  onTouchEnd={stopDraw}
                />
                {/* Live circle drag preview overlay */}
                <canvas
                  ref={previewCanvasRef}
                  className="absolute inset-0 rounded-xl pointer-events-none"
                  style={{ width: '100%', height: '100%' }}
                />
                {/* Numbered Pinpoint Target Badges */}
                {pins.map((pin, idx) => (
                  <div
                    key={pin.id}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center size-5 rounded-full bg-[#D5FF40] text-[#090B0F] text-[10px] font-black shadow-[0_0_12px_rgba(213,255,64,0.85)] border border-black/40"
                    style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                  >
                    {idx + 1}
                  </div>
                ))}
              </div>
            </div>

            {/* Right / Bottom Controls */}
            <div className="w-full md:w-80 flex-none border-t md:border-t-0 md:border-l border-white/10 bg-[#0F121A] flex flex-col min-h-0 max-h-[58%] md:max-h-none">
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-3">
                {/* 4-Tool Selector Strip */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                      Selection Tool
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowMobileOptions((prev) => !prev)}
                      className="md:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] cursor-pointer touch-manipulation"
                    >
                      <SlidersHorizontal className="size-3" />
                      <span>{showMobileOptions ? 'Hide Settings' : 'Size, 2K/4K & Ref'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {toolItems.map((item) => {
                      const IconComp = item.icon;
                      const active = tool === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTool(item.id)}
                          title={item.hint}
                          className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation ${
                            active
                              ? 'bg-[#D5FF40] text-[#090B0F] shadow-[0_2px_10px_rgba(213,255,64,0.28)]'
                              : 'bg-white/5 text-[#9CA3AF] hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <IconComp className="size-3.5" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible on Mobile, Always Open on Desktop: Size + Output 1K/2K/4K + Model + Reference */}
                <div className={`${showMobileOptions ? 'block' : 'hidden md:block'} space-y-3`}>
                  {/* Spot / Brush Size */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#C0C2B8]">
                        {tool === 'pinpoint' ? 'Pinpoint Radius' : 'Brush Size'}
                      </span>
                      <span className="font-mono text-[#D5FF40] tabular-nums">{brushSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={120}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-[#D5FF40] cursor-pointer"
                    />
                  </div>

                  {/* Model + 1K/2K/4K Output */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-white">Model & Quality</p>
                    <select
                      value={model}
                      onChange={(e) => handleModelChange(e.target.value)}
                      className="w-full bg-[#08090D] border border-white/12 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D5FF40] cursor-pointer font-semibold"
                    >
                      {models.map((m: { id: string; label: string; cost: number }) => {
                        const isFreeGpt = !isPaidPlan && isGpt26ImageModel(m.id) && hasFreeGpt26Trial;
                        const isLocked = !isPaidPlan && !isFreeImageModelAllowed(m.id) && !isFreeGpt;
                        const suffix = isLocked
                          ? 'PRO'
                          : isFreeGpt
                          ? '1 Free'
                          : m.id === NANO_3.id
                          ? `${NANO3_SHORTS[nb3EditSize]}⚡`
                          : `${m.cost}⚡`;
                        return (
                          <option key={m.id} value={m.id} className="bg-[#111114] text-white">
                            {m.label} ({suffix})
                          </option>
                        );
                      })}
                    </select>
                    {model === NANO_3.id && (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        {(['1K', '2K', '4K'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setNb3EditSize(sz)}
                            className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
                              nb3EditSize === sz
                                ? 'bg-[#D5FF40] text-[#090B0F]'
                                : 'bg-white/5 text-[#9CA3AF] hover:text-white hover:bg-white/10'
                            }`}
                          >
                            {sz} · {NANO3_SHORTS[sz]}⚡
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Optional Reference Image */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-white">
                      Texture / Style Reference{' '}
                      <span className="font-normal text-[#7E828E]">(Optional)</span>
                    </p>
                    {refImage ? (
                      <div className="relative rounded-xl overflow-hidden border border-[#D5FF40]/40 bg-black/40">
                        <img src={refImage} alt="Reference" className="w-full max-h-20 object-cover" />
                        <button
                          type="button"
                          onClick={() => setRefImage(null)}
                          aria-label="Remove reference"
                          className="absolute top-1.5 right-1.5 size-6 rounded-md bg-black/80 hover:bg-red-600 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="size-3.5 text-white" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => refInputRef.current?.click()}
                        className="w-full border border-dashed border-white/15 hover:border-[#D5FF40]/50 rounded-xl py-2 flex items-center justify-center gap-2 text-xs text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                      >
                        <Upload className="size-3.5 text-[#D5FF40]" />
                        <span>Upload Reference</span>
                      </button>
                    )}
                    <input
                      ref={refInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleRefUpload}
                    />
                  </div>
                </div>

                {/* Quick 1K / 2K / 4K chips always visible on mobile when settings are collapsed */}
                {!showMobileOptions && model === NANO_3.id && (
                  <div className="md:hidden flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#8E95A8] font-medium flex items-center gap-1">
                      <Sparkles className="size-3 text-[#D5FF40]" />
                      Quality
                    </span>
                    <div className="flex items-center gap-1">
                      {(['1K', '2K', '4K'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setNb3EditSize(sz)}
                          className={`px-2 py-0.5 rounded-md font-bold cursor-pointer touch-manipulation ${
                            nb3EditSize === sz
                              ? 'bg-[#D5FF40] text-[#090B0F]'
                              : 'bg-white/5 text-[#9CA3AF]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200 leading-snug">
                    {errorMsg}
                  </div>
                )}
              </div>

              {/* Sticky Bottom Prompt + Apply CTA */}
              <div className="shrink-0 border-t border-white/10 bg-[#0C0E14] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
                <textarea
                  value={instruction}
                  onChange={(e) => {
                    setInstruction(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Describe the change (e.g. change fabric to matte silk, swap bottle color to emerald)"
                  rows={2}
                  className="w-full bg-[#08090D] border border-white/12 rounded-xl px-3 py-2 text-[16px] sm:text-xs text-white placeholder:text-[#5B6275] outline-none focus:border-[#D5FF40] resize-none"
                />
                <button
                  data-zl-action="generate"
                  type="button"
                  onClick={handleEdit}
                  disabled={isEditing || !instruction.trim()}
                  className={`w-full py-2.5 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-2 touch-manipulation ${
                    isEditing || !instruction.trim()
                      ? 'bg-white/5 text-white/30 cursor-not-allowed'
                      : 'bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#090B0F] cursor-pointer'
                  }`}
                >
                  {isEditing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Applying Retouch…</span>
                    </>
                  ) : (
                    <span>
                      Apply Retouch ({resolvedCost}⚡)
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
