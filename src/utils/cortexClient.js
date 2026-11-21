// Lightweight, non-blocking client helper to report real user quality outcomes
// (downloaded, saved_to_gallery, regenerated, deleted, liked) to ZeroLens Cortex.
import { getApiUrl } from '../config/apiConfig';
import { supabase } from '../lib/supabase';

export async function reportCortexSignal({
  pipeline = 'studio',
  runId = '',
  signal = '',
  templateId = 'default',
  reason = '',
  metadata = {},
} = {}) {
  if (!signal) return;
  try {
    const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
    const headers = {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
    await fetch(getApiUrl('/api/cortex/signal'), {
      method: 'POST',
      headers,
      keepalive: true,
      body: JSON.stringify({
        pipeline,
        runId: String(runId || '').slice(0, 80),
        signal,
        templateId: String(templateId || 'default').slice(0, 60),
        reason: String(reason || '').slice(0, 400),
        metadata,
      }),
    });
  } catch {
    // Telemetry must never interrupt user actions
  }
}

