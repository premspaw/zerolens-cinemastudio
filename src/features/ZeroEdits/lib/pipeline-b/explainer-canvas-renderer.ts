"use client";

export { type CaptionStyleId, CAPTION_STYLES, CAPTION_STYLE_LIST } from '@zeroedits/lib/captions/styles';

export {
  type ExplainerLayoutMode,
  type PaletteId,
  type VisualPalette,
  PALETTES,
  type IconKey,
  type WordItem,
  type SpokenStepBeat,
  type SpokenContrastPlan,
  type FaceSpaceCallout,
  type BeatRole,
  type VisualMode,
  type GalleryClipItem,
  extractGalleryTagsFromName,
  matchGalleryClipForScene,
  DEFAULT_CREATIVE_GALLERY_PACK,
  type StoryVisualArchetype,
  inferStoryVisualArchetype,
  type YappingPopupZone,
  type YappingPropKind,
  type YappingPopupBeat,
  inferYappingPropFromPhrase,
  buildYappingPopupsForScene,
  type SceneSegment,
} from './explainer/explainerTypesAndPalettes';

export {
  classifyBeatRole,
  scoreVisualNeed,
  normalizeSpokenPhrase,
  inferIconKey,
  buildSceneDialoguePlan,
  resolveActivePalette,
  extractWordsFromPlan,
  buildExplainerScenes,
} from './explainer/explainerScenePlanner';

export {
  type SamTrackFrame,
  type SamMaskTrack,
  SAM_TRACKS_CACHE,
  getOrFetchSamTrack,
} from './explainer/explainerSamCutout';

export { drawCanvasIcon } from './explainer/explainerVisualPrimitives';

export {
  type RenderExplainerFrameOptions,
  renderExplainerFrameToCanvas,
} from './explainer/explainerFrameRenderer';

export {
  preloadExplainerBrollImages,
  ensureExplainerFontsLoaded,
  exportExactExplainerMp4,
} from './explainer/explainerExporter';
