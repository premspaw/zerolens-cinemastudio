import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { getApiUrl } from '../config/apiConfig';

/**
 * Subscribes a gallery/page to the per-user Cloud MCP SSE stream (/api/mcp/live-events)
 * so MCP-initiated image/video/stitch jobs appear live while generating and swap to
 * completed media immediately without requiring a manual page refresh.
 */
export function useMcpLiveEvents(userId, onJobEvent) {
  const handlerRef = useRef(onJobEvent);
  handlerRef.current = onJobEvent;

  useEffect(() => {
    if (!userId || userId === 'anon' || typeof EventSource === 'undefined') return undefined;

    let active = true;
    let eventSource = null;
    let reconnectTimer = null;
    let reconnectDelay = 2000;

    const connect = async () => {
      if (!active) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token || !active) return;

        const streamUrl = getApiUrl(`/api/mcp/live-events?token=${encodeURIComponent(token)}`);
        eventSource = new EventSource(streamUrl);

        eventSource.addEventListener('snapshot', (e) => {
          reconnectDelay = 2000;
          try {
            const data = JSON.parse(e.data);
            if (Array.isArray(data?.jobs)) {
              data.jobs
                .filter((j) => j && (j.loading || j.status === 'generating' || j.eventType === 'processing'))
                .forEach((j) => handlerRef.current?.(j));
            }
          } catch {
            // Ignore malformed SSE snapshot payload
          }
        });

        eventSource.addEventListener('mcp_job', (e) => {
          reconnectDelay = 2000;
          try {
            const job = JSON.parse(e.data);
            if (job) handlerRef.current?.(job);
          } catch {
            // Ignore malformed SSE job payload
          }
        });

        eventSource.onerror = () => {
          try {
            eventSource?.close();
          } catch {
            // Ignore close error
          }
          eventSource = null;
          if (!active) return;
          reconnectTimer = window.setTimeout(() => {
            reconnectDelay = Math.min(reconnectDelay * 1.5, 30000);
            connect();
          }, reconnectDelay);
        };
      } catch {
        // Non-fatal: manual refresh / focus sync still works
      }
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      try {
        eventSource?.close();
      } catch {
        // Ignore close error on unmount
      }
    };
  }, [userId]);
}
