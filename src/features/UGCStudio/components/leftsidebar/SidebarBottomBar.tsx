import React from 'react';
import { motion } from 'motion/react';
import { Loader2, ChevronDown, Layout, Sparkles, Camera } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { Dropdown } from '../Dropdown';
import { SCENE_STYLES } from '../../constants/videoStyles';
import { useAppStore } from '../../../../store';

export function SidebarBottomBar() {
  const {
    activeTab,
    getImageCost,
    imgEngine,
    setImgEngine,
    gpt2Quality,
    setGpt2Quality,
    aspectRatio,
    setAspectRatio,
    isGeneratingMontageImg,
    montageImgProgressMsg,
    selectedSceneStyle,
    setSelectedSceneStyle,
    isAdmin,
    isGlobalAdmin,
    showToast,
    generateTalkingHeadImage,
    thIsGeneratingImg,
    productDetails,
    productAnalysis,
    userPrompt,
    script,
    generateMontageReferenceImage,
    podcastHost1Img,
    podcastHost2Img,
    podcastProductImg,
    characterImg,
    productImg,
    montageGeneratedImg
  } = useUGC();

  const hasAdminAccess = Boolean(isAdmin || isGlobalAdmin);

  return (
    <div className="border-t border-white/[0.10] bg-[#0c1118] z-20 font-sans">
      <div className="p-2.5 space-y-2 bg-white/[0.02]">
        {/* Screen style + engine + ratio grouped row */}
        <div className={`grid ${activeTab === 'podcast' ? 'grid-cols-2' : 'grid-cols-3'} items-center gap-1 rounded-2xl border border-white/[0.10] bg-[#080d12]/70 p-1.5 shadow-inner shadow-black/20`}>
          <div className="min-w-0">
            <span className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-[0.15em] mb-1 block">Engine</span>
            <select
              value={imgEngine}
              onChange={e => {
                const val = e.target.value;
                if (!hasAdminAccess && (val.startsWith('gpt') || val.includes('sunburst') || val.includes('flare'))) {
                  showToast?.('ChatGPT Image is a Pro feature. Upgrade to unlock!', 'info');
                  useAppStore.getState().setActiveTab('pricing');
                  return;
                }
                setImgEngine(val as any);
              }}
              className="w-full bg-[#0C0C0E] border border-white/10 px-2 py-2 rounded-full text-[8px] font-black uppercase text-white/80 outline-none cursor-pointer hover:border-white/20 transition-colors"
            >
              <option value="nb2-lite" className="bg-[#0C0C0E]">Nano Banana Lite ⚡ (0.5 cr / Free)</option>
              <option value="nb2" className="bg-[#0C0C0E]">Nano Banana 2 (1 cr / Free)</option>
              <option value="gpt-image-2.5-flare" className="bg-[#0C0C0E]">{!hasAdminAccess ? '🔒 GPT 2.5 Flare (Pro Plan)' : 'GPT 2.5 Flare ⚡ (1.5 cr)'}</option>
              <option value="gpt-image-2.5-sunburst" className="bg-[#0C0C0E]">{!hasAdminAccess ? '🔒 GPT 2.5 Sunburst (Pro Plan)' : 'GPT 2.5 Sunburst ⚡ (2.5 cr)'}</option>
            </select>
          </div>
          <div className="min-w-0">
            <span className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-[0.15em] mb-1 block">Ratio</span>
            <Dropdown
              label=""
              value={aspectRatio}
              options={['9:16', '16:9', '1:1']}
              onChange={(ratio) => setAspectRatio(ratio as any)}
              direction="up"
              icon={Layout}
            />
          </div>

          {activeTab !== 'podcast' && (
            <label className="min-w-0 rounded-xl border border-white/[0.08] bg-white/[0.035] px-2 pt-1.5 pb-1">
              <span className="block truncate text-[6px] font-black uppercase tracking-[0.14em] text-[#C0C2B8]/45">Screen Style</span>
              <span className="relative mt-0.5 block">
                <select
                  value={selectedSceneStyle || (activeTab === 'ai-avatar' ? 'fast_pace' : 'normal_talking')}
                  onChange={e => setSelectedSceneStyle(e.target.value)}
                  className="w-full appearance-none truncate border-0 bg-transparent py-0.5 pr-3 text-[8px] font-extrabold uppercase tracking-wide text-white/80 outline-none"
                >
                  {activeTab === 'ai-avatar' ? (
                    <>
                      <option value="fast_pace">Multi-Shot Fast Pace</option>
                      <option value="slow_pace">Slow Pace / Casual</option>
                      <option value="walk_talk">Walk &amp; Talk Vlog</option>
                      <option value="desk_work">Desk Work &amp; Talking</option>
                      <option value="grwm_makeup">GRWM / Makeup &amp; Styling</option>
                      <option value="daily_activity">Daily Activity &amp; Chat</option>
                      <option value="explainer">Informational / Explainer</option>
                    </>
                  ) : Object.entries(SCENE_STYLES).map(([styleId, style]) => (
                    <option key={styleId} value={styleId}>{style.name.replace(/^[^a-zA-Z]+/, '')}</option>
                  ))}
                </select>
                <ChevronDown size={9} className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 text-white/40" />
              </span>
            </label>
          )}
        </div>

        {(imgEngine.startsWith('gpt') || imgEngine.includes('sunburst') || imgEngine.includes('flare')) && (
          <div className="flex items-center gap-2 px-1">
            <span className="text-[7px] font-black uppercase tracking-[0.15em] text-[#C0C2B8]/40">Quality</span>
            <select value={gpt2Quality} onChange={e => setGpt2Quality(e.target.value as any)} className="min-w-0 flex-1 bg-[#0C0C0E] border border-purple-500/30 px-2 py-1 rounded-lg text-[8px] font-bold uppercase text-purple-300 outline-none cursor-pointer">
              <option value="auto">Auto</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="xhigh">X-High</option>
              <option value="max">Max</option>
            </select>
          </div>
        )}

        {/* Loading state for Montage */}
        {isGeneratingMontageImg && (
          <div className="flex items-center gap-2 py-1 animate-pulse">
            <Loader2 size={11} className="animate-spin text-[#c8f135]" />
            <span className="text-[8px] font-mono text-[#c8f135] uppercase tracking-widest">{montageImgProgressMsg || 'Generating…'}</span>
          </div>
        )}

        {/* Requirements hint */}
        {activeTab !== 'ai-avatar' && activeTab !== 'talking-head' && (activeTab === 'podcast'
          ? !podcastHost1Img && !podcastHost2Img && !podcastProductImg
          : !characterImg && !productImg) && (
          <p className="text-[7px] text-[#C0C2B8]/40 font-mono uppercase tracking-widest text-center py-1">
            {activeTab === 'podcast' ? 'Upload host 1, host 2, or product above' : 'Upload person and/or product above'}
          </p>
        )}

        {/* SINGLE Generate button per tab */}
        {activeTab === 'ai-avatar' ? (
          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={generateTalkingHeadImage}
            disabled={thIsGeneratingImg}
            className={`w-full py-3 rounded-xl font-black uppercase text-[10px] tracking-[0.15em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
              thIsGeneratingImg
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : 'bg-[#c8f135] text-black shadow-[0_6px_20px_rgba(200,241,53,0.25)]'
            }`}
          >
            {thIsGeneratingImg ? (
              <><Loader2 size={12} className="animate-spin" /> Directing AI Creator…</>
            ) : (
              <><Sparkles size={12} /> Generate AI Creator <span className="opacity-60">· ⚡ {getImageCost()}</span></>
            )}
          </motion.button>
        ) : activeTab === 'talking-head' ? (
          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={generateTalkingHeadImage}
            disabled={thIsGeneratingImg}
            className={`w-full py-3 rounded-xl font-black uppercase text-[10px] tracking-[0.15em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
              thIsGeneratingImg
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : 'bg-[#c8f135] text-black shadow-[0_6px_20px_rgba(200,241,53,0.25)]'
            }`}
          >
            {thIsGeneratingImg ? (
              <><Loader2 size={12} className="animate-spin" /> Directing Talking Head…</>
            ) : (
              <><Camera size={12} /> Generate Talking Head <span className="opacity-60">· ⚡ {getImageCost()}</span></>
            )}
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={() => {
              const buildRefImagePrompt = (): string => {
                if (activeTab === 'podcast') {
                  return `A two-host podcast studio scene for this topic: ${userPrompt || script || 'branded podcast conversation'}. Show Host 1 and Host 2 at microphones with the product placed naturally in the setup.`;
                }
                const prod = productDetails ? productDetails.substring(0, 200) : 'the product';
                const sceneStyle = SCENE_STYLES[selectedSceneStyle];
                if (sceneStyle?.promptModifier) {
                  return `A creator naturally showcasing ${prod}. Scene style: ${sceneStyle.promptModifier}. UGC photo style, authentic look, natural lighting.`;
                }
                return `A creator naturally using/holding the product: ${prod}. UGC-style photo, natural lighting, authentic look.`;
              };
              const syntheticOption = {
                id: 'quick-img',
                title: activeTab === 'podcast' ? 'Podcast Studio Frame' : (SCENE_STYLES[selectedSceneStyle]?.name || productAnalysis?.productName || 'Product Shot'),
                prompt: buildRefImagePrompt(),
                icon: selectedSceneStyle === 'unboxing' ? 'Package' : selectedSceneStyle === 'pov_shot' ? 'Fingerprint' : 'Sparkles',
              };
              generateMontageReferenceImage(syntheticOption);
            }}
            disabled={isGeneratingMontageImg || (activeTab === 'podcast' ? (!podcastHost1Img && !podcastHost2Img && !podcastProductImg) : (!characterImg && !productImg))}
            className={`w-full py-3 rounded-xl font-black uppercase text-[10px] tracking-[0.15em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
              isGeneratingMontageImg || (activeTab === 'podcast' ? (!podcastHost1Img && !podcastHost2Img && !podcastProductImg) : (!characterImg && !productImg))
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : 'bg-[#c8f135] text-black shadow-[0_6px_20px_rgba(200,241,53,0.25)]'
            }`}
          >
            {isGeneratingMontageImg ? (
              <><Loader2 size={12} className="animate-spin" />{montageImgProgressMsg || 'Generating…'}</>
            ) : (
              <>
                <Camera size={12} />
                {montageGeneratedImg ? 'Regenerate' : 'Generate'}{' '}
                {SCENE_STYLES[selectedSceneStyle]?.name?.replace(/^[^a-zA-Z]+/, '') || 'Reference Image'}
                {' '}<span className="opacity-60">· ⚡ {getImageCost()}</span>
              </>
            )}
          </motion.button>
        )}
      </div>
    </div>
  );
}

