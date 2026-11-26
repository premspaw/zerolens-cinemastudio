import { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Check, Upload, X, Sparkles, Copy, Download, Globe, Instagram,
  MapPin, Phone, User, Palette, Fingerprint, Save, Loader2, Wand2
} from 'lucide-react';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import {
  buildBrandPromptVariable,
  downloadBrandIdentityJson,
  normalizeBrandIdentity,
} from '../../lib/brandIdentity';

const SPRING = { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 };

const TONE_PRESETS = [
  'Bold & Cinematic',
  'Minimal & Luxury',
  'Warm & Authentic',
  'Playful & Viral',
  'Editorial & Sharp',
];

const COLOR_PRESETS = [
  { hex: '#C8F135', label: 'Studio Lime' },
  { hex: '#D4AF37', label: 'Gold' },
  { hex: '#38BDF8', label: 'Electric Blue' },
  { hex: '#FF6B35', label: 'Coral' },
  { hex: '#A855F7', label: 'Violet' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#F43F5E', label: 'Rose' },
  { hex: '#F59E0B', label: 'Amber' },
];

function CompactField({ label, done, children, className = '' }) {
  return (
    <div
      className={`rounded-xl border p-2.5 bg-gradient-to-b from-[#161A26] via-[#11141E] to-[#0C0E16] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_6px_16px_rgba(0,0,0,0.4)] transition-colors ${
        done ? 'border-[#c8f135]/40' : 'border-white/[0.09]'
      } ${className}`}
    >
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-neutral-300 truncate">
          {label}
        </span>
        <span
          className={`size-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
            done
              ? 'border-[#c8f135] bg-[#c8f135] text-black'
              : 'border-white/20 bg-white/[0.03]'
          }`}
        >
          {done && <Check className="size-2.5" strokeWidth={3} />}
        </span>
      </div>
      {children}
    </div>
  );
}

export default function BrandVoicePage() {
  const { userProfile } = useAppStore();
  const fileInputRef = useRef(null);

  const [brandName, setBrandName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoPreview, setLogoPreview] = useState('');
  const [tagline, setTagline] = useState('');
  const [tone, setTone] = useState('');
  const [founderName, setFounderName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [whatTheyDo, setWhatTheyDo] = useState('');
  const [brandColor, setBrandColor] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [website, setWebsite] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [copiedVar, setCopiedVar] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scannedPalette, setScannedPalette] = useState([]);

  const extractPalette = (fileOrBase64) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 30;
        canvas.height = 30;
        ctx.drawImage(img, 0, 0, 30, 30);
        const imgData = ctx.getImageData(0, 0, 30, 30).data;
        const colorsMap = new Map();
        for (let i = 0; i < imgData.length; i += 4) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const a = imgData[i + 3];
          if (a < 128) continue;
          const cr = Math.max(0, Math.min(255, Math.round(r / 24) * 24));
          const cg = Math.max(0, Math.min(255, Math.round(g / 24) * 24));
          const cb = Math.max(0, Math.min(255, Math.round(b / 24) * 24));
          const hex = '#' + ((1 << 24) + (cr << 16) + (cg << 8) + cb).toString(16).slice(1).toUpperCase();
          colorsMap.set(hex, (colorsMap.get(hex) || 0) + 1);
        }
        const sorted = Array.from(colorsMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map((e) => e[0]);
        setScannedPalette(sorted.slice(0, 6));
      } catch {
        // Cross-origin canvas taint safe ignore
      }
    };

    if (typeof fileOrBase64 === 'string') {
      img.src = fileOrBase64;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.readAsDataURL(fileOrBase64);
    }
  };

  useEffect(() => {
    if (!userProfile) return;
    const bv = userProfile.brand_voice || userProfile.metadata?.brand_voice || null;
    if (!bv) return;
    if (bv.brandName) setBrandName(bv.brandName);
    if (bv.logoUrl) {
      setLogoUrl(bv.logoUrl);
      setLogoPreview(bv.logoUrl);
    }
    if (bv.tagline) setTagline(bv.tagline);
    if (bv.tone) setTone(bv.tone);
    if (bv.founderName) setFounderName(bv.founderName);
    if (bv.phoneNumber) setPhoneNumber(bv.phoneNumber);
    if (bv.address) setAddress(bv.address);
    if (bv.whatTheyDo) setWhatTheyDo(bv.whatTheyDo);
    if (bv.brandColor) setBrandColor(bv.brandColor);
    if (bv.instagramHandle) setInstagramHandle(bv.instagramHandle);
    if (bv.website) setWebsite(bv.website);
  }, [userProfile]);

  const doneBrandName = brandName.trim().length > 0;
  const doneLogo = logoUrl.length > 0;
  const doneTagline = tagline.trim().length > 0;
  const doneTone = tone.trim().length > 0;
  const doneFounderName = founderName.trim().length > 0;
  const donePhoneNumber = phoneNumber.trim().length > 0;
  const doneAddress = address.trim().length > 0;
  const doneWhatTheyDo = whatTheyDo.trim().length > 10;
  const doneBrandColor = /^#([0-9A-Fa-f]{6})$/.test(brandColor.trim());
  const doneInstagram = instagramHandle.trim().length > 0;
  const doneWebsite = website.trim().length > 0;

  const activeAccent = doneBrandColor ? brandColor.trim().toUpperCase() : '#C8F135';

  const completedCount = [
    doneBrandName, doneLogo, doneTagline, doneTone, doneFounderName,
    donePhoneNumber, doneAddress, doneWhatTheyDo, doneBrandColor, doneInstagram, doneWebsite
  ].filter(Boolean).length;
  const progress = Math.round((completedCount / 11) * 100);

  const liveBrand = useMemo(
    () =>
      normalizeBrandIdentity({
        brandName,
        tagline,
        logoUrl,
        brandColor,
        whatTheyDo,
        tone,
        founderName,
        phoneNumber,
        address,
        instagramHandle,
        website,
      }),
    [brandName, tagline, logoUrl, brandColor, whatTheyDo, tone, founderName, phoneNumber, address, instagramHandle, website]
  );

  const promptVariable = useMemo(() => buildBrandPromptVariable(liveBrand), [liveBrand]);

  const handleExtractFromWebsite = async () => {
    const targetUrl = website.trim();
    if (!targetUrl) {
      useAppStore.getState().showToast?.('Enter a website URL first (e.g. zerolens.in)', 'info');
      return;
    }
    setExtracting(true);
    try {
      const resp = await fetch(getApiUrl('/api/brand/extract'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Could not extract brand info from website.');
      }
      const b = data.brand || {};
      if (b.brandName) setBrandName(b.brandName);
      if (b.tagline) setTagline(b.tagline);
      if (b.whatTheyDo) setWhatTheyDo(b.whatTheyDo);
      if (b.tone) setTone(b.tone);
      if (b.website) setWebsite(b.website);
      if (b.brandColor) setBrandColor(b.brandColor);
      if (b.instagramHandle) setInstagramHandle(b.instagramHandle);
      if (b.logoUrl) {
        setLogoUrl(b.logoUrl);
        setLogoPreview(b.logoUrl);
      }
      useAppStore.getState().showToast?.(`Extracted brand details from ${b.brandName || targetUrl}!`, 'success');
    } catch (err) {
      useAppStore.getState().showToast?.(err?.message || 'Website extraction failed.', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise((res, rej) => {
        reader.onload = (ev) => res(ev.target.result);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
      setLogoPreview(base64);
      extractPalette(file);
      const resp = await fetch(getApiUrl('/api/upload-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: base64, type: 'image', userId: userProfile?.id }),
      });
      const data = await resp.json();
      if (data.url) setLogoUrl(data.url);
    } catch (err) {
      console.error('Logo upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!userProfile?.id) return;
    setSaving(true);
    const payload = {
      ...(userProfile.brand_voice || {}),
      brandName,
      logoUrl,
      tagline,
      tone,
      founderName,
      phoneNumber,
      address,
      whatTheyDo,
      brandColor,
      instagramHandle,
      website,
    };
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ brand_voice: payload })
        .eq('id', userProfile.id);
      if (error) throw error;
      useAppStore.getState().setUserProfile({
        ...userProfile,
        brand_voice: payload,
        metadata: { ...(userProfile.metadata || {}), brand_voice: payload },
      });
      setSaved(true);
      useAppStore.getState().showToast?.('Brand Identity saved & ready as variable!', 'success');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Save failed:', err);
      useAppStore.getState().showToast?.(`Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyVariable = async () => {
    if (!promptVariable) return;
    try {
      await navigator.clipboard.writeText(promptVariable);
      setCopiedVar(true);
      useAppStore.getState().showToast?.('Brand prompt variable copied!', 'success');
      setTimeout(() => setCopiedVar(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const inputClass =
    'w-full bg-[#090B11] border border-white/[0.1] focus:border-[#c8f135]/60 rounded-lg px-2.5 py-1.5 text-[16px] sm:text-xs text-white placeholder-neutral-500 outline-none shadow-[inset_0_2px_5px_rgba(0,0,0,0.6)] transition-colors';

  return (
    <div className="relative min-h-full lg:h-[calc(100vh-56px)] lg:overflow-hidden w-full bg-[#07080D] text-white font-sans flex flex-col">
      {/* 3D Perspective Studio Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[720px] h-[340px] rounded-full blur-[130px] opacity-[0.15] transition-colors duration-700"
          style={{ backgroundColor: activeAccent }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-[40vh] opacity-25"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            transform: 'perspective(680px) rotateX(62deg)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)',
          }}
        />
      </div>

      {/* Single-Screen Desktop Cockpit Container */}
      <div className="relative z-10 max-w-[1380px] w-full mx-auto flex-1 min-h-0 flex flex-col px-4 sm:px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:pb-4 gap-3">
        {/* TOP HEADER BAR — Big White Title + Progress + Save */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-2xl bg-gradient-to-b from-[#252D14] to-[#13170B] border border-[#c8f135]/45 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_rgba(200,241,53,0.16)] shrink-0">
              <Fingerprint className="size-5 text-[#d9ff52]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-none truncate">
                Define your brand DNA.
              </h1>
              <p className="text-[11px] sm:text-xs text-neutral-400 mt-1 truncate">
                Paste your website to auto-extract or customize your live{' '}
                <span className="font-mono text-[#e6ff70]">BRAND_IDENTITY</span> variable.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block px-3 py-1.5 rounded-xl border border-white/[0.1] bg-[#10131C] min-w-[140px]">
              <div className="flex items-center justify-between text-[9.5px] font-mono font-bold uppercase text-neutral-400 mb-1">
                <span>Strength</span>
                <span className="text-[#e6ff70] tabular-nums">{progress}%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-black/70 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progress}%`, backgroundColor: activeAccent }}
                />
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={handleSave}
              disabled={saving || !doneBrandName}
              className={`h-10 px-5 rounded-xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer w-full sm:w-auto ${
                doneBrandName
                  ? 'bg-gradient-to-b from-[#dcff57] to-[#b2db1d] text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_rgba(200,241,53,0.28)]'
                  : 'bg-white/[0.06] border border-white/10 text-neutral-500 cursor-not-allowed'
              }`}
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : saved ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : (
                <Save className="size-3.5" />
              )}
              <span>{saved ? 'Saved!' : saving ? 'Saving...' : 'Save Brand'}</span>
            </motion.button>
          </div>
        </div>

        {/* MAIN 12-COL ONE-PAGE GRID (ZERO SCROLL ON DESKTOP) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1 min-h-0">
          {/* LEFT 7 COLS: WEBSITE EXTRACTOR + COMPACT 3D FORM COCKPIT */}
          <div className="lg:col-span-7 flex flex-col gap-2.5 min-h-0">
            {/* Smart Website Auto-Extract Bar */}
            <div className="rounded-2xl border border-[#c8f135]/30 bg-gradient-to-r from-[#1A2013] via-[#131722] to-[#11141E] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_rgba(0,0,0,0.45)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <div className="relative flex-1 min-w-0">
                <Globe className="size-3.5 text-[#c8f135] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleExtractFromWebsite();
                    }
                  }}
                  placeholder="Enter your website URL (e.g. zerolens.in) to auto-extract brand data..."
                  className="w-full h-9 bg-[#090B11] border border-white/[0.12] focus:border-[#c8f135]/65 rounded-xl pl-8 pr-3 text-[16px] sm:text-xs text-white placeholder-neutral-400 outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]"
                />
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING}
                onClick={handleExtractFromWebsite}
                disabled={extracting || !website.trim()}
                className="h-9 px-4 rounded-xl bg-gradient-to-b from-[#dcff57] to-[#b2db1d] text-[#090B0E] font-extrabold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(200,241,53,0.25)] disabled:opacity-40 cursor-pointer shrink-0 whitespace-nowrap"
              >
                {extracting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Scanning...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="size-3.5" />
                    <span>Extract Brand</span>
                  </>
                )}
              </motion.button>
            </div>

            {/* Row 1: Brand Name + Tagline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
              <CompactField label="Brand Name" done={doneBrandName}>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. ZeroLens"
                  className={inputClass}
                />
              </CompactField>
              <CompactField label="Tagline" done={doneTagline}>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Direct without a camera"
                  className={inputClass}
                />
              </CompactField>
            </div>

            {/* Row 2: What You Do (flex-1 so it fills neatly) */}
            <CompactField label="What Your Brand Does" done={doneWhatTheyDo} className="shrink-0">
              <textarea
                value={whatTheyDo}
                onChange={(e) => setWhatTheyDo(e.target.value)}
                placeholder="Paste your website above to auto-fill, or describe your product & audience in 1–2 sentences..."
                rows={2}
                className={`${inputClass} resize-none leading-relaxed`}
              />
            </CompactField>

            {/* Row 3: Brand Voice & Tone */}
            <CompactField label="Voice & Tone" done={doneTone} className="shrink-0">
              <div className="flex flex-wrap gap-1.5">
                {TONE_PRESETS.map((preset) => {
                  const active = tone === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTone(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition active:scale-95 cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-[#2A3318] to-[#141A0C] text-[#e6ff70] border-[#c8f135]/60'
                          : 'bg-[#090B11] border-white/[0.1] text-neutral-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </CompactField>

            {/* Row 4: Logo + Brand Color */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
              <CompactField label="Brand Logo" done={doneLogo}>
                <div className="flex items-center gap-2.5">
                  {logoPreview ? (
                    <div className="relative size-11 rounded-lg overflow-hidden border border-white/15 shrink-0 bg-[#090B11]">
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-1" />
                      <button
                        type="button"
                        onClick={() => {
                          setLogoUrl('');
                          setLogoPreview('');
                        }}
                        aria-label="Remove logo"
                        className="absolute top-0.5 right-0.5 size-3.5 rounded-full bg-black/80 hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                      >
                        <X className="size-2 text-white" />
                      </button>
                    </div>
                  ) : (
                    <div className="size-11 rounded-lg border border-dashed border-white/20 flex items-center justify-center shrink-0 bg-[#090B11]">
                      <Upload className="size-4 text-neutral-500" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex-1 h-9 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#1E2230] to-[#11141D] hover:border-[#c8f135]/60 text-[11px] font-bold text-neutral-200 hover:text-[#e6ff70] transition active:scale-95 cursor-pointer"
                  >
                    {uploading ? 'Uploading...' : logoPreview ? 'Change Logo' : 'Upload Logo'}
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </div>
              </CompactField>

              <CompactField label="Primary Color" done={doneBrandColor}>
                <div className="flex items-center gap-1.5 mb-2">
                  <div
                    className="size-7 rounded-lg border border-white/15 shrink-0"
                    style={{ backgroundColor: doneBrandColor ? brandColor : '#161924' }}
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    placeholder="#C8F135"
                    className={`${inputClass} font-mono py-1`}
                  />
                  <label className="h-7 px-2 rounded-lg border border-white/[0.12] bg-[#141824] hover:border-[#c8f135]/50 text-[10px] font-bold text-neutral-300 hover:text-white cursor-pointer flex items-center gap-1 shrink-0">
                    <Palette className="size-3 text-[#c8f135]" />
                    <span>Scan</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) extractPalette(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(scannedPalette.length > 0 ? scannedPalette.map((hex) => ({ hex, label: hex })) : COLOR_PRESETS).map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setBrandColor(c.hex)}
                      className={`size-5 rounded-full border transition cursor-pointer ${
                        brandColor.toUpperCase() === c.hex ? 'border-white scale-110 ring-2 ring-[#c8f135]' : 'border-white/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                </div>
              </CompactField>
            </div>

            {/* Row 5: Instagram + Founder + Phone + Location (4-col compact row on desktop) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
              <CompactField label="Instagram" done={doneInstagram}>
                <div className="relative">
                  <Instagram className="size-3 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@brand"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </CompactField>

              <CompactField label="Founder" done={doneFounderName}>
                <div className="relative">
                  <User className="size-3 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    placeholder="Name"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </CompactField>

              <CompactField label="Phone" done={donePhoneNumber}>
                <div className="relative">
                  <Phone className="size-3 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91 ..."
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </CompactField>

              <CompactField label="Location" done={doneAddress}>
                <div className="relative">
                  <MapPin className="size-3 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="City"
                    className={`${inputClass} pl-7`}
                  />
                </div>
              </CompactField>
            </div>
          </div>

          {/* RIGHT 5 COLS: LIVE 3D BRAND PASS + REUSABLE BRAND VARIABLE (FITS IN SINGLE SCREEN) */}
          <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
            {/* Live Interactive 3D Brand Pass Card */}
            <motion.div
              whileHover={{ y: -3, rotateX: 2, rotateY: -2 }}
              transition={SPRING}
              className="relative rounded-2xl overflow-hidden border border-white/[0.14] bg-gradient-to-br from-[#1C2130] via-[#11141E] to-[#090B11] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.7)] shrink-0"
            >
              <div
                className="pointer-events-none absolute -top-14 -right-14 size-44 rounded-full blur-3xl opacity-25 transition-colors duration-500"
                style={{ backgroundColor: activeAccent }}
              />
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

              <div className="relative z-10 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="size-12 rounded-2xl border border-white/15 bg-[#0A0C12] flex items-center justify-center overflow-hidden shrink-0"
                      style={{ boxShadow: `0 6px 20px ${activeAccent}22` }}
                    >
                      {logoPreview ? (
                        <img src={logoPreview} alt="Brand Logo" className="w-full h-full object-contain p-1.5" />
                      ) : (
                        <Fingerprint className="size-6 text-neutral-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-lg font-black tracking-tight text-white truncate">
                        {brandName.trim() || 'Your Brand Name'}
                      </div>
                      <div className="text-[11px] text-neutral-300 truncate mt-0.5">
                        {tagline.trim() || 'Your signature brand tagline'}
                      </div>
                    </div>
                  </div>
                  <div
                    className="size-5 rounded-full border-2 border-white/25 shrink-0"
                    style={{ backgroundColor: activeAccent }}
                    title={activeAccent}
                  />
                </div>

                <p className="text-[11.5px] text-neutral-300 leading-relaxed bg-black/35 border border-white/[0.07] rounded-xl p-3 line-clamp-3">
                  {whatTheyDo.trim() || 'Paste your website URL on the left to automatically extract what your brand does, its logo, tagline, and voice.'}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {tone && (
                    <span
                      className="px-2 py-0.5 rounded-full font-bold border"
                      style={{
                        color: activeAccent,
                        borderColor: `${activeAccent}55`,
                        backgroundColor: `${activeAccent}15`,
                      }}
                    >
                      {tone}
                    </span>
                  )}
                  {instagramHandle && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-neutral-200 font-mono">
                      <Instagram className="size-2.5 text-neutral-400" />
                      {instagramHandle}
                    </span>
                  )}
                  {website && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-neutral-200 font-mono max-w-[160px] truncate">
                      <Globe className="size-2.5 text-neutral-400 shrink-0" />
                      <span className="truncate">{website.replace(/^https?:\/\//, '')}</span>
                    </span>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Reusable Brand Identity Variable Card (fills remaining height cleanly) */}
            <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#141824] to-[#0B0D14] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_12px_30px_rgba(0,0,0,0.5)] gap-2.5">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="size-3.5 text-[#c8f135] shrink-0" />
                  <span className="text-xs font-bold text-white truncate">
                    Brand Identity Variable
                  </span>
                </div>
                <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                  brandIdentity.js
                </span>
              </div>

              <pre className="flex-1 min-h-[100px] overflow-auto custom-scrollbar rounded-xl bg-[#07090E] border border-white/[0.08] p-3 text-[10.5px] font-mono text-neutral-300 leading-relaxed whitespace-pre-wrap select-all">
                {promptVariable || '[BRAND_IDENTITY]\nPaste your website or fill your brand details to generate a reusable prompt variable.\n[/BRAND_IDENTITY]'}
              </pre>

              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyVariable}
                  disabled={!promptVariable}
                  className="h-9 rounded-xl border border-white/[0.12] bg-gradient-to-b from-[#1F2433] to-[#12151F] hover:border-[#c8f135]/60 text-xs font-bold text-white hover:text-[#e6ff70] flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  {copiedVar ? <Check className="size-3.5 text-[#c8f135]" /> : <Copy className="size-3.5" />}
                  <span>{copiedVar ? 'Copied' : 'Copy Variable'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadBrandIdentityJson(liveBrand)}
                  disabled={!liveBrand.isConfigured}
                  className="h-9 rounded-xl border border-white/[0.12] bg-gradient-to-b from-[#1F2433] to-[#12151F] hover:border-cyan-400/60 text-xs font-bold text-white hover:text-cyan-200 flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <Download className="size-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
