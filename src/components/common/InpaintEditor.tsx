import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, X, Loader2, Pencil, RotateCcw, Eraser } from 'lucide-react';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import { supabase } from '../../lib/supabase';
import { BRUSH_EDIT_MODELS } from './imageLightbox/lightboxConfig';

interface InpaintEditorProps {
  isOpen?: boolean;
  imageUrl: string;
  userId?: string | null;
  onClose: () => void;
  onDone?: (url: string) => void;
  onSave?: (url: string) => void;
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
  isOpen = true,
  imageUrl,
  userId,
  onClose,
  onDone,
  onSave,
}: InpaintEditorProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [tool, setTool] = React.useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = React.useState(36);
  const [instruction, setInstruction] = React.useState('');
  const [model, setModel] = React.useState<string>(BRUSH_EDIT_MODELS[0].id);
  const modelMeta =
    BRUSH_EDIT_MODELS.find((m: { id: string }) => m.id === model) || BRUSH_EDIT_MODELS[0];
  const [isEditing, setIsEditing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');
  const [imgLoaded, setImgLoaded] = React.useState(false);
  const [history, setHistory] = React.useState<string[]>([]);
  const lastPos = React.useRef<{ x: number; y: number } | null>(null);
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

  const saveHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width || !canvas.height) return;
    setHistory((prev) => [...prev.slice(-10), canvas.toDataURL()]);
  };

  const initCanvas = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const w = img.naturalWidth || img.width || 1024;
    const h = img.naturalHeight || img.height || 1024;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setImgLoaded(true);
    setErrorMsg('');
    setHistory([canvas.toDataURL()]);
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
    i.src = prev;
    setHistory((h) => h.slice(0, -1));
  };

  const clearMask = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHistory([canvas.toDataURL()]);
  };

  const getPos = (e: any, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  };

  const draw = (e: any) => {
    if (e.cancelable) e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const pos = getPos(e, canvas);
    const rectWidth = Math.max(1, canvas.getBoundingClientRect().width);
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = 'rgba(213, 255, 64, 0.72)';
    ctx.lineWidth = brushSize * (canvas.width / rectWidth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPos.current?.x ?? pos.x, lastPos.current?.y ?? pos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = pos;
  };

  const startDraw = (e: any) => {
    if (!imgLoaded) return;
    if (e.cancelable) e.preventDefault();
    setErrorMsg('');
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    lastPos.current = getPos(e, canvas);
    draw(e);
  };

  const stopDraw = () => {
    if (isDrawing) {
      setIsDrawing(false);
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

    // 1. Gemini mask: white (255,255,255,255) = edit region, black (0,0,0,255) = preserve region
    const geminiCanvas = document.createElement('canvas');
    geminiCanvas.width = canvas.width;
    geminiCanvas.height = canvas.height;
    const gctx = geminiCanvas.getContext('2d', { willReadFrequently: true })!;
    const gImg = gctx.createImageData(canvas.width, canvas.height);

    // 2. OpenAI RGBA mask: transparent (alpha = 0) = edit region, opaque (alpha = 255) = preserve region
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
      setErrorMsg('Describe what to change in the painted area.');
      return;
    }
    const masks = buildMasks();
    if (!masks || !masks.hasPaintedPixels) {
      setErrorMsg('Brush over the area on the image you want to retouch first.');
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

      const isGoogle = model === 'nano-banana-2';
      const resp = await fetch(getApiUrl('/api/edit-image'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: resolveUrl(imageUrl),
          maskBase64: masks.maskBase64,
          openaiMaskBase64: masks.openaiMaskBase64,
          prompt:
            instruction.trim() +
            (isGoogle && refImage ? ' Reference image provided for style guidance.' : ''),
          referenceImage: refImage || undefined,
          model,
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

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/90 backdrop-blur-md p-3 sm:p-4 font-sans"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          initial={{ scale: 0.96, y: 12 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.96, y: 12 }}
          className="relative w-full max-w-5xl h-[92dvh] md:h-[88dvh] bg-[#0B0D13] border border-white/12 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0F121A] flex-none gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Pencil className="size-4 text-[#D5FF40] shrink-0" />
              <span className="font-bold text-white text-sm shrink-0">Brush Retouch</span>
              <span className="hidden sm:inline text-xs text-[#8E95A8] truncate">
                Paint the area to modify, describe the change, and apply
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Brush Retouch"
              className="size-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="size-4 text-white/80" />
            </button>
          </div>

          <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
            {/* Canvas Area */}
            <div className="flex-1 min-h-[220px] relative overflow-auto flex items-center justify-center bg-[#06080C] p-3">
              {!imgLoaded && !errorMsg && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-[#9CA3AF] pointer-events-none">
                  <Loader2 className="size-4 animate-spin text-[#D5FF40]" />
                  <span>Loading canvas</span>
                </div>
              )}
              <div className="relative inline-block">
                <img
                  ref={imgRef}
                  src={safeImgSrc}
                  alt="Retouch source"
                  onLoad={initCanvas}
                  onError={() =>
                    setErrorMsg('Could not load source image onto the retouch canvas.')
                  }
                  crossOrigin="anonymous"
                  className="block rounded-xl max-w-full max-h-[44dvh] md:max-h-[72dvh] object-contain select-none"
                  draggable={false}
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 rounded-xl touch-none"
                  style={{
                    width: '100%',
                    height: '100%',
                    cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                  }}
                  onMouseDown={startDraw}
                  onMouseMove={(e) => isDrawing && draw(e)}
                  onMouseUp={stopDraw}
                  onMouseLeave={stopDraw}
                  onTouchStart={startDraw}
                  onTouchMove={(e) => isDrawing && draw(e)}
                  onTouchEnd={stopDraw}
                />
              </div>
            </div>

            {/* Right Controls */}
            <div className="w-full md:w-72 max-h-[46dvh] md:max-h-none flex-none border-t md:border-t-0 md:border-l border-white/10 bg-[#0F121A] flex flex-col p-4 gap-3.5 overflow-y-auto custom-scrollbar">
              {/* Tools */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-white">Brush Tool</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTool('brush')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      tool === 'brush'
                        ? 'bg-[#D5FF40] text-[#090B0F]'
                        : 'bg-white/5 text-[#9CA3AF] hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Pencil className="size-3.5" />
                    <span>Brush</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('eraser')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      tool === 'eraser'
                        ? 'bg-white/20 text-white'
                        : 'bg-white/5 text-[#9CA3AF] hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Eraser className="size-3.5" />
                    <span>Erase</span>
                  </button>
                </div>
              </div>

              {/* Brush Size */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#C0C2B8]">Brush Size</span>
                  <span className="font-mono text-[#D5FF40] tabular-nums">{brushSize}px</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={120}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-[#D5FF40] cursor-pointer"
                />
              </div>

              {/* Undo / Clear */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={undo}
                  disabled={history.length < 2}
                  className="py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-[#C0C2B8] hover:text-white hover:bg-white/10 disabled:opacity-35 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={clearMask}
                  className="py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-[#C0C2B8] hover:text-white hover:bg-white/10 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <X className="size-3.5" />
                  <span>Clear Mask</span>
                </button>
              </div>

              {/* Optional Reference Image */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-white">
                  Reference <span className="font-normal text-[#7E828E]">(Optional)</span>
                </p>
                {refImage ? (
                  <div className="relative rounded-xl overflow-hidden border border-[#D5FF40]/40 bg-black/40">
                    <img src={refImage} alt="Reference" className="w-full max-h-24 object-cover" />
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
                    className="w-full border border-dashed border-white/15 hover:border-[#D5FF40]/50 rounded-xl py-2.5 flex items-center justify-center gap-2 text-xs text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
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

              {/* Model */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-white">Model</p>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full bg-[#08090D] border border-white/12 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D5FF40] cursor-pointer font-semibold"
                >
                  {BRUSH_EDIT_MODELS.map((m: { id: string; label: string; cost: number }) => (
                    <option key={m.id} value={m.id} className="bg-[#111114] text-white">
                      {m.label} ({m.cost} cr)
                    </option>
                  ))}
                </select>
              </div>

              {/* Instruction */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-white">What to Change</p>
                <textarea
                  value={instruction}
                  onChange={(e) => {
                    setInstruction(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Describe what to change inside the brushed region"
                  rows={3}
                  className="w-full bg-[#08090D] border border-white/12 rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#5B6275] outline-none focus:border-[#D5FF40] resize-none"
                />
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200 leading-snug">
                  {errorMsg}
                </div>
              )}

              {/* Submit */}
              <button
                type="button"
                onClick={handleEdit}
                disabled={isEditing || !instruction.trim()}
                className={`w-full py-2.5 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-2 ${
                  isEditing || !instruction.trim()
                    ? 'bg-white/5 text-white/30 cursor-not-allowed'
                    : 'bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#090B0F] cursor-pointer'
                }`}
              >
                {isEditing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Applying Retouch</span>
                  </>
                ) : (
                  <span>Apply Retouch ({modelMeta.cost} cr)</span>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
