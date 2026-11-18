import type React from 'react';
import type {
  TimelineItem,
  Scene,
  SplitScene,
  GalleryItem,
  KnowledgeBaseEntry,
} from '../context/UGCContext';

export interface UGCInternalCtx {
  script: string;
  userPrompt: string;
  scriptDuration: string;
  productDetails: string;
  locationDetails: string;
  trainedStrategy: string;
  voiceStyle: string;
  voiceTranscript: string;
  thScript: string;
  thDuration: string;
  imageEditPrompt: string;
  videoPrompt: string;
  montagePrompt: string;
  dbSceneTemplates: any[];
  setDbSceneTemplates: React.Dispatch<React.SetStateAction<any[]>>;
  timeline: TimelineItem[];
  setTimeline: React.Dispatch<React.SetStateAction<TimelineItem[]>>;
  scenes: Scene[];
  setScenes: React.Dispatch<React.SetStateAction<Scene[]>>;
  splitScenes: SplitScene[];
  setSplitScenes: React.Dispatch<React.SetStateAction<SplitScene[]>>;
  knowledgeBase: KnowledgeBaseEntry[];
  setKnowledgeBase: React.Dispatch<React.SetStateAction<KnowledgeBaseEntry[]>>;
  gallery: GalleryItem[];
  setGallery: React.Dispatch<React.SetStateAction<GalleryItem[]>>;
  attachedRefImages: string[];
  setAttachedRefImages: React.Dispatch<React.SetStateAction<string[]>>;
  ffmpegRef: React.MutableRefObject<any>;
  [key: string]: any;
}

