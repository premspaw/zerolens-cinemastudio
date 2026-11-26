import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Check,
  Upload,
  X,
  Copy,
  Download,
  Globe,
  Instagram,
  MapPin,
  Phone,
  User,
  Palette,
  Save,
  Loader2,
  Wand2,
  SlidersHorizontal,
  Eye,
  Store,
  Sparkles,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { getApiUrl } from '../../config/apiConfig';
import {
  buildBrandPromptVariable,
  downloadBrandIdentityJson,
  normalizeBrandIdentity,
} from '../../lib/brandIdentity';

const SPEAKING_STYLES = [
  'Friendly & Warm',
  'Clean & Modern',
  'Bold & Energetic',
  'Luxury & Premium',
  'Fun & Casual',
  'Professional & Clear',
];

const COLOR_SWATCHES = [
  { hex: '#D5FF40', label: 'Lime' },
  { hex: '#38BDF8', label: 'Sky Blue' },
  { hex: '#10B981', label: 'Green' },
  { hex: '#F59E0B', label: 'Gold' },
  { hex: '#F43F5E', label: 'Coral Red' },
  { hex: '#A855F7', label: 'Purple' },
  { hex: '#FF6B35', label: 'Orange' },
  { hex: '#FFFFFF', label: 'White' },
];

export default function BrandVoicePage() {
  const { userProfile } = useAppStore();
  const fileInputRef = useRef(null);

  const [mobilePane, setMobilePane] = useState('edit');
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
          const hex =
            '#' + ((1 << 24) + (cr << 16) + (cg << 8) + cb).toString(16).slice(1).toUpperCase();
          colorsMap.set(hex, (colorsMap.get(hex) || 0) + 1);
        }
        const sorted = Array.from(colorsMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map((e) => e[0]);
        setScannedPalette(sorted.slice(0, 6));
      } catch {
        // Ignore cross-origin canvas error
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

  const hasBrandName = brandName.trim().length > 0;
  const validHexColor = /^#([0-9A-Fa-f]{6})$/.test(brandColor.trim());
  const activeAccent = validHexColor ? brandColor.trim().toUpperCase() : '#D5FF40';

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
    [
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
    ]
  );

  const promptVariable = useMemo(() => buildBrandPromptVariable(liveBrand), [liveBrand]);

  // Include any previously saved custom tone so the user sees it selected
  const styleChoices = useMemo(() => {
    if (tone && !SPEAKING_STYLES.includes(tone)) {
      return [tone, ...SPEAKING_STYLES];
    }
    return SPEAKING_STYLES;
  }, [tone]);

  const handleExtractFromWebsite = async () => {
    const targetUrl = website.trim();
    if (!targetUrl) {
      useAppStore.getState().showToast?.('Type your website link first (for example: myshop.com)', 'info');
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
        throw new Error(data.error || 'Could not read brand details from that website.');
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
      useAppStore
        .getState()
        .showToast?.(`Imported details from ${b.brandName || targetUrl}`, 'success');
    } catch (err) {
      useAppStore.getState().showToast?.(err?.message || 'Website import failed.', 'error');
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
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!userProfile?.id) return;
    if (!hasBrandName) {
      useAppStore.getState().showToast?.('Enter your brand or business name first.', 'warning');
      return;
    }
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
      useAppStore.getState().showToast?.('Brand saved! Ready across all studios.', 'success');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Save failed:', err);
      useAppStore.getState().showToast?.(`Could not save: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopySummary = async () => {
    if (!promptVariable) return;
    try {
      await navigator.clipboard.writeText(promptVariable);
      setCopiedVar(true);
      useAppStore.getState().showToast?.('Brand summary copied.', 'success');
      setTimeout(() => setCopiedVar(false), 2200);
    } catch {
      // ignore
    }
  };

  const inputStyle =
    'w-full bg-[#07090D] border border-white/[0.1] focus:border-[#D5FF40]/70 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder:text-[#6B7280] outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] transition-colors';

  return (
    <div className="flex flex-col h-full bg-[#080A0F] text-white overflow-hidden font-sans">
      {/* Mobile Switcher (< lg): Edit Brand | Live Card */}
      <div className="lg:hidden px-3 py-2 border-b border-white/[0.08] bg-[#0B0D14] shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
          <button
            type="button"
            onClick={() => setMobilePane('edit')}
            className={cn(
              'py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobilePane === 'edit'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <SlidersHorizontal className="size-4" />
            <span>Edit Brand</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={cn(
              'py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobilePane === 'preview'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <Eye className="size-4" />
            <span>Live Card</span>
          </button>
        </div>
      </div>

      {/* Main Split Studio Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* LEFT PANEL: Simple, Plain-Language Brand Setup */}
        <aside
          className={cn(
            mobilePane === 'edit' ? 'flex' : 'hidden',
            'lg:flex w-full lg:w-[440px] border-r border-white/[0.08] bg-gradient-to-b from-[#10131D] to-[#0A0C12] shadow-[12px_0_36px_rgba(0,0,0,0.45)] flex-col flex-1 lg:flex-none min-h-0 shrink-0 z-10'
          )}
        >
          {/* Scrollable Form */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 custom-scrollbar">
            {/* 1. Quick Import From Website */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="bv-website-input" className="text-xs font-bold text-white">
                  Import From Your Website
                </label>
                <span className="text-[11px] text-[#8E95A8]">Fastest way</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <Globe className="size-4 text-[#D5FF40] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="bv-website-input"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleExtractFromWebsite();
                      }
                    }}
                    placeholder="yourwebsite.com"
                    className={`${inputStyle} pl-10`}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExtractFromWebsite}
                  disabled={extracting || !website.trim()}
                  className="h-11 sm:h-auto px-4 rounded-xl bg-gradient-to-b from-[#1E2538] to-[#131826] hover:border-[#D5FF40]/60 border border-white/[0.12] text-xs font-bold text-white hover:text-[#D5FF40] shadow-[0_3px_0_#06080C] active:translate-y-[1px] disabled:opacity-40 flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin text-[#D5FF40]" />
                      <span>Importing</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="size-3.5 text-[#D5FF40]" />
                      <span>Import</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* 2. Logo & Brand Color */}
            <section className="space-y-3 pt-4 border-t border-white/[0.06]">
              <span className="block text-xs font-bold text-white">Logo & Brand Color</span>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
                {logoPreview ? (
                  <div className="relative size-14 rounded-xl overflow-hidden border border-[#D5FF40]/50 bg-[#0D1018] shrink-0">
                    <img src={logoPreview} alt="Brand logo" className="w-full h-full object-contain p-1.5" />
                    <button
                      type="button"
                      onClick={() => {
                        setLogoUrl('');
                        setLogoPreview('');
                      }}
                      aria-label="Remove logo"
                      className="absolute top-1 right-1 size-5 rounded-full bg-black/85 hover:bg-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <X className="size-3 text-white" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload logo"
                    className="size-14 rounded-xl border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0D1018] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <Upload className="size-5 text-[#8E95A8]" />
                  </button>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-b from-[#1B2030] to-[#111520] hover:border-[#D5FF40]/50 border border-white/[0.1] text-xs font-bold text-white shadow-[0_2px_0_#05070B] active:translate-y-[1px] cursor-pointer transition-all"
                  >
                    {uploading ? 'Uploading Logo' : logoPreview ? 'Change Logo' : 'Upload Logo'}
                  </button>
                  <p className="text-[11px] text-[#8E95A8] truncate">
                    PNG, JPG, or SVG · Auto-picks your colors
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </div>

              {/* Color Picker Row */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <label
                    aria-label="Pick custom brand color"
                    className="relative size-10 rounded-xl border border-white/20 shrink-0 overflow-hidden cursor-pointer shadow-md"
                    style={{ backgroundColor: validHexColor ? brandColor : '#D5FF40' }}
                  >
                    <input
                      type="color"
                      value={validHexColor ? brandColor : '#D5FF40'}
                      onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                  </label>

                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    placeholder="#D5FF40"
                    aria-label="Brand color hex code"
                    className={`${inputStyle} font-mono flex-1`}
                  />

                  <label className="h-10 px-3 rounded-xl border border-white/[0.1] bg-[#141824] hover:border-[#D5FF40]/50 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer flex items-center gap-1.5 shrink-0">
                    <Palette className="size-3.5 text-[#D5FF40]" />
                    <span>From Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) extractPalette(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {(scannedPalette.length > 0
                    ? scannedPalette.map((hex) => ({ hex, label: hex }))
                    : COLOR_SWATCHES
                  ).map((c) => {
                    const isSelected = brandColor.toUpperCase() === c.hex.toUpperCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setBrandColor(c.hex)}
                        title={c.label}
                        aria-label={`Select color ${c.label}`}
                        className={cn(
                          'size-7 rounded-full border-2 transition-transform cursor-pointer',
                          isSelected
                            ? 'border-white scale-110 ring-2 ring-[#D5FF40]'
                            : 'border-white/20 hover:scale-105'
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 3. Business Info */}
            <section className="space-y-3 pt-4 border-t border-white/[0.06]">
              <span className="block text-xs font-bold text-white">About Your Business</span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="bv-brand-name" className="text-xs font-medium text-[#9CA3AF]">
                    Business or Brand Name *
                  </label>
                  <input
                    id="bv-brand-name"
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="My Brand"
                    className={inputStyle}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="bv-tagline" className="text-xs font-medium text-[#9CA3AF]">
                    Short Tagline
                  </label>
                  <input
                    id="bv-tagline"
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Fresh skincare made daily"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="bv-what" className="text-xs font-medium text-[#9CA3AF]">
                  What Do You Sell or Offer?
                </label>
                <textarea
                  id="bv-what"
                  value={whatTheyDo}
                  onChange={(e) => setWhatTheyDo(e.target.value)}
                  placeholder="Tell us what you sell and who buys from you in 1 or 2 simple sentences"
                  rows={3}
                  className={`${inputStyle} resize-none leading-relaxed`}
                />
              </div>
            </section>

            {/* 4. Speaking Style */}
            <section className="space-y-2.5 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">How Should Your Ads Sound?</span>
                {tone && (
                  <button
                    type="button"
                    onClick={() => setTone('')}
                    className="text-[11px] text-[#8E95A8] hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {styleChoices.map((style) => {
                  const active = tone === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setTone(style)}
                      className={cn(
                        'py-2 px-3 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer flex items-center justify-between gap-1.5',
                        active
                          ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-[#D5FF40] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                          : 'bg-[#0C0F17] border-white/[0.08] text-[#D1D5DB] hover:text-white hover:border-white/20'
                      )}
                    >
                      <span className="truncate">{style}</span>
                      {active && <Check className="size-3.5 text-[#D5FF40] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 5. Optional Contact Info */}
            <section className="space-y-3 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Social & Contact</span>
                <span className="text-[11px] text-[#8E95A8]">Optional</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Instagram className="size-3.5 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@instagram"
                    aria-label="Instagram handle"
                    className={`${inputStyle} pl-9`}
                  />
                </div>

                <div className="relative">
                  <User className="size-3.5 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    placeholder="Owner or Founder"
                    aria-label="Owner or Founder name"
                    className={`${inputStyle} pl-9`}
                  />
                </div>

                <div className="relative">
                  <Phone className="size-3.5 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Phone number"
                    aria-label="Phone number"
                    className={`${inputStyle} pl-9`}
                  />
                </div>

                <div className="relative">
                  <MapPin className="size-3.5 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="City"
                    aria-label="City"
                    className={`${inputStyle} pl-9`}
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Bottom Save Button (Always visible on mobile & desktop) */}
          <div className="p-3.5 sm:p-4 border-t border-white/[0.08] bg-gradient-to-b from-[#11141E] to-[#090B10] shadow-[0_-10px_30px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.07)] shrink-0">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={cn(
                'w-full py-3 px-4 rounded-xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer',
                hasBrandName
                  ? 'bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_12px_28px_rgba(213,255,64,0.28)] active:translate-y-[2px] active:shadow-[0_2px_0_#6E8B10]'
                  : 'bg-gradient-to-b from-[#1D2333] to-[#131722] text-white border border-white/[0.12] shadow-[0_3px_0_#06080C]'
              )}
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Saving Brand</span>
                </>
              ) : saved ? (
                <>
                  <Check className="size-4" strokeWidth={3} />
                  <span>Brand Saved</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>{hasBrandName ? 'Save Brand' : 'Enter Brand Name to Save'}</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* RIGHT PANEL: 3D Live Brand Card Stage */}
        <main
          className={cn(
            mobilePane === 'preview' ? 'flex' : 'hidden',
            'lg:flex flex-1 flex-col min-h-0 bg-[#06080C] p-3 sm:p-5 overflow-y-auto custom-scrollbar'
          )}
        >
          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl relative overflow-hidden bg-gradient-to-b from-[#111520] via-[#0B0E15] to-[#06080D] border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] px-4 py-8 sm:p-8 min-h-[480px]">
            {/* 3D Studio Ambient Spotlight & Floor Grid */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
              <div
                className="absolute -top-28 left-1/2 -translate-x-1/2 w-[640px] h-[280px] rounded-full opacity-75 transition-colors duration-500"
                style={{
                  background: `radial-gradient(ellipse at center, ${activeAccent}26 0%, transparent 70%)`,
                }}
              />
              <div
                className="absolute inset-x-[-25%] bottom-[-32%] h-[70%] opacity-[0.14]"
                style={{
                  transform: 'perspective(760px) rotateX(68deg)',
                  backgroundImage:
                    'linear-gradient(to right, rgba(213,255,64,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.25) 1px, transparent 1px)',
                  backgroundSize: '56px 56px',
                  maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                }}
              />
            </div>

            <div className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center">
              {/* Plain-Language Hero Heading */}
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#121622] border border-white/[0.12] text-[11px] font-bold text-[#D5FF40]">
                  <Sparkles className="size-3.5" />
                  <span>Your Brand Profile</span>
                </div>
                <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.12] text-white text-balance">
                  Save Your Brand Once.
                  <span className="block mt-1" style={{ color: activeAccent }}>
                    Use It Across Every Ad & Video.
                  </span>
                </h1>
                <p className="mt-2.5 text-xs sm:text-sm text-[#9CA3AF] max-w-md mx-auto leading-relaxed text-pretty">
                  Everything you add here is remembered automatically when you create posters, carousels, and UGC videos.
                </p>
              </div>

              {/* Live 3D Business Card */}
              <div className="w-full rounded-3xl overflow-hidden border border-white/[0.14] bg-gradient-to-br from-[#1B2132] via-[#111521] to-[#090B11] shadow-[0_24px_60px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.2)]">
                {/* Top Brand Color Accent Bar */}
                <div className="h-2 w-full transition-colors duration-300" style={{ backgroundColor: activeAccent }} />

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="size-14 sm:size-16 rounded-2xl border border-white/15 bg-[#080A10] flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                        {logoPreview ? (
                          <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-2" />
                        ) : (
                          <Store className="size-6 text-[#6B7280]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg sm:text-xl font-extrabold text-white truncate">
                          {brandName.trim() || 'Your Business Name'}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#9CA3AF] truncate mt-0.5">
                          {tagline.trim() || 'Your short tagline appears here'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className="size-6 rounded-full border-2 border-white/30 shadow-md"
                        style={{ backgroundColor: activeAccent }}
                        title={`Brand Color: ${activeAccent}`}
                      />
                      <span className="text-[10px] font-mono text-[#8E95A8]">{activeAccent}</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.07]">
                    <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed text-pretty">
                      {whatTheyDo.trim() ||
                        'Tell us what you sell or paste your website link on the left, and your summary will show up right here.'}
                    </p>
                  </div>

                  {/* Badges for Style & Contact */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {tone && (
                      <span
                        className="px-3 py-1 rounded-xl font-bold border"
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
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#E5E7EB]">
                        <Instagram className="size-3.5 text-[#9CA3AF]" />
                        <span>{instagramHandle}</span>
                      </span>
                    )}
                    {website && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#E5E7EB] max-w-[190px] truncate">
                        <Globe className="size-3.5 text-[#9CA3AF] shrink-0" />
                        <span className="truncate">{website.replace(/^https?:\/\//, '')}</span>
                      </span>
                    )}
                    {address && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#E5E7EB]">
                        <MapPin className="size-3.5 text-[#9CA3AF]" />
                        <span>{address}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Where This Helps You (Plain English) */}
              <div className="mt-4 w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                {[
                  { title: 'Posters & Carousels', sub: 'Uses your logo & color' },
                  { title: 'Video Scripts', sub: 'Matches your speaking style' },
                  { title: 'Promo End-Cards', sub: 'Adds your contact info' },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="p-3 rounded-2xl bg-[#0D1018]/90 border border-white/[0.08] shadow-[0_4px_0_#06080D]"
                  >
                    <p className="text-xs font-bold text-white">{item.title}</p>
                    <p className="text-[11px] text-[#8E95A8] mt-0.5">{item.sub}</p>
                  </div>
                ))}
              </div>

              {/* Optional Copy / Backup Actions */}
              {liveBrand.isConfigured && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="px-4 py-2 rounded-xl bg-[#141926] hover:bg-[#1B2233] border border-white/[0.12] text-xs font-bold text-white flex items-center gap-1.5 shadow-[0_3px_0_#05070B] active:translate-y-[1px] cursor-pointer"
                  >
                    {copiedVar ? <Check className="size-3.5 text-[#00FF87]" /> : <Copy className="size-3.5 text-[#D5FF40]" />}
                    <span>{copiedVar ? 'Copied' : 'Copy Brand Summary'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBrandIdentityJson(liveBrand)}
                    className="px-4 py-2 rounded-xl bg-[#141926] hover:bg-[#1B2233] border border-white/[0.12] text-xs font-bold text-white flex items-center gap-1.5 shadow-[0_3px_0_#05070B] active:translate-y-[1px] cursor-pointer"
                  >
                    <Download className="size-3.5 text-[#D5FF40]" />
                    <span>Download Backup</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
