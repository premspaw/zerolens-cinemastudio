import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, Loader2, Play, RefreshCw, Save, TrendingUp } from 'lucide-react';
import { getApiUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';

const RESOLUTIONS = ['480p', '720p', '1080p'];
const SIM_DURATIONS = [5, 10, 11, 20, 21, 29, 30, 45];

const cardClass = 'p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4';
const labelClass = 'text-[10px] font-mono uppercase tracking-widest text-neutral-500';
const inputClass = 'w-full bg-neutral-950/80 border border-white/[0.08] focus:border-[#D5FF40]/50 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none tabular-nums';

async function adminFetch(path, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token || 'dev_mode_token';
  const response = await fetch(getApiUrl(path), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Admin pricing request failed.');
  return data;
}

/** Render a stored decimal rate without losing precision it was saved with. */
const formatRate = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return String(Number(num.toFixed(6)));
};

/**
 * HappyWan pricing control room.
 *
 * Edits the config persisted under `app_settings.happywan_pricing` — the same object the quote
 * engine reads at request time — so a rate or margin change goes live without a redeploy.
 * The simulator runs the real engine (including the monotonic price-floor guard) against the
 * DRAFT config, so an admin sees provider cost, what the customer pays, and the realized margin
 * before committing.
 */
export default function SettingsHappyWanPricingTab() {
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [simulation, setSimulation] = useState(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetch('/api/admin/pricing/happywan');
      setDraft(JSON.parse(JSON.stringify(data.config)));
    } catch (err) {
      setError(err.message || 'Could not load the pricing configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadConfig(); }, [loadConfig]);

  const modelIds = useMemo(() => (draft?.models ? Object.keys(draft.models) : []), [draft]);

  const patch = (updater) => setDraft((prev) => (prev ? updater(JSON.parse(JSON.stringify(prev))) : prev));

  const setField = (field, value) => patch((next) => { next[field] = value; return next; });

  const setRate = (modelId, resolution, value) => patch((next) => {
    next.models[modelId].apiRatesUsdPerSecond[resolution] = value;
    return next;
  });

  const setMarginTier = (index, field, value) => patch((next) => {
    next.marginTiers[index][field] = value;
    return next;
  });

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await adminFetch('/api/admin/pricing/happywan', {
        method: 'PUT',
        body: JSON.stringify({ config: draft }),
      });
      setDraft(JSON.parse(JSON.stringify(data.config)));
      setNotice('Pricing saved. Every new HappyWan quote now uses these values.');
    } catch (err) {
      setError(err.message || 'Could not save the pricing configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleSimulate = async () => {
    if (!draft) return;
    setSimulating(true);
    setError(null);
    try {
      const data = await adminFetch('/api/admin/pricing/happywan/simulate', {
        method: 'POST',
        body: JSON.stringify({ config: draft, durations: SIM_DURATIONS }),
      });
      setSimulation(data);
    } catch (err) {
      setError(err.message || 'The simulation could not be run.');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-xs text-neutral-400">
        <Loader2 className="size-4 animate-spin" /> Loading pricing configuration…
      </div>
    );
  }

  if (!draft) {
    return (
      <div className={cardClass}>
        <p className="text-xs text-rose-400 flex items-center gap-2">
          <AlertTriangle className="size-4" /> {error || 'Pricing configuration unavailable.'}
        </p>
        <button type="button" onClick={loadConfig} className="px-3 py-1.5 rounded-lg bg-[#D5FF40] text-black text-xs font-bold cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  const failingMonotonic = (simulation?.monotonic || []).filter((entry) => entry && entry.ok === false);

  return (
    <div className="space-y-4 font-['Poppins',sans-serif]">
      {/* Header */}
      <div className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div>
            <span className="text-[9px] sm:text-[10px] font-mono text-[#D5FF40] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30">
              Live · no redeploy
            </span>
            <h3 className="mt-1.5 text-base sm:text-xl font-black uppercase text-white tracking-tight flex items-center gap-2">
              <Coins className="size-4 text-[#D5FF40]" /> HappyWan Pricing
            </h3>
            <p className="text-[11px] text-neutral-500 mt-1">
              Provider rates, fixed USD→INR conversion, duration margin tiers and promotions.
              These values drive every HappyWan Standard / Prime quote on the platform.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={loadConfig} className="px-3 py-1.5 rounded-lg border border-white/[0.12] text-neutral-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <RefreshCw className="size-3.5" /> Reload
            </button>
            <button type="button" onClick={handleSave} disabled={saving} className="px-3 py-1.5 rounded-lg bg-[#D5FF40] text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save
            </button>
          </div>
        </div>

        {error && <p className="text-[11px] text-rose-400 flex items-center gap-1.5"><AlertTriangle className="size-3.5" />{error}</p>}
        {notice && <p className="text-[11px] text-emerald-400 flex items-center gap-1.5"><CheckCircle2 className="size-3.5" />{notice}</p>}

        {/* Global knobs */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <div className={labelClass}>USD → INR (fixed)</div>
            <input type="number" step="0.01" value={draft.usdToInr} onChange={(e) => setField('usdToInr', Number(e.target.value))} className={inputClass} />
            <div className="flex gap-1.5 mt-1.5">
              {[92, 95].map((rate) => (
                <button key={rate} type="button" onClick={() => setField('usdToInr', rate)} className="px-2 py-0.5 rounded-md border border-white/[0.12] text-[10px] text-neutral-300 hover:text-[#D5FF40] cursor-pointer">
                  ₹{rate}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className={labelClass}>₹ per credit (realized)</div>
            <input type="number" step="0.0001" value={draft.creditRealizedValueInr} onChange={(e) => setField('creditRealizedValueInr', Number(e.target.value))} className={inputClass} />
            <p className="text-[9px] text-neutral-600 mt-1">Deepest pack discount — protects margin.</p>
          </div>
          <div>
            <div className={labelClass}>Infrastructure fee %</div>
            <input type="number" step="0.1" value={draft.infrastructureFeePct} onChange={(e) => setField('infrastructureFeePct', Number(e.target.value))} className={inputClass} />
          </div>
          <div>
            <div className={labelClass}>Payment fee %</div>
            <input type="number" step="0.1" value={draft.paymentFeePct} onChange={(e) => setField('paymentFeePct', Number(e.target.value))} className={inputClass} />
          </div>
        </div>
      </div>

      {/* Margin tiers */}
      <div className={cardClass}>
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-widest text-white flex items-center gap-2">
            <TrendingUp className="size-3.5 text-[#D5FF40]" /> Duration Margin Tiers
          </h4>
          <span className="text-[10px] text-neutral-500">Applies to both models · output duration only</span>
        </div>
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-2 text-[9px] font-mono uppercase tracking-widest text-neutral-600">
            <span>From (s)</span><span>To (s)</span><span>Margin %</span><span>Floor</span>
          </div>
          {draft.marginTiers.map((tier, index) => (
            <div key={`tier_${index}`} className="grid grid-cols-4 gap-2 items-center">
              <input type="number" value={tier.minSeconds} onChange={(e) => setMarginTier(index, 'minSeconds', Number(e.target.value))} className={inputClass} />
              <input type="number" value={tier.maxSeconds} onChange={(e) => setMarginTier(index, 'maxSeconds', Number(e.target.value))} className={inputClass} />
              <input type="number" step="0.1" value={tier.marginPct} onChange={(e) => setMarginTier(index, 'marginPct', Number(e.target.value))} className={inputClass} />
              <span className="text-[10px] text-neutral-600">monotonic guard</span>
            </div>
          ))}
        </div>
        <p className="text-[10px] leading-snug text-neutral-500">
          Price is cost ÷ (1 − margin). A longer clip can never cost less than a shorter one — the
          engine keeps a floor derived from the previous tiers.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] px-3 py-2">
          <div>
            <div className={labelClass}>Motion Control margin % (flat)</div>
            <p className="text-[9px] text-neutral-600 mt-0.5">
              Video-to-video shots ignore the tiers above — every duration bills at this single margin.
            </p>
          </div>
          <div className="w-24">
            <input
              type="number"
              step="0.1"
              min="0"
              max="95"
              value={draft.motionControlMarginPct ?? 30}
              onChange={(e) => setField('motionControlMarginPct', Number(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Per-model rates */}
      <div className={cardClass}>
        <h4 className="text-xs font-black uppercase tracking-widest text-white">Model Rates (USD / second)</h4>
        <div className="space-y-3">
          {modelIds.map((modelId) => {
            const model = draft.models[modelId];
            return (
              <div key={modelId} className="rounded-xl border border-white/[0.08] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{model.label || modelId}</span>
                    <span className="text-[9px] font-mono text-neutral-600">{modelId}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[10px] text-neutral-400 cursor-pointer">
                      <input type="checkbox" checked={Boolean(model.enabled)} onChange={(e) => patch((next) => { next.models[modelId].enabled = e.target.checked; return next; })} className="accent-[#D5FF40]" />
                      Available
                    </label>
                    <label className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                      Promo %
                      <input type="number" step="0.1" value={model.promoDiscountPct || 0} onChange={(e) => patch((next) => { next.models[modelId].promoDiscountPct = Number(e.target.value); return next; })} className="w-16 bg-neutral-950/80 border border-white/[0.08] rounded-md px-1.5 py-1 text-[10px] text-white outline-none tabular-nums" />
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {RESOLUTIONS.map((resolution) => (
                    <div key={`${modelId}_${resolution}`}>
                      <div className={labelClass}>{resolution}</div>
                      <input
                        type="number"
                        step="0.0001"
                        value={formatRate(model.apiRatesUsdPerSecond?.[resolution])}
                        onChange={(e) => setRate(modelId, resolution, Number(e.target.value))}
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
                <p className="text-[9px] text-neutral-600">
                  Reference video seconds bill at the same rate as the selected output resolution.
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simulator */}
      <div className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-widest text-white flex items-center gap-2">
              <Play className="size-3.5 text-[#D5FF40]" /> Pricing Simulator
            </h4>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Runs the real engine on the values above — nothing is saved.
            </p>
          </div>
          <button type="button" onClick={handleSimulate} disabled={simulating} className="px-3 py-1.5 rounded-lg border border-[#D5FF40]/40 text-[#D5FF40] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {simulating ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Run simulation
          </button>
        </div>

        {simulation && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[10px] tabular-nums">
                <thead>
                  <tr className="text-left font-mono uppercase tracking-widest text-neutral-600 border-b border-white/[0.08]">
                    <th className="py-1.5 pr-2">Model</th>
                    <th className="py-1.5 pr-2">Res</th>
                    <th className="py-1.5 pr-2">Out</th>
                    <th className="py-1.5 pr-2">API $</th>
                    <th className="py-1.5 pr-2">API ₹</th>
                    <th className="py-1.5 pr-2">Sell ₹</th>
                    <th className="py-1.5 pr-2">Credits</th>
                    <th className="py-1.5 pr-2">Profit ₹</th>
                    <th className="py-1.5">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {(simulation.rows || []).map((row, index) => (
                    <tr key={`sim_${index}`} className="border-b border-white/[0.04] text-neutral-300">
                      <td className="py-1 pr-2">{row.modelLabel}</td>
                      <td className="py-1 pr-2">{row.resolution}</td>
                      <td className="py-1 pr-2">{row.outputDuration}s</td>
                      <td className="py-1 pr-2">${Number(row.apiCostUsd).toFixed(5)}</td>
                      <td className="py-1 pr-2">₹{Number(row.apiCostInr).toFixed(2)}</td>
                      <td className="py-1 pr-2 text-white">₹{Number(row.sellingPriceInr).toFixed(2)}</td>
                      <td className="py-1 pr-2 text-[#D5FF40]">{row.credits}</td>
                      <td className="py-1 pr-2">₹{Number(row.grossProfitInr).toFixed(2)}</td>
                      <td className="py-1">{Number(row.effectiveMarginPct).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className={`text-[11px] flex items-center gap-1.5 ${failingMonotonic.length ? 'text-rose-400' : 'text-emerald-400'}`}>
              {failingMonotonic.length ? <AlertTriangle className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
              {failingMonotonic.length
                ? `Price inversion detected for ${failingMonotonic.length} model/resolution pair(s).`
                : 'Monotonic check passed — longer durations never cost less.'}
            </p>

            {(simulation.errors || []).length > 0 && (
              <p className="text-[10px] text-amber-400">
                {(simulation.errors || []).length} combination(s) could not be priced — check model availability and resolutions.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
