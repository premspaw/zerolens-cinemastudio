import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  Camera,
  Check,
  Download,
  Film,
  Layers,
  Loader2,
  Plus,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { cn } from '../../lib/utils';

const ROOM_TYPES = ['living', 'kitchen', 'bedroom', 'dining', 'bathroom', 'balcony', 'foyer', 'study'];

export const DEFAULT_3D_ROOMS = [
  { id: 'living_1', name: 'Living Room', type: 'living', x: 0, y: 0, width: 16, length: 12 },
  { id: 'kitchen_2', name: 'Kitchen', type: 'kitchen', x: 16, y: 0, width: 10, length: 10 },
  { id: 'master_3', name: 'Master Bedroom', type: 'bedroom', x: 0, y: 12, width: 14, length: 12 },
  { id: 'balcony_4', name: 'Balcony', type: 'balcony', x: 14, y: 12, width: 12, length: 6 },
];

export function Floorplan3DSidebar({
  references = [],
  rooms = DEFAULT_3D_ROOMS,
  onRoomsChange,
  units = 'ft',
  onUnitsChange,
  wallHeight = 10,
  onWallHeightChange,
  style = 'Minimalist Indian',
  isExtracting = false,
  isBuilding = false,
  model3d = null,
  disabled = false,
  onExtractLayout,
  onUploadClick,
  onAdd3dRendersToFilm,
  onRebuild3d,
}) {
  const hasRefs = references.length > 0;
  const [roomsModalOpen, setRoomsModalOpen] = useState(false);

  useEffect(() => {
    if (!roomsModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setRoomsModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [roomsModalOpen]);

  const updateRoom = (index, field, value) => {
    const next = rooms.map((room, idx) => (
      idx === index
        ? { ...room, [field]: ['x', 'y', 'width', 'length'].includes(field) ? Number(value) || 0 : value }
        : room
    ));
    onRoomsChange?.(next);
  };

  const addRoom = () => {
    const maxX = rooms.reduce((acc, r) => Math.max(acc, (Number(r.x) || 0) + (Number(r.width) || 0)), 0);
    onRoomsChange?.([
      ...rooms,
      {
        id: `room_${Date.now()}`,
        name: `Room ${rooms.length + 1}`,
        type: 'bedroom',
        x: Math.round(maxX),
        y: 0,
        width: units === 'm' ? 3.6 : 12,
        length: units === 'm' ? 3.4 : 11,
      },
    ]);
  };

  const removeRoom = (index) => {
    if (rooms.length <= 1) return;
    onRoomsChange?.(rooms.filter((_, idx) => idx !== index));
  };

  return (
    <section aria-label="Sculta 3D Floor Plan Builder" className="space-y-2.5">
      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Box className="size-3.5 text-[#D5FF40]" aria-hidden="true" />
            <span>3D Home Preview</span>
          </h2>
          <button
            type="button"
            disabled={!hasRefs || isExtracting || isBuilding || disabled}
            onClick={() => void onExtractLayout?.()}
            className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-2.5 text-[11px] font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isExtracting ? (
              <>
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                <span>Reading Plan…</span>
              </>
            ) : (
              <>
                <ScanLine className="size-3" aria-hidden="true" />
                <span>Re-Read Plan</span>
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-white/60">
          Your 3D home preview in <strong className="text-white/85">{style}</strong> style will be ready here. Orbit every room and turn it into a video when you’re happy with the layout.
        </p>

        {!hasRefs ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onUploadClick?.()}
            className="w-full rounded-xl border border-dashed border-[#D5FF40]/45 bg-[#D5FF40]/10 px-2.5 py-2.5 text-center text-[11px] font-semibold text-[#e6ff70] hover:bg-[#D5FF40]/20 transition-colors cursor-pointer"
          >
            + Upload 2D Floor Plan (JPG, PNG, PDF)
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 p-1.5">
            <img
              src={references[0].previewUrl || references[0].url}
              alt={references[0].name || 'Floor plan'}
              className="size-10 shrink-0 rounded-lg object-cover border border-white/10"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-white">{references[0].name || 'Uploaded Floor Plan'}</div>
              <div className="text-[10px] text-emerald-300">Uploaded · Ready for 3D preview</div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-medium text-white/65">Units</span>
            <select
              value={units}
              disabled={isBuilding || disabled}
              onChange={(e) => onUnitsChange?.(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-neutral-950/90 px-2.5 py-1.5 text-xs text-white focus:border-[#D5FF40]/60 focus:outline-none"
            >
              <option value="ft">Feet (ft)</option>
              <option value="m">Meters (m)</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-medium text-white/65">Wall Height ({units})</span>
            <input
              type="number"
              step="0.5"
              min={units === 'm' ? 2.2 : 7.5}
              max={units === 'm' ? 5 : 16}
              value={wallHeight}
              disabled={isBuilding || disabled}
              onChange={(e) => onWallHeightChange?.(Number(e.target.value) || (units === 'm' ? 3 : 10))}
              className="w-full rounded-xl border border-white/12 bg-neutral-950/90 px-2.5 py-1.5 text-xs tabular-nums text-white focus:border-[#D5FF40]/60 focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-2 rounded-xl border border-white/[0.08] bg-neutral-950/75 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold text-white/90">
                Rooms ({rooms.length})
              </span>
              <span className="block text-[10px] text-white/45 truncate">
                Adjust room sizes or add a room
              </span>
            </div>
            <button
              type="button"
              disabled={isBuilding || disabled}
              onClick={() => setRoomsModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black transition-colors cursor-pointer disabled:opacity-45"
            >
              <SlidersHorizontal className="size-3" aria-hidden="true" />
              Edit Rooms
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {rooms.map((room, idx) => (
              <button
                key={room.id || idx}
                type="button"
                disabled={isBuilding || disabled}
                onClick={() => setRoomsModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/50 px-2 py-0.5 text-[10.5px] text-white/80 hover:border-[#D5FF40]/45 hover:text-white transition-colors cursor-pointer"
              >
                <span className="max-w-28 truncate font-medium">{room.name}</span>
                <span className="font-mono text-[9.5px] text-white/45">
                  {room.width}×{room.length}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {roomsModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Rooms and Coordinates"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRoomsModalOpen(false);
          }}
          className="fixed inset-0 z-[400] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0e1118] shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#131722] px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <Box className="size-4 text-[#D5FF40]" aria-hidden="true" />
                  <span>Edit Rooms ({rooms.length})</span>
                </h3>
                <p className="mt-0.5 text-[11px] text-white/55">
                  Adjust room sizes or positions ({units}) and add any missing rooms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomsModalOpen(false)}
                aria-label="Close rooms editor"
                className="grid size-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="custom-scrollbar flex-1 overflow-y-auto p-4 space-y-2.5">
              <div className="hidden sm:grid sm:grid-cols-[1.5fr_1fr_0.75fr_0.75fr_0.75fr_0.75fr_32px] gap-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-white/45">
                <span>Room Name</span>
                <span>Type</span>
                <span>W ({units})</span>
                <span>L ({units})</span>
                <span>X ({units})</span>
                <span>Y ({units})</span>
                <span />
              </div>

              {rooms.map((room, idx) => (
                <div
                  key={room.id || idx}
                  className="grid grid-cols-2 sm:grid-cols-[1.5fr_1fr_0.75fr_0.75fr_0.75fr_0.75fr_32px] items-center gap-2 rounded-2xl border border-white/10 bg-neutral-950/90 p-2.5"
                >
                  <input
                    type="text"
                    value={room.name}
                    disabled={isBuilding || disabled}
                    onChange={(e) => updateRoom(idx, 'name', e.target.value)}
                    placeholder="Room name"
                    className="col-span-2 sm:col-span-1 min-w-0 rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#D5FF40]/60 focus:outline-none"
                  />
                  <select
                    value={room.type || 'living'}
                    disabled={isBuilding || disabled}
                    onChange={(e) => updateRoom(idx, 'type', e.target.value)}
                    className="col-span-2 sm:col-span-1 rounded-xl border border-white/10 bg-black/60 px-2 py-1.5 text-xs text-white/90 focus:border-[#D5FF40]/60 focus:outline-none"
                  >
                    {ROOM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  {[
                    ['W', 'width'],
                    ['L', 'length'],
                    ['X', 'x'],
                    ['Y', 'y'],
                  ].map(([lbl, field]) => (
                    <label key={field} className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/60 px-2 py-1.5">
                      <span className="sm:hidden text-[10px] font-mono text-white/45">{lbl}</span>
                      <input
                        type="number"
                        step="0.5"
                        value={room[field]}
                        disabled={isBuilding || disabled}
                        onChange={(e) => updateRoom(idx, field, e.target.value)}
                        className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                      />
                    </label>
                  ))}
                  <div className="flex justify-end">
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        disabled={isBuilding || disabled}
                        onClick={() => removeRoom(idx)}
                        aria-label={`Remove ${room.name}`}
                        className="grid size-8 place-items-center rounded-xl text-white/45 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#131722] px-5 py-3">
              <button
                type="button"
                disabled={isBuilding || disabled}
                onClick={addRoom}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add Room
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRoomsModalOpen(false)}
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white/85 hover:bg-white/10 cursor-pointer"
                >
                  Done
                </button>
                {onRebuild3d && (
                  <button
                    type="button"
                    disabled={isBuilding || disabled || rooms.length === 0}
                    onClick={() => {
                      setRoomsModalOpen(false);
                      void onRebuild3d();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-2 text-xs font-bold text-black hover:brightness-105 cursor-pointer disabled:opacity-50"
                  >
                    <Box className="size-3.5" aria-hidden="true" />
                    Save &amp; Update 3D
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}

export function Floorplan3DViewport({
  model3d,
  isBuilding = false,
  onCaptureSnapshot,
  onLockToFilm,
  onUseTourAsMotion,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [activeCamera, setActiveCamera] = useState('iso');
  const [loadError, setLoadError] = useState('');
  const [isLoadingMesh, setIsLoadingMesh] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecordingFlythrough, setIsRecordingFlythrough] = useState(false);
  const [flythroughProgress, setFlythroughProgress] = useState('');
  const [flythroughUrl, setFlythroughUrl] = useState('');
  const [flythroughBlob, setFlythroughBlob] = useState(null);
  const [flythroughDuration, setFlythroughDuration] = useState(0);
  const [isUploadingTour, setIsUploadingTour] = useState(false);

  useEffect(() => () => {
    if (flythroughUrl) URL.revokeObjectURL(flythroughUrl);
  }, [flythroughUrl]);

  // Convert Sculta Z-up coordinates to Three.js Y-up coordinates (glTF spec rotates Z-up -> Y-up)
  const scultaToThree = ([x, y, z]) => new THREE.Vector3(x, z, -y);

  const applyCameraPreset = (camSpec) => {
    if (!viewerRef.current || !camSpec) return;
    const { camera, controls } = viewerRef.current;
    const pos = scultaToThree(camSpec.position);
    const tgt = scultaToThree(camSpec.target);
    camera.position.copy(pos);
    controls.target.copy(tgt);
    controls.update();
    setActiveCamera(camSpec.id);
  };

  useEffect(() => {
    const host = containerRef.current;
    if (!host || !model3d?.glbUrl) return undefined;

    setLoadError('');
    setIsLoadingMesh(true);

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 480;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0e14');

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 500);
    camera.position.set(22, 20, 22);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Architectural studio lighting
    const hemi = new THREE.HemisphereLight('#fff8ee', '#1e2436', 1.15);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff5e4', 1.75);
    sun.position.set(28, 42, 24);
    scene.add(sun);
    const fill = new THREE.DirectionalLight('#b9d4ff', 0.65);
    fill.position.set(-24, 18, -18);
    scene.add(fill);

    const grid = new THREE.GridHelper(80, 40, '#2a3318', '#1b1f2a');
    grid.position.y = -0.55;
    scene.add(grid);

    viewerRef.current = { scene, camera, renderer, controls };

    const loader = new GLTFLoader();
    let disposed = false;
    loader.load(
      model3d.glbUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        scene.add(root);

        // Fit camera to bounding box if no preset yet
        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 8);
        camera.position.set(center.x + maxDim * 0.9, center.y + maxDim * 0.85, center.z + maxDim * 0.9);
        controls.target.copy(center);
        controls.update();
        setActiveCamera('iso');
        setIsLoadingMesh(false);
      },
      undefined,
      (err) => {
        if (disposed) return;
        setLoadError(err?.message || 'Could not load 3D GLB model.');
        setIsLoadingMesh(false);
      },
    );

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!host) return;
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      viewerRef.current = null;
    };
  }, [model3d?.glbUrl]);

  const handleCapture = async () => {
    if (!viewerRef.current || isCapturing) return;
    setIsCapturing(true);
    try {
      const { renderer, scene, camera } = viewerRef.current;
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      const camObj = model3d?.cameras?.find((c) => c.id === activeCamera);
      await onCaptureSnapshot?.({
        dataUrl,
        label: camObj?.label || '3D Camera Angle',
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleRecordFlythrough = async () => {
    if (!viewerRef.current || isRecordingFlythrough || !Array.isArray(model3d?.cameras) || !model3d.cameras.length) return;
    const { renderer, camera, controls } = viewerRef.current;
    const canvas = renderer.domElement;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setLoadError('3D video recording is not supported in this browser.');
      return;
    }

    setIsRecordingFlythrough(true);
    setFlythroughProgress('Recording 3D Flythrough…');
    if (flythroughUrl) {
      URL.revokeObjectURL(flythroughUrl);
      setFlythroughUrl('');
    }

    const sourcePath = Array.isArray(model3d?.tourPath) && model3d.tourPath.length > 1
      ? model3d.tourPath
      : [...model3d.cameras, model3d.cameras[0]];

    // Keep total 3D tour <= 13.5 seconds so it always fits MAYA's 15s motion-reference video limit
    const legs = Math.max(1, sourcePath.length - 1);
    const maxTotalMs = 13200;
    const rawTotalMs = sourcePath.slice(1).reduce((sum, c) => sum + (c.travelMs || 2800) + (c.holdMs ?? 700), 0);
    const speedScale = rawTotalMs > maxTotalMs ? (maxTotalMs / rawTotalMs) : 1;

    const waypoints = sourcePath.map((cam) => ({
      id: cam.id,
      label: cam.label,
      pos: scultaToThree(cam.position),
      tgt: scultaToThree(cam.target),
      travelMs: Math.max(900, Math.round((cam.travelMs || 2800) * speedScale)),
      holdMs: Math.round((cam.holdMs ?? 700) * speedScale),
    }));

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const done = new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        resolve({ blob, url: URL.createObjectURL(blob) });
      };
    });

    controls.enabled = false;
    camera.position.copy(waypoints[0].pos);
    controls.target.copy(waypoints[0].tgt);
    camera.lookAt(controls.target);
    const recStart = performance.now();
    recorder.start(200);

    const smoothstep = (t) => t * t * (3 - 2 * t);

    try {
      for (let i = 0; i < legs; i += 1) {
        const from = waypoints[i];
        const to = waypoints[i + 1];
        setActiveCamera(to.id);
        setFlythroughProgress(`${to.label} (${i + 1}/${legs})…`);
        const startTime = performance.now();
        const durationMs = to.travelMs;
        await new Promise((resolve) => {
          const step = () => {
            const raw = Math.min(1, (performance.now() - startTime) / durationMs);
            const t = smoothstep(raw);
            camera.position.lerpVectors(from.pos, to.pos, t);
            controls.target.lerpVectors(from.tgt, to.tgt, t);
            camera.lookAt(controls.target);
            if (raw < 1) requestAnimationFrame(step);
            else resolve();
          };
          requestAnimationFrame(step);
        });
        if (to.holdMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, to.holdMs));
        }
      }
      recorder.stop();
      const recorded = await done;
      const elapsedSec = Math.min(14.5, Math.max(2, Number(((performance.now() - recStart) / 1000).toFixed(1))));
      setFlythroughBlob(recorded.blob);
      setFlythroughDuration(elapsedSec);
      setFlythroughUrl(recorded.url);
    } finally {
      controls.enabled = true;
      setIsRecordingFlythrough(false);
      setFlythroughProgress('');
    }
  };

  if (!model3d) {
    return (
      <div className="mb-5 rounded-3xl border border-white/[0.09] bg-gradient-to-b from-[#141720] to-[#0b0d13] p-6 text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl border border-[#D5FF40]/30 bg-[#D5FF40]/10">
          <Box className="size-6 text-[#D5FF40]" />
        </div>
        <h3 className="text-base font-bold text-white">Your 3D Home Preview</h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-white/60">
          Upload your floor plan and click <strong className="text-[#D5FF40]">Create 3D Home</strong>. Your interactive 3D home will appear right here so you can look inside every room and turn it into a video.
        </p>
        {isBuilding && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-4 py-1.5 text-xs font-semibold text-[#e6ff70]">
            <Loader2 className="size-3.5 animate-spin" />
            Preparing your 3D home…
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mb-5 overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0c0e14] shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#12151e] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5FF40]/35 bg-[#D5FF40]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#e6ff70]">
            <Sparkles className="size-3" />
            3D Ready
          </span>
          <span className="text-xs font-semibold text-white/90">
            {model3d.layout?.property || '3D Floor Plan'} · {model3d.layout?.rooms?.length || 0} rooms ({model3d.style})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRecordingFlythrough || isLoadingMesh}
            onClick={() => void handleRecordFlythrough()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5FF40]/45 bg-[#D5FF40]/12 px-3 py-1.5 text-xs font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black cursor-pointer disabled:opacity-50"
          >
            {isRecordingFlythrough ? <Loader2 className="size-3.5 animate-spin" /> : <Video className="size-3.5" />}
            {isRecordingFlythrough ? (flythroughProgress || 'Recording…') : 'Record 3D Tour'}
          </button>
          <button
            type="button"
            disabled={isCapturing || isRecordingFlythrough}
            onClick={() => void handleCapture()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#D5FF40]/60 hover:text-[#D5FF40] cursor-pointer disabled:opacity-50"
          >
            {isCapturing ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
            Capture Angle
          </button>
          <a
            href={model3d.glbUrl}
            download={`zerolens_3d_home_${model3d.buildId}.glb`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white/85 hover:border-white/35 hover:text-white"
          >
            <Download className="size-3.5" />
            Download 3D
          </a>
          <button
            type="button"
            disabled={isRecordingFlythrough}
            onClick={() => onLockToFilm?.(model3d)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] px-3 py-1.5 text-xs font-bold text-black hover:brightness-105 cursor-pointer disabled:opacity-50"
          >
            <Film className="size-3.5" />
            Make AI Film →
          </button>
        </div>
      </div>

      <div className="relative h-[520px] w-full bg-[#0c0e14]">
        <div ref={containerRef} className="size-full" />
        {(isLoadingMesh || isBuilding) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-xs">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/40 bg-black/80 px-4 py-2 text-xs font-semibold text-[#e6ff70]">
              <Loader2 className="size-4 animate-spin" />
              {isBuilding ? 'Updating your 3D home…' : 'Loading 3D preview…'}
            </div>
          </div>
        )}
        {loadError && (
          <div className="absolute inset-x-4 bottom-4 rounded-xl border border-rose-400/40 bg-rose-950/90 px-3 py-2 text-xs text-rose-200">
            {loadError}
          </div>
        )}
      </div>

      {Array.isArray(model3d.cameras) && model3d.cameras.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.08] bg-[#10131b] px-3 py-2 no-scrollbar">
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wider text-white/45 mr-1">
            Cameras:
          </span>
          {model3d.cameras.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => applyCameraPreset(cam)}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                activeCamera === cam.id
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#e6ff70]'
                  : 'border-white/10 bg-neutral-950 text-white/70 hover:border-white/25 hover:text-white',
              )}
            >
              {cam.label}
            </button>
          ))}
        </div>
      )}
      {flythroughUrl && (
        <div className="border-t border-[#D5FF40]/25 bg-[#10160d] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#e6ff70]">
              Your 3D Tour Video Is Ready ({flythroughDuration}s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={flythroughUrl}
                download={`zerolens_3d_flythrough_${model3d.buildId}.webm`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-white/35"
              >
                <Download className="size-3" />
                Download
              </a>
              {onUseTourAsMotion && flythroughBlob && (
                <button
                  type="button"
                  disabled={isUploadingTour}
                  onClick={async () => {
                    setIsUploadingTour(true);
                    try {
                      await onUseTourAsMotion({ blob: flythroughBlob, durationSec: flythroughDuration, model3d });
                    } finally {
                      setIsUploadingTour(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D5FF40] px-3 py-1.5 text-[11px] font-bold text-black hover:brightness-105 cursor-pointer disabled:opacity-50"
                >
                  {isUploadingTour ? <Loader2 className="size-3 animate-spin" /> : <Film className="size-3" />}
                  {isUploadingTour ? 'Uploading Camera Guide…' : 'Use as Camera Guide for AI Film →'}
                </button>
              )}
            </div>
          </div>
          <video src={flythroughUrl} controls autoPlay loop muted playsInline className="max-h-72 w-full rounded-xl border border-white/10 bg-black" />
        </div>
      )}
    </div>
  );
}
