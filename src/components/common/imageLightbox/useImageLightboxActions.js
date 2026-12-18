import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiUrl } from '../../../config/apiConfig';
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import {
  LIGHTBOX_UPSCALE_MODEL,
  LIGHTBOX_UPSCALE_OPTIONS,
  getReEditModelMeta,
  NANO_3,
  NANO3_EDIT_RESOLUTIONS,
  normalizeLightboxAspect,
  openAISizeForAspect,
  isVideoLightboxItem,
} from './lightboxConfig';

const ACTION_TIMEOUT_MS = 150000;

const UPSCALE_PROMPT = (res) => `REFINE TO ${res}: Upscale this exact image to high resolution.
STRICT RULE: Maintain 100% fidelity to the original subject, face, likeness, pose, outfit, lighting, colours and composition.
DO NOT add, remove or move any objects and do not change the scene. Enhance detail, texture and sharpness only.
Any written text, letters, numbers and labels inside the image must stay identical in wording and be rendered perfectly sharp and legible.`;

const RE_EDIT_PROMPT = (instruction) =>
  `Edit Image 1 with this exact adjustment while keeping everything else in Image 1 (subject face, likeness, pose, outfit, composition, lighting, and background) consistent: ${instruction}`;

/**
 * Server-charged Upscale + Re-edit actions for the shared Image Result Lightbox.
 * Credits are deducted and auto-refunded on failure by /api/generate-image,
 * so the client only checks affordability and refreshes the balance.
 *
 * @param {object} opts
 * @param {string} opts.folder              R2 folder for results (e.g. 'marketing', 'image-chat')
 * @param {string} opts.creditReasonPrefix  Ledger reason prefix (e.g. 'marketing', 'image_chat')
 * @param {(result: object) => void} opts.onResult Called with the new asset when an action succeeds
 */
export function useImageLightboxActions({ folder = 'image-chat', creditReasonPrefix = 'image', onResult } = {}) {
  const showToast = useAppStore((s) => s.showToast);
  const setShowingAuthModal = useAppStore((s) => s.setShowingAuthModal);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const { shorts, canAfford, refresh, isAdmin } = useShorts();

  // url -> { kind, label, startedAt }
  const [busy, setBusy] = useState({});
  const controllersRef = useRef(new Map());
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((c) => {
        try { c.abort(); } catch (_) { /* ignore */ }
      });
      controllers.clear();
    };
  }, []);

  const ensureCredits = useCallback(
    (cost) => {
      if (!ensureSignedInOrRedirect()) return false;
      if (isAdmin || canAfford(null, cost)) return true;
      showToast?.(`Insufficient Coins! You need ${cost}⚡, but have ${shorts}⚡.`, 'error');
      setActiveTab?.('pricing');
      return false;
    },
    [isAdmin, canAfford, shorts, showToast, setActiveTab]
  );

  const runAction = useCallback(
    async ({ item, kind, label, payload, resultMeta }) => {
      const key = item.url;
      if (controllersRef.current.has(key)) {
        showToast?.('This image is already being processed.', 'info');
        return null;
      }
      const controller = new AbortController();
      controllersRef.current.set(key, controller);
      setBusy((prev) => ({ ...prev, [key]: { kind, label, startedAt: Date.now() } }));
      const timeoutId = setTimeout(() => {
        try { controller.abort(); } catch (_) { /* ignore */ }
      }, ACTION_TIMEOUT_MS);

      try {
        const resp = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.status === 401) {
          setShowingAuthModal?.(true);
          throw new Error('Please sign in to continue.');
        }
        if (!resp.ok || !data?.url) {
          throw new Error(data?.error || data?.message || `${label} failed. Please try again.`);
        }
        const result = {
          url: data.url,
          type: 'image',
          kind,
          sourceUrl: item.url,
          sourceItem: item,
          ts: Date.now(),
          ...resultMeta,
        };
        onResultRef.current?.(result);
        showToast?.(`${label} complete!`, 'success');
        return result;
      } catch (err) {
        const aborted = err?.name === 'AbortError';
        showToast?.(
          aborted
            ? `${label} was cancelled or timed out. Credits are refunded automatically.`
            : `${label} failed: ${err?.message || 'Unknown error'}`,
          'error'
        );
        return null;
      } finally {
        clearTimeout(timeoutId);
        controllersRef.current.delete(key);
        setBusy((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        refresh?.();
      }
    },
    [refresh, setShowingAuthModal, showToast]
  );

  const upscale = useCallback(
    async (item, resolution = '2K') => {
      if (!item?.url) return null;
      if (isVideoLightboxItem(item)) {
        showToast?.('Only images can be upscaled.', 'error');
        return null;
      }
      const opt = LIGHTBOX_UPSCALE_OPTIONS.find((o) => o.value === resolution) || LIGHTBOX_UPSCALE_OPTIONS[0];
      if (!ensureCredits(opt.cost)) return null;
      const aspect = normalizeLightboxAspect(item.aspect || item.size);
      const prompt = UPSCALE_PROMPT(opt.value);
      return runAction({
        item,
        kind: 'upscale',
        label: `Upscale to ${opt.value}`,
        payload: {
          model: LIGHTBOX_UPSCALE_MODEL.id,
          prompt,
          aspect_ratio: aspect,
          aspectRatio: aspect,
          quality: opt.value,
          imageSize: opt.value,
          resolution: opt.value,
          image: item.url,
          referenceImages: [item.url],
          upscale: true,
          folder,
          creditReason: `${creditReasonPrefix}_upscale_${opt.value.toLowerCase()}`,
        },
        resultMeta: {
          aspect,
          size: opt.value === '4K' ? '4096' : '2048',
          prompt: item.prompt || '',
          modelLabel: `${LIGHTBOX_UPSCALE_MODEL.label} · ${opt.value}`,
          engine: `${LIGHTBOX_UPSCALE_MODEL.label} (${opt.value})`,
          resolution: opt.value,
          cost: opt.cost,
        },
      });
    },
    [creditReasonPrefix, ensureCredits, folder, runAction, showToast]
  );

  const reEdit = useCallback(
    async (item, instruction, modelId, options = {}) => {
      const text = String(instruction || '').trim();
      if (!item?.url) return null;
      if (!text) {
        showToast?.('Describe the change you want to make.', 'info');
        return null;
      }
      if (isVideoLightboxItem(item)) {
        showToast?.('Only images can be re-edited.', 'error');
        return null;
      }
      const meta = getReEditModelMeta(modelId);
      const isNano3 = meta.id === NANO_3.id;
      const requestedRes = isNano3 && options?.resolution ? String(options.resolution).toUpperCase() : '2K';
      const nb3ResMeta = NANO3_EDIT_RESOLUTIONS.find((r) => r.value === requestedRes) || NANO3_EDIT_RESOLUTIONS[1];
      const costToCheck = isNano3 ? nb3ResMeta.cost : meta.reEditCost;
      if (!ensureCredits(costToCheck)) return null;
      const requestedAspect = isNano3 && options?.aspectRatio && options.aspectRatio !== 'auto'
        ? options.aspectRatio
        : null;
      const aspect = requestedAspect || (isNano3 && item.aspect ? item.aspect : normalizeLightboxAspect(item.aspect || item.size));
      const isNano = meta.id === 'nano-banana-2' || isNano3;
      const nanoQuality = requestedRes === '4K' ? 'high' : requestedRes === '3K' ? '3k' : requestedRes === '1K' ? 'low' : 'medium';
      return runAction({
        item,
        kind: 'reedit',
        label: isNano3 ? `Re-edit (${nb3ResMeta.label})` : 'Re-edit',
        payload: {
          model: meta.id,
          prompt: RE_EDIT_PROMPT(text),
          ...(isNano3
            ? (requestedAspect ? { aspectRatio: requestedAspect, aspect_ratio: requestedAspect } : {})
            : { aspectRatio: aspect, aspect_ratio: aspect }),
          size: openAISizeForAspect(aspect),
          quality: isNano ? nanoQuality : 'auto',
          ...(isNano ? { imageSize: nb3ResMeta.value, resolution: nb3ResMeta.value } : { output_format: 'png' }),
          image: item.url,
          referenceImages: [item.url],
          folder,
          creditReason: `${creditReasonPrefix}_reedit`,
        },
        resultMeta: {
          aspect,
          size: item.size,
          prompt: text,
          modelLabel: isNano3 ? `${meta.label} · ${nb3ResMeta.label}` : meta.label,
          modelId: meta.id,
          engine: meta.label,
          resolution: isNano3 ? nb3ResMeta.value : undefined,
          cost: costToCheck,
        },
      });
    },
    [creditReasonPrefix, ensureCredits, folder, runAction, showToast]
  );

  const cancel = useCallback((url) => {
    const c = controllersRef.current.get(url);
    if (c) {
      try { c.abort(); } catch (_) { /* ignore */ }
    }
  }, []);

  return { busy, upscale, reEdit, cancel, shorts };
}

