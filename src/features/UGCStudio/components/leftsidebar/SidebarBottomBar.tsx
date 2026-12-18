import React from 'react';
import { motion } from 'motion/react';
import { Loader2, ChevronDown, Sparkles, Camera } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { Dropdown } from '../Dropdown';
import { SCENE_STYLES } from '../../constants/videoStyles';
import { useAppStore } from '../../../../store';
import { isPaidPlanUser, isFreeImageModelAllowed, canUseImageModelForPlan, hasFreeGpt26TrialAvailable } from '../../../../utils/freeTierTracker';
import { Ugc3DCameraGenIcon } from '../UGC3DIcons';

export function SidebarBottomBar() {
  const {
    isMobile,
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
    montageGeneratedImg,
    setIsChatCollapsed,
  } = useUGC();

  const userProfile = useAppStore((s) => s.userProfile);
  const hasAdminAccess = Boolean(isAdmin || isGlobalAdmin);
  const hasPaidAccess = isPaidPlanUser(userProfile, hasAdminAccess);
  const hasFreeGpt26Trial = hasFreeGpt26TrialAvailable(userProfile, hasAdminAccess);
  const isImageOptionalOnMobile = isMobile && activeTab !== 'ai-avatar' && activeTab !== 'talking-head';
  const [mobileImageGenOpen, setMobileImageGenOpen] = React.useState(false);

  React.useEffect(() => {
    if (!hasPaidAccess && !canUseImageModelForPlan(imgEngine, userProfile, hasAdminAccess)) {
      setImgEngine('nb2-lite');
    }
  }, [hasPaidAccess, userProfile, hasAdminAccess, imgEngine, setImgEngine]);

  return (
    <div
      className={`${
        isMobile
          ? 'rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden font-sans'
          : 'shrink-0 border-t border-white/[0.09] bg-gradient-to-b from-[#141722] to-[#0A0C12] shadow-[0_-8px_24px_rgba(0,0,0,0.35)] z-20 font-sans'
      } transition-all duration-300 ease-out`}
    >
      {isImageOptionalOnMobile && (
        <button
          type="button"
          aria-expanded={mobileImageGenOpen}
          onClick={() => {
            const next = !mobileImageGenOpen;
            setMobileImageGenOpen(next);
            if (next && isMobile) setIsChatCollapsed?.(true);
          }}
          className="flex w-full items-center gap-2.5 px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer touch-manipulation"
        >
          <img
            src="/assets/ugc/image-generator-icon.jpg?v=2"
            alt="Image Generator"
            className={`size-9 rounded-xl object-cover border shrink-0 transition-all ${isGeneratingMontageImg ? 'border-[#D5FF40]/60 ring-1 ring-[#D5FF40]/30' : 'border-white/[0.12]'}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-white">Image Generator</span>
            <span className="block text-[10px] text-neutral-400 truncate">Create UGC</span>
          </span>
          {isGeneratingMontageImg && (
            <span className="text-[10px] font-semibold text-[#D5FF40] shrink-0">Generating</span>
          )}
          <ChevronDown className={`size-4 text-neutral-400 transition-transform duration-200 ${mobileImageGenOpen ? 'rotate-180' : ''}`} />
        </button>
      )}
      {(!isImageOptionalOnMobile || mobileImageGenOpen) && (
      <div className={`p-2 md:p-3 space-y-2 ${isImageOptionalOnMobile ? 'border-t border-white/[0.06] pt-2' : ''}`}>
        {/* Single-line Engine + Ratio + Scene Style row */}
        <div className={`grid ${activeTab === 'podcast' ? 'grid-cols-2' : 'grid-cols-[minmax(0,1.2fr)_minmax(0,0.72fr)_minmax(0,1.08fr)]'} items-end gap-1.5 rounded-xl border border-white/[0.07] bg-neutral-950/70 p-2`}>
          <Dropdown
            label="Engine"
            ariaLabel="Image Engine"
            value={imgEngine}
            direction="auto"
            menuWidth={210}
            options={[
              { value: 'nb2-lite', label: 'NB Lite', badge: '0.5⚡' },
              { value: 'nb2', label: 'Nano Banana 3', badge: '1⚡' },
              { value: 'gpt-image-2.6-flare', label: 'Flare 2.6', badge: hasPaidAccess ? '1.5⚡' : hasFreeGpt26Trial ? '1 Free' : 'PRO' },
              { value: 'gpt-image-2.6-sunburst', label: 'Sunburst 2.6', badge: hasPaidAccess ? '2.5⚡' : hasFreeGpt26Trial ? '1 Free' : 'PRO' },
            ]}
            onChange={(val: string) => {
              if (!hasPaidAccess && !canUseImageModelForPlan(val, userProfile, hasAdminAccess)) {
                showToast?.('You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 / NB Lite or upgrade to any paid plan.', 'info');
                useAppStore.getState().setActiveTab('pricing');
                return;
              }
              setImgEngine(val as any);
            }}
          />

          <Dropdown
            label="Ratio"
            ariaLabel="Aspect Ratio"
            value={aspectRatio}
            direction="auto"
            menuWidth={120}
            options={['9:16', '16:9', '1:1']}
            onChange={(ratio: string) => setAspectRatio(ratio as any)}
          />

          {activeTab !== 'podcast' && (
            <Dropdown
              label="Scene Style"
              ariaLabel="Scene Style"
              value={selectedSceneStyle || (activeTab === 'ai-avatar' ? 'fast_pace' : 'normal_talking')}
              direction="auto"
              menuWidth={220}
              options={
                activeTab === 'ai-avatar'
                  ? [
                      { value: 'fast_pace', label: 'Multi-Shot Fast Pace' },
                      { value: 'slow_pace', label: 'Slow Pace / Casual' },
                      { value: 'walk_talk', label: 'Walk & Talk Vlog' },
                      { value: 'desk_work', label: 'Desk Work & Talking' },
                      { value: 'grwm_makeup', label: 'GRWM / Makeup & Styling' },
                      { value: 'daily_activity', label: 'Daily Activity & Chat' },
                      { value: 'explainer', label: 'Informational / Explainer' },
                    ]
                  : Object.entries(SCENE_STYLES).map(([styleId, style]) => ({
                      value: styleId,
                      label: style.name.replace(/^[^a-zA-Z]+/, ''),
                    }))
              }
              onChange={(val: string) => setSelectedSceneStyle(val)}
            />
          )}
        </div>

        {(imgEngine.startsWith('gpt') || imgEngine.includes('sunburst') || imgEngine.includes('flare')) && (
          <div className="flex items-center gap-2 px-1">
            <span className="text-[11px] font-medium text-neutral-400 shrink-0">Quality</span>
            <Dropdown
              ariaLabel="Image Quality"
              value={gpt2Quality}
              direction="auto"
              menuWidth={160}
              className="flex-1"
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'xhigh', label: 'X-High' },
                { value: 'max', label: 'Max' },
              ]}
              onChange={(val: string) => setGpt2Quality(val as any)}
            />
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
          <motion.button data-zl-action="generate"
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
          <motion.button data-zl-action="generate"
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
          <motion.button data-zl-action="generate"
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
      )}
    </div>
  );
}

