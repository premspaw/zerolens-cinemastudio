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
    <div className="shrink-0 border-t border-white/[0.07] bg-neutral-900/60 md:bg-neutral-900/90 z-20 font-sans">
      <div className="p-3 space-y-2.5">
        {/* Screen style + engine + ratio grouped row */}
        <div className={`grid ${activeTab === 'podcast' ? 'grid-cols-2' : 'grid-cols-3'} items-end gap-1.5 rounded-xl border border-white/[0.07] bg-neutral-950/70 p-2`}>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-neutral-400 mb-1 block">Engine</span>
            <select
              value={imgEngine}
              onChange={e => {
                const val = e.target.value;
                if (!hasAdminAccess && (val.startsWith('gpt') || val.includes('sunburst') || val.includes('flare'))) {
                  showToast?.('ChatGPT Image is a Pro feature. Upgrade to unlock.', 'info');
                  useAppStore.getState().setActiveTab('pricing');
                  return;
                }
                setImgEngine(val as any);
              }}
              aria-label="Image Engine"
              className="w-full bg-neutral-900 border border-white/[0.08] px-2 py-1.5 rounded-lg text-[11px] font-medium text-neutral-200 outline-none cursor-pointer hover:border-white/20 transition-colors"
            >
              <option value="nb2-lite" className="bg-neutral-950">Nano Banana Lite (0.5 Cr)</option>
              <option value="nb2" className="bg-neutral-950">Nano Banana 2.1 (1 Cr)</option>
              <option value="gpt-image-2.5-flare" className="bg-neutral-950">{!hasAdminAccess ? 'GPT 2.5 Flare (Pro)' : 'GPT 2.5 Flare (1.5 Cr)'}</option>
              <option value="gpt-image-2.5-sunburst" className="bg-neutral-950">{!hasAdminAccess ? 'GPT 2.5 Sunburst (Pro)' : 'GPT 2.5 Sunburst (2.5 Cr)'}</option>
            </select>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-neutral-400 mb-1 block">Ratio</span>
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
            <label className="min-w-0 rounded-lg border border-white/[0.08] bg-neutral-900 px-2 py-1">
              <span className="block truncate text-[10px] font-medium text-neutral-400">Scene Style</span>
              <span className="relative mt-0.5 block">
                <select
                  value={selectedSceneStyle || (activeTab === 'ai-avatar' ? 'fast_pace' : 'normal_talking')}
                  onChange={e => setSelectedSceneStyle(e.target.value)}
                  className="w-full appearance-none truncate border-0 bg-transparent py-0.5 pr-4 text-[11px] font-medium text-neutral-200 outline-none cursor-pointer"
                >
                  {activeTab === 'ai-avatar' ? (
                    <>
                      <option value="fast_pace" className="bg-neutral-950">Multi-Shot Fast Pace</option>
                      <option value="slow_pace" className="bg-neutral-950">Slow Pace / Casual</option>
                      <option value="walk_talk" className="bg-neutral-950">Walk &amp; Talk Vlog</option>
                      <option value="desk_work" className="bg-neutral-950">Desk Work &amp; Talking</option>
                      <option value="grwm_makeup" className="bg-neutral-950">GRWM / Makeup &amp; Styling</option>
                      <option value="daily_activity" className="bg-neutral-950">Daily Activity &amp; Chat</option>
                      <option value="explainer" className="bg-neutral-950">Informational / Explainer</option>
                    </>
                  ) : Object.entries(SCENE_STYLES).map(([styleId, style]) => (
                    <option key={styleId} value={styleId} className="bg-neutral-950">{style.name.replace(/^[^a-zA-Z]+/, '')}</option>
                  ))}
                </select>
                <ChevronDown className="size-3 pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-neutral-400" />
              </span>
            </label>
          )}
        </div>

        {(imgEngine.startsWith('gpt') || imgEngine.includes('sunburst') || imgEngine.includes('flare')) && (
          <div className="flex items-center gap-2 px-1">
            <span className="text-[11px] font-medium text-neutral-400">Quality</span>
            <select value={gpt2Quality} onChange={e => setGpt2Quality(e.target.value as any)} className="min-w-0 flex-1 bg-neutral-900 border border-white/[0.08] px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-neutral-200 outline-none cursor-pointer">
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
          <div className="flex items-center gap-2 py-1">
            <Loader2 className="size-3.5 animate-spin text-[#c8f135]" />
            <span className="text-[11px] font-medium text-[#c8f135]">{montageImgProgressMsg || 'Generating'}</span>
          </div>
        )}

        {/* SINGLE Generate button per tab */}
        {activeTab === 'ai-avatar' ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
            onClick={generateTalkingHeadImage}
            disabled={thIsGeneratingImg}
            className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              thIsGeneratingImg
                ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                : 'bg-white text-neutral-950 hover:bg-neutral-200'
            }`}
          >
            {thIsGeneratingImg ? (
              <><Loader2 className="size-3.5 animate-spin" /> Directing AI Creator</>
            ) : (
              <><Sparkles className="size-3.5" /> Generate AI Creator <span className="opacity-60 font-mono tabular-nums">({getImageCost()})</span></>
            )}
          </motion.button>
        ) : activeTab === 'talking-head' ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
            onClick={generateTalkingHeadImage}
            disabled={thIsGeneratingImg}
            className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              thIsGeneratingImg
                ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                : 'bg-white text-neutral-950 hover:bg-neutral-200'
            }`}
          >
            {thIsGeneratingImg ? (
              <><Loader2 className="size-3.5 animate-spin" /> Directing Talking Head</>
            ) : (
              <><Camera className="size-3.5" /> Generate Talking Head <span className="opacity-60 font-mono tabular-nums">({getImageCost()})</span></>
            )}
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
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
            className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              isGeneratingMontageImg || (activeTab === 'podcast' ? (!podcastHost1Img && !podcastHost2Img && !podcastProductImg) : (!characterImg && !productImg))
                ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                : 'bg-white text-neutral-950 hover:bg-neutral-200'
            }`}
          >
            {isGeneratingMontageImg ? (
              <><Loader2 className="size-3.5 animate-spin" />{montageImgProgressMsg || 'Generating'}</>
            ) : (
              <>
                <Camera className="size-3.5" />
                <span>
                  {montageGeneratedImg ? 'Regenerate' : 'Generate'}{' '}
                  {SCENE_STYLES[selectedSceneStyle]?.name?.replace(/^[^a-zA-Z]+/, '') || 'Reference Image'}
                </span>
                <span className="opacity-60 font-mono tabular-nums">({getImageCost()})</span>
              </>
            )}
          </motion.button>
        )}
      </div>
    </div>
  );
}

