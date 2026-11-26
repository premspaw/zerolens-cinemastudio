import { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Check, Upload, X, Sparkles, Copy, Download, Globe, Instagram,
  MapPin, Phone, User, Palette, Fingerprint, Save, Loader2
} from 'lucide-react';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import {
  buildBrandPromptVariable,
  downloadBrandIdentityJson,
  normalizeBrandIdentity,
} from '../../lib/brandIdentity';

const SPRING = { type: 'spring', stiffness: 400, damping: 28, mass: 0.7 };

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
  { hex: '#E2E8F0', label: 'Platinum' },
];

function FieldCard({ label, hint, done, children }) {
  return (
    <div
      className={`relative rounded-2xl border p-4 transition-all duration-200 bg-gradient-to-b from-[#161A26] via-[#11141E] to-[#0C0E16] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_10px_24px_rgba(0,0,0,0.45)] ${
        done ? 'border-[#c8f135]/40' : 'border-white/[0.09]'
      }`}
    >
      <div className="flex items-start justify-between mb-2.5 gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-200">
            {label}
          </p>
          {hint && (
            <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">{hint}</p>
          )}
        </div>
        <div
          className={`shrink-0 size-5 rounded-full border flex items-center justify-center transition-all ${
            done
              ? 'border-[#c8f135] bg-[#c8f135] text-black shadow-[0_0_10px_rgba(200,241,53,0.35)]'
              : 'border-white/20 bg-white/[0.04]'
          }`}
        >
          {done && <Check className="size-3" strokeWidth={3} />}
        </div>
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
  const [copiedVar, setCopiedVar] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scannedPalette, setScannedPalette] = useState([]);

  const extractPalette = (fileOrBase64) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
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

      setScannedPalette(sorted.slice(0, 8));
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
  const totalFields = 11;
  const progress = Math.round((completedCount / totalFields) * 100);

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
    'w-full bg-[#090B11] border border-white/[0.1] focus:border-[#c8f135]/60 rounded-xl px-3.5 py-2.5 text-[16px] sm:text-xs text-white placeholder-neutral-500 outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)] transition-colors';

  return (
    <div className="relative min-h-full w-full overflow-x-hidden bg-[#07080D] text-white font-sans">
      {/* 3D Perspective Studio Backdrop (Dynamic Brand-Color Glow + Dot Grid) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[760px] h-[420px] rounded-full blur-[130px] opacity-[0.16] transition-colors duration-700"
          style={{ backgroundColor: activeAccent }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-[45vh] opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255,255,255,0.16) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            transform: 'perspective(680px) rotateX(62deg)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-6 sm:space-y-8">
        {/* BIG BOLD WHITE HERO HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-bold uppercase tracking-[0.16em] text-[#e6ff70]">
              <Fingerprint className="size-3.5 text-[#c8f135]" />
              <span>Brand Identity Vault</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.05]">
              Define your brand DNA.
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-xl">
              Save your logo, palette, story, and voice once — reuse it as a live{' '}
              <code className="px-1.5 py-0.5 rounded bg-white/[0.08] text-[#e6ff70] font-mono text-xs">
                BRAND_IDENTITY
              </code>{' '}
              variable across Marketing, Images, and Video prompts.
            </p>
          </div>

          {/* 3D Progress Pill + Save CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171B26] to-[#0E1119] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_rgba(0,0,0,0.5)] min-w-[190px]">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                <span>Profile Strength</span>
                <span className="text-[#e6ff70] tabular-nums">{progress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/70 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progress}%`, backgroundColor: activeAccent }}
                />
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ y: -1.5, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={handleSave}
              disabled={saving || !doneBrandName}
              className={`h-12 px-6 rounded-2xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
                doneBrandName
                  ? 'bg-gradient-to-b from-[#dcff57] to-[#b2db1d] text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_28px_rgba(200,241,53,0.3)]'
                  : 'bg-white/[0.06] border border-white/10 text-neutral-500 cursor-not-allowed'
              }`}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : saved ? (
                <Check className="size-4" strokeWidth={3} />
              ) : (
                <Save className="size-4" />
              )}
              <span>{saved ? 'Saved!' : saving ? 'Saving...' : 'Save Brand Identity'}</span>
            </motion.button>
          </div>
        </div>

        {/* MAIN 12-COL RESPONSIVE LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* RIGHT (TOP ON MOBILE): LIVE 3D BRAND CARD + REUSABLE VARIABLE EXPORT */}
          <div className="lg:col-span-5 lg:order-2 space-y-4 lg:sticky lg:top-6">
            {/* Live Interactive 3D Brand Pass Card */}
            <motion.div
              whileHover={{ y: -4, rotateX: 2, rotateY: -2 }}
              transition={SPRING}
              className="relative rounded-3xl overflow-hidden border border-white/[0.14] bg-gradient-to-br from-[#1C2130] via-[#11141E] to-[#090B11] p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_24px_60px_rgba(0,0,0,0.75)]"
            >
              {/* Dynamic brand-color ambient orb */}
              <div
                className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full blur-3xl opacity-25 transition-colors duration-500"
                style={{ backgroundColor: activeAccent }}
              />
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

              <div className="relative z-10 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="size-14 rounded-2xl border border-white/15 bg-[#0A0C12] flex items-center justify-center overflow-hidden shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.6)]"
                      style={{ boxShadow: `0 8px 24px ${activeAccent}22` }}
                    >
                      {logoPreview ? (
                        <img src={logoPreview} alt="Brand Logo" className="w-full h-full object-contain p-1.5" />
                      ) : (
                        <Fingerprint className="size-7 text-neutral-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xl font-black tracking-tight text-white truncate">
                        {brandName.trim() || 'Your Brand Name'}
                      </div>
                      <div className="text-xs text-neutral-300 truncate mt-0.5">
                        {tagline.trim() || 'Your signature brand tagline'}
                      </div>
                    </div>
                  </div>
                  <div
                    className="size-6 rounded-full border-2 border-white/25 shrink-0 shadow-md"
                    style={{ backgroundColor: activeAccent }}
                    title={activeAccent}
                  />
                </div>

                <p className="text-xs text-neutral-300 leading-relaxed bg-black/35 border border-white/[0.07] rounded-2xl p-3.5 min-h-[58px]">
                  {whatTheyDo.trim() || 'Describe what your brand builds, sells, or stands for — this powers AI copy, ads, and scripts.'}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  {tone && (
                    <span
                      className="px-2.5 py-1 rounded-full font-bold border"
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
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-neutral-200 font-mono text-[10.5px]">
                      <Instagram className="size-3 text-neutral-400" />
                      {instagramHandle}
                    </span>
                  )}
                  {website && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-neutral-200 font-mono text-[10.5px] max-w-[180px] truncate">
                      <Globe className="size-3 text-neutral-400 shrink-0" />
                      <span className="truncate">{website.replace(/^https?:\/\//, '')}</span>
                    </span>
                  )}
                  {address && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-neutral-300 text-[10.5px]">
                      <MapPin className="size-3 text-neutral-400" />
                      {address}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Reusable Brand Identity Variable Card (Prompt Block + JSON Export) */}
            <div className="rounded-3xl border border-white/[0.1] bg-gradient-to-b from-[#141824] to-[#0B0D14] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_14px_34px_rgba(0,0,0,0.55)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="size-4 text-[#c8f135] shrink-0" />
                  <span className="text-xs font-bold text-white truncate">
                    Brand Identity Variable
                  </span>
                </div>
                <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                  brandIdentity.js
                </span>
              </div>

              <pre className="w-full max-h-40 overflow-auto custom-scrollbar rounded-2xl bg-[#07090E] border border-white/[0.08] p-3 text-[10.5px] font-mono text-neutral-300 leading-relaxed whitespace-pre-wrap select-all">
                {promptVariable || '[BRAND_IDENTITY]\nEnter your brand details to generate a reusable prompt variable.\n[/BRAND_IDENTITY]'}
              </pre>

              <div className="grid grid-cols-2 gap-2">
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

          {/* LEFT: FORM FIELDS */}
          <div className="lg:col-span-7 lg:order-1 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldCard label="Brand Name" hint="Official company or creator name" done={doneBrandName}>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. ZeroLens"
                  className={inputClass}
                />
              </FieldCard>

              <FieldCard label="Tagline" hint="Short signature brand motto" done={doneTagline}>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Direct without a camera"
                  className={inputClass}
                />
              </FieldCard>
            </div>

            <FieldCard label="What You Do" hint="1–2 crisp sentences used by AI for ads, captions & visuals" done={doneWhatTheyDo}>
              <textarea
                value={whatTheyDo}
                onChange={(e) => setWhatTheyDo(e.target.value)}
                placeholder="We create AI-powered cinematic commercials and short-form reels for modern brands..."
                rows={3}
                className={`${inputClass} resize-none leading-relaxed`}
              />
            </FieldCard>

            {/* Brand Tone Selector */}
            <FieldCard label="Brand Voice & Tone" hint="How your brand speaks in scripts & marketing copy" done={doneTone}>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {TONE_PRESETS.map((preset) => {
                  const active = tone === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTone(preset)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition active:scale-95 cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-[#2A3318] to-[#141A0C] text-[#e6ff70] border-[#c8f135]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                          : 'bg-[#0A0C12] border-white/[0.1] text-neutral-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                placeholder="Or type a custom voice tone..."
                className={inputClass}
              />
            </FieldCard>

            {/* Visual DNA: Logo + Color Palette */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldCard label="Brand Logo" hint="PNG or SVG · auto-scans palette" done={doneLogo}>
                <div className="flex items-center gap-3">
                  {logoPreview ? (
                    <div className="relative size-14 rounded-xl overflow-hidden border border-white/15 shrink-0 bg-[#090B11]">
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-1.5" />
                      <button
                        type="button"
                        onClick={() => {
                          setLogoUrl('');
                          setLogoPreview('');
                        }}
                        aria-label="Remove logo"
                        className="absolute top-1 right-1 size-4 rounded-full bg-black/80 hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="size-2.5 text-white" />
                      </button>
                    </div>
                  ) : (
                    <div className="size-14 rounded-xl border border-dashed border-white/20 flex items-center justify-center shrink-0 bg-[#090B11]">
                      <Upload className="size-5 text-neutral-500" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex-1 h-11 rounded-xl border border-white/[0.12] bg-gradient-to-b from-[#1E2230] to-[#11141D] hover:border-[#c8f135]/60 text-xs font-bold text-neutral-200 hover:text-[#e6ff70] transition active:scale-95 cursor-pointer"
                  >
                    {uploading ? 'Uploading...' : logoPreview ? 'Change Logo' : 'Upload Logo'}
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </div>
              </FieldCard>

              <FieldCard label="Primary Brand Color" hint="Pick a swatch, enter hex, or scan logo" done={doneBrandColor}>
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="size-9 rounded-xl border border-white/15 shrink-0 shadow-inner"
                    style={{ backgroundColor: doneBrandColor ? brandColor : '#161924' }}
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    placeholder="#C8F135"
                    className={`${inputClass} font-mono`}
                  />
                  <label className="h-9 px-2.5 rounded-xl border border-white/[0.12] bg-[#141824] hover:border-[#c8f135]/50 text-[10.5px] font-bold text-neutral-300 hover:text-white cursor-pointer transition flex items-center gap-1 shrink-0">
                    <Palette className="size-3.5 text-[#c8f135]" />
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

                {scannedPalette.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {scannedPalette.map((hex) => (
                      <button
                        key={`scanned-${hex}`}
                        type="button"
                        onClick={() => setBrandColor(hex)}
                        className={`size-6 rounded-full border transition cursor-pointer ${
                          brandColor.toUpperCase() === hex ? 'border-white scale-110 ring-2 ring-[#c8f135]' : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setBrandColor(c.hex)}
                      className={`size-6 rounded-full border transition cursor-pointer ${
                        brandColor.toUpperCase() === c.hex ? 'border-white scale-110 ring-2 ring-[#c8f135]' : 'border-white/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                </div>
              </FieldCard>
            </div>

            {/* Channels & Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldCard label="Instagram" done={doneInstagram}>
                <div className="relative">
                  <Instagram className="size-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@zerolens"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </FieldCard>

              <FieldCard label="Website" done={doneWebsite}>
                <div className="relative">
                  <Globe className="size-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://zerolens.in"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </FieldCard>

              <FieldCard label="Founder Name" done={doneFounderName}>
                <div className="relative">
                  <User className="size-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    placeholder="e.g. Hemanth"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </FieldCard>

              <FieldCard label="Phone Number" done={donePhoneNumber}>
                <div className="relative">
                  <Phone className="size-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </FieldCard>
            </div>

            <FieldCard label="Business Location" hint="City, Country" done={doneAddress}>
              <div className="relative">
                <MapPin className="size-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Bangalore, India"
                  className={`${inputClass} pl-8`}
                />
              </div>
            </FieldCard>

            {/* Mobile Full-Width Save Bar */}
            <div className="lg:hidden pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={SPRING}
                onClick={handleSave}
                disabled={saving || !doneBrandName}
                className={`w-full h-12 rounded-2xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
                  doneBrandName
                    ? 'bg-gradient-to-b from-[#dcff57] to-[#b2db1d] text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_28px_rgba(200,241,53,0.3)]'
                    : 'bg-white/[0.06] border border-white/10 text-neutral-500 cursor-not-allowed'
                }`}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : saved ? <Check className="size-4" strokeWidth={3} /> : <Save className="size-4" />}
                <span>{saved ? 'Brand Identity Saved!' : saving ? 'Saving...' : 'Save Brand Identity'}</span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
