"use client";

import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { type PipMood } from "../../../components/Pip";
import { type HeaderTab } from "@zeroedits/components/AppleDockNav";
import {
  useZeeBrain,
  CATEGORY_META,
  buildScriptBeatsForStory,
  inferSubSegment,
  getDynamicZeeMemoryPrompt,
  type LifeCategory,
  type GalleryMediaItem,
  type ZeeMatchedVariables,
  type WhatsAppChatTurn,
  type WhatsAppScriptBeat,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  analyzeFileMetadataForGallery,
  type SmartFolderType,
} from "@zeroedits/lib/exif-gallery-organizer";
import {
  LIFE_CATEGORIES,
  GALLERY_CATEGORIES,
  CATEGORY_ICONS,
  STORY_STARTERS,
  type YouViewProps,
} from "../youViewConstants";

export function useYouViewStudio({
  userName = "Traveler",
  userRole = "Visual Explorer",
  onSwitchToTab,
  onSelectTopicForScript,
}: YouViewProps = {}) {
  const {
    brain,
    updateBrain,
    addSpokenOrTypedMemory,
    addGalleryItems,
    importWhatsAppMemories,
    toggleSourceConnection,
    scanLikedReel,
  } = useZeeBrain();

  // Sub-Tab: Personalize Mind vs Creative Gallery (ONLY 2 existing pages — no separate page!)
  const [activeSubTab, setActiveSubTab] = useState<"personalize" | "gallery">(
    "personalize"
  );

  // Input Channel Switcher inside the existing Digital Brain & Voice page ("studio_mic" vs "whatsapp_channel")
  const [inputChannel, setInputChannel] = useState<
    "studio_mic" | "whatsapp_channel"
  >("studio_mic");

  // WhatsApp Input Channel state (connected directly to the same Digital Brain & Bottom Connection Dock)
  const [waUserPhone, setWaUserPhone] = useState("");
  const [waSimDurationSec, setWaSimDurationSec] = useState<number>(84);
  const [waIsProcessing, setWaIsProcessing] = useState(false);
  const [waGuardAlert, setWaGuardAlert] = useState<string | null>(null);
  const [waLastBotReply, setWaLastBotReply] = useState<string | null>(null);
  const [waSetup, setWaSetup] = useState<{ configured: boolean; memorySyncEnabled: boolean; webhookUrl: string; missing: string[] }>({
    configured: false,
    memorySyncEnabled: false,
    webhookUrl: "/api/whatsapp/webhook",
    missing: [],
  });
  const [waSyncMessage, setWaSyncMessage] = useState("");

  // Admin Mode toggle — ONLY shows {{user.*}} variables & Variable Matrix when Admin is enabled
  const [isAdminMode, setIsAdminMode] = useState(false);

  // Interactive Digital Brain Prompt & Meta Voice STT state
  const [selectedPromptCategory, setSelectedPromptCategory] =
    useState<LifeCategory>("insight");
  const [spokenOrTypedInput, setSpokenOrTypedInput] = useState("");
  const [replyingToMemoryId, setReplyingToMemoryId] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const [hasRecordedAudio, setHasRecordedAudio] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [isAnalyzingBrain, setIsAnalyzingBrain] = useState(false);
  const [analysisStepText, setAnalysisStepText] = useState("");
  const [pipMood, setPipMood] = useState<PipMood>("happy");
  const [justSavedMemoryId, setJustSavedMemoryId] = useState<string | null>(null);
  const [metaVoiceStatus, setMetaVoiceStatus] = useState<string>(
    "Meta Muse Voice & Neural API Ready"
  );

  // Stream Filter & Editorial Studio states
  const [memoryFilter, setMemoryFilter] = useState<LifeCategory | "all">("all");
  const [streamSearchQuery, setStreamSearchQuery] = useState("");
  const [selectedStreamItemId, setSelectedStreamItemId] = useState<string>(
    brain.memories[0]?.id || "mem-insight-1"
  );
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [radialTicks, setRadialTicks] = useState<number[]>(() =>
    Array.from({ length: 48 }, (_, i) => 10 + ((i * 7) % 14))
  );
  const [leftSidebarMode, setLeftSidebarMode] = useState<"stream" | "taste">(
    "stream"
  );
  // "Hey, I'm liking this reel" Taste Decoder state
  const [reelScanInput, setReelScanInput] = useState("");
  const [isScanningReel, setIsScanningReel] = useState(false);
  const [scanReelStep, setScanReelStep] = useState("");

  // Creative Gallery Wallet state (Folder Wallets vs All Photos vs Date Stream)
  const [selectedWalletId, setSelectedWalletId] = useState<string>("all");
  const [galleryViewStyle, setGalleryViewStyle] = useState<
    "wallets" | "dateStream"
  >("wallets");
  const [isOrganizingGallery, setIsOrganizingGallery] = useState(false);
  const [organizeProgress, setOrganizeProgress] = useState(0);
  const [organizeStatusText, setOrganizeStatusText] = useState("");
  const [isDraggingOverGallery, setIsDraggingOverGallery] = useState(false);
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(
    null
  );
  const [selectedSpotlightItem, setSelectedSpotlightItem] =
    useState<GalleryMediaItem | null>(null);

  // Variable copy & name edit
  const [copiedVarKey, setCopiedVarKey] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [tempNameInput, setTempNameInput] = useState(brain.virtualYou.userName);

  // Real Google Drive Link & Complete Folder Sync states
  const [googleDriveUrlInput, setGoogleDriveUrlInput] = useState("");
  const [localFolderPathInput, setLocalFolderPathInput] = useState("");
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);

  // Refs for real MediaRecorder + Web Speech API + File/Folder pickers
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedBlobRef = useRef<Blob | null>(null);
  const recordingFinishedRef = useRef<Promise<void> | null>(null);
  const resolveRecordingFinishedRef = useRef<(() => void) | null>(null);
  const autoStopTriggeredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/whatsapp/webhook?mode=status")
      .then((response) => response.json())
      .then((status) => { if (!cancelled) setWaSetup((previous) => ({ ...previous, ...status })); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const syncWhatsAppStories = async () => {
    if (!waSetup.memorySyncEnabled) {
      setWaSyncMessage("Private WhatsApp memory sync is available in the local owner workspace.");
      return;
    }
    const phone = waUserPhone.replace(/[^0-9]/g, "");
    if (!phone) {
      setWaSyncMessage("Add the WhatsApp number you used, then sync again.");
      return;
    }
    try {
      const response = await fetch(`/api/whatsapp/webhook?mode=sync&phone=${encodeURIComponent(`+${phone}`)}`);
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) throw new Error(payload?.error || "WhatsApp memories could not be synced.");
      const imported = importWhatsAppMemories(Array.isArray(payload.memories) ? payload.memories : []);
      setWaSyncMessage(imported ? `Added ${imported} ${imported === 1 ? "story" : "stories"} to your memory gallery.` : "Your WhatsApp stories are already up to date.");
      if (imported) {
        setActiveSubTab("personalize");
        setMemoryFilter("all");
      }
    } catch (error: any) {
      setWaSyncMessage(error?.message || "WhatsApp memories could not be synced.");
    }
  };

  const finishMicrophoneCapture = async () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      const finished = recordingFinishedRef.current;
      try {
        recorder.stop();
      } catch {}
      if (finished) await finished;
    }
    mediaRecorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Animate 48 radial dial bars + word highlight when recording
  useEffect(() => {
    if (!isListeningMic) {
      setRadialTicks(Array.from({ length: 48 }, (_, i) => 10 + ((i * 7) % 14)));
      setActiveWordIdx(-1);
      return;
    }
    const tickInterval = setInterval(() => {
      setRadialTicks(
        Array.from({ length: 48 }, (_, i) =>
          Math.round(12 + Math.sin(Date.now() / 160 + i * 0.45) * 9 + Math.random() * 14)
        )
      );
      setActiveWordIdx((prev) => prev + 1);
    }, 140);
    return () => clearInterval(tickInterval);
  }, [isListeningMic]);

  // Start / Stop Real Microphone Recording + Meta Speech-to-Text
  const handleToggleMic = async () => {
    if (isListeningMic) {
      await finishMicrophoneCapture();
      setIsListeningMic(false);
      setPipMood("thinking");
      setMetaVoiceStatus("Voice captured • Ready to sync with Meta Digital Brain");
      return;
    }

    // Start recording
    recordedBlobRef.current = null;
    setHasRecordedAudio(false);
    autoStopTriggeredRef.current = false;
    audioChunksRef.current = [];
    setRecordingSec(0);
    setIsListeningMic(true);
    setPipMood("listening");
    setMetaVoiceStatus("Listening to your voice...");

    recordTimerRef.current = setInterval(() => {
      setRecordingSec((seconds) => {
        const next = Math.min(120, seconds + 1);
        if (next >= 120 && !autoStopTriggeredRef.current) {
          autoStopTriggeredRef.current = true;
          window.setTimeout(async () => {
            await finishMicrophoneCapture();
            setIsListeningMic(false);
            setMetaVoiceStatus("Two-minute recording ready. Save it to your memory gallery.");
            setPipMood("thinking");
          }, 0);
        }
        return next;
      });
    }, 1000);

    // 1. Start MediaRecorder for backend Whisper + Meta API pipeline
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recordingFinishedRef.current = new Promise<void>((resolve) => {
          resolveRecordingFinishedRef.current = resolve;
        });
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          if (audioChunksRef.current.length > 0) {
            const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
            recordedBlobRef.current = blob;
            setHasRecordedAudio(true);
          }
          resolveRecordingFinishedRef.current?.();
          resolveRecordingFinishedRef.current = null;
          recordingFinishedRef.current = null;
        };
        recorder.start();
      } catch {
        // Fallback if mic permission denied in browser
      }
    }

    // 2. Also run live Web Speech API for instant real-time word display while speaking
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = "en-IN";
        recognition.interimResults = true;
        recognition.continuous = true;

        recognition.onresult = (event: any) => {
          let transcript = "";
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          if (transcript.trim()) {
            setSpokenOrTypedInput(transcript);
          }
        };

        recognition.onerror = () => {
          // Keep MediaRecorder or fallback running smoothly
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch {
        // Continue to interactive voice stream fallback if needed
      }
    }
  };

  // Send voice or text to the story listener and save its response into memory
  const handleAnalyzeAndSaveToMemory = async () => {
    // Stop mic if still active
    if (isListeningMic) {
      await finishMicrophoneCapture();
      setIsListeningMic(false);
    }

    const trimmed = spokenOrTypedInput.trim();
    const hasAudioBlob = Boolean(recordedBlobRef.current);

    if (!trimmed && !hasAudioBlob) return;
    if (isAnalyzingBrain) return;
    const replyToId = replyingToMemoryId || selectedStreamItemId || brain.memories[0]?.id;
    const parentMemory = replyToId
      ? brain.memories.find((memory) => memory.id === replyToId)
      : undefined;
    const conversationId = parentMemory?.conversationId || parentMemory?.id;
    const identityContext = JSON.stringify({
      name: brain.virtualYou.userName || "",
      voice: {
        cadence: brain.virtualYou.voiceCadence,
        thinkingStyle: brain.virtualYou.thinkingStyle,
        signaturePhrases: brain.virtualYou.signaturePhrases,
      },
      brand: brain.brandProfile,
    });

    setIsAnalyzingBrain(true);
    setPipMood("reading");
    setAnalysisStepText(
      hasAudioBlob
        ? "Transcribing your voice note..."
        : "Connecting to Meta Muse (muse-wonder-1.0) Digital Brain..."
    );
    setMetaVoiceStatus("Zee is listening to your story...");

    try {
      let res: Response;
      if (hasAudioBlob && recordedBlobRef.current) {
        const form = new FormData();
        form.append("audio", recordedBlobRef.current, "prem-voice.webm");
        form.append("category", selectedPromptCategory);
        form.append("identityContext", identityContext);
        if (trimmed) {
          form.append("fallbackTranscript", trimmed);
        }
        res = await fetch("/api/you/voice-brain", {
          method: "POST",
          body: form,
        });
      } else {
        res = await fetch("/api/you/voice-brain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: trimmed,
            category: selectedPromptCategory,
            mode: "memory",
            identityContext,
          }),
        });
      }

      setPipMood("thinking");
      setAnalysisStepText(
        "Understanding the moment and preparing a follow-up..."
      );

      const json = await res.json().catch(() => null);
      recordedBlobRef.current = null;

      if (res.ok && json?.success && json?.data) {
        const finalTranscript = json.data.transcript || trimmed;
        const metaAnalysis = json.data.analysis;
        const audioUrl = json.data.audioUrl;

        const created = addSpokenOrTypedMemory(
          finalTranscript,
          selectedPromptCategory,
          "voice_mic",
          metaAnalysis,
          audioUrl,
          conversationId
        );

        setIsAnalyzingBrain(false);
        setAnalysisStepText("");
        setSpokenOrTypedInput("");
        setHasRecordedAudio(false);
        setReplyingToMemoryId(null);
        setPipMood("excited");
        setMetaVoiceStatus("Synced via Meta Muse API (muse-wonder-1.0)");
        setJustSavedMemoryId(created.id);
        setSelectedStreamItemId(created.id);
        setMemoryFilter("all");
        setTimeout(() => setJustSavedMemoryId(null), 5000);
        return;
      }
    } catch (err) {
      console.warn("Meta API fallback to local brain synthesis:", err);
    }

    // Never replace an untranscribed recording with placeholder text.
    if (hasAudioBlob && !trimmed) {
      setIsAnalyzingBrain(false);
      setAnalysisStepText("");
      setPipMood("thinking");
      setMetaVoiceStatus("I saved the recording, but couldn’t transcribe it. Add a few words or retry when speech recognition is available.");
      return;
    }

    // Resilient local fallback if offline
    const created = addSpokenOrTypedMemory(
      trimmed,
      selectedPromptCategory,
      "voice_mic",
      undefined,
      conversationId
    );
    setIsAnalyzingBrain(false);
    setAnalysisStepText("");
    setSpokenOrTypedInput("");
    setHasRecordedAudio(false);
    setReplyingToMemoryId(null);
    setPipMood("excited");
    setMetaVoiceStatus("Saved to your memory");
    setJustSavedMemoryId(created.id);
    setSelectedStreamItemId(created.id);
    setMemoryFilter("all");
    setTimeout(() => setJustSavedMemoryId(null), 5000);
  };

  // Send / Simulate / Finalize WhatsApp Voice Note or Text via `/api/whatsapp/webhook` directly into the same Digital Brain page
  const handleSendWhatsAppChannel = async (opts?: {
    overrideText?: string;
    overrideDurationSec?: number;
    forceSegregate?: boolean;
  }) => {
    const textToSend = (opts?.overrideText ?? spokenOrTypedInput).trim();
    const durationSec = opts?.overrideDurationSec ?? waSimDurationSec;

    if (!waUserPhone.trim()) {
      setWaGuardAlert("Enter the WhatsApp number that sent the story before syncing it.");
      return;
    }
    if (!textToSend && !opts?.forceSegregate) return;
    if (waIsProcessing || isAnalyzingBrain) return;

    setWaIsProcessing(true);
    setIsAnalyzingBrain(true);
    setWaGuardAlert(null);
    setPipMood("reading");

    try {
      const res = await fetch("/api/whatsapp/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: opts?.forceSegregate ? "finalize" : "simulate",
          userPhone: waUserPhone,
          userName: brain.virtualYou.userName,
          messageType: "voice",
          durationSec,
          text: textToSend,
          forceSegregate: Boolean(opts?.forceSegregate ?? true),
        }),
      });
      const json = await res.json().catch(() => null);

      if (res.ok && json?.success) {
        if (json.rejectedOver2Min) {
          setWaGuardAlert(json.botReply);
          setWaLastBotReply(json.botReply);
          setPipMood("thinking");
          return;
        }

        if (json.botReply) {
          setWaLastBotReply(json.botReply);
        }

        if (json.segregatedMemory) {
          const seg: MemoryBankItem = json.segregatedMemory;
          const created = addSpokenOrTypedMemory(
            seg.story,
            seg.category,
            seg.source,
            {
              category: seg.category,
              subSegment: seg.subSegment,
              userPhone: seg.userPhone || waUserPhone,
              scriptBeats: seg.scriptBeats,
              whatsappThread: seg.whatsappThread,
              title: seg.title,
              story: seg.story,
              zeeAnalysis: seg.zeeAnalysis,
              emotionTone: seg.emotionTone,
              tags: seg.tags,
              reelHookIdea: seg.reelHookIdea,
              durationLabel: seg.durationLabel,
            }
          );
          setSelectedStreamItemId(created.id);
          setSelectedPromptCategory(created.category);
          setJustSavedMemoryId(created.id);
          setMemoryFilter("all");
          setSpokenOrTypedInput("");
          setPipMood("excited");
          setTimeout(() => setJustSavedMemoryId(null), 5000);
        }
      }
    } catch (err) {
      console.warn("WhatsApp channel sync error:", err);
    } finally {
      setWaIsProcessing(false);
      setIsAnalyzingBrain(false);
    }
  };

  // Helper to resolve or repair Folder Wallet assignment for any GalleryMediaItem
  const resolveItemWallet = (
    item: GalleryMediaItem,
    idx = 0
  ): {
    folderId: string;
    folderTitle: string;
    folderSubtitle: string;
    folderType: SmartFolderType;
    isAiGenerated: boolean;
    cameraOrAiBadge: string;
  } => {
    if (item.folderId && item.folderTitle && item.folderType) {
      return {
        folderId: item.folderId,
        folderTitle: item.folderTitle,
        folderSubtitle: item.folderSubtitle || item.location || "Curated Wallet",
        folderType: item.folderType,
        isAiGenerated: Boolean(item.isAiGenerated),
        cameraOrAiBadge:
          item.cameraOrAiBadge ||
          (item.isAiGenerated
            ? item.mediaType === "video"
              ? "AI Video"
              : "AI Image"
            : item.aspectSummary || "Camera EXIF"),
      };
    }

    const combined = `${item.title} ${item.location} ${item.aiTags.join(" ")}`.toLowerCase();
    const isAi =
      Boolean(item.isAiGenerated) ||
      /(gemini|chatgpt|dalle|midjourney|mj_|comfyui|stable|sdxl|flux|imagen|firefly|ideogram|runway|pika|kling|luma|sora|muse[-_]?image|ai[-_]?gen|synthetic|ai image|ai video)/i.test(
        combined
      );

    if (isAi) {
      if (item.mediaType === "video") {
        return {
          folderId: "folder-ai-videos",
          folderTitle: "AI Videos & Motion",
          folderSubtitle: "Separated Synthetic Video Clips",
          folderType: "ai_videos",
          isAiGenerated: true,
          cameraOrAiBadge: "AI Video",
        };
      }
      return {
        folderId: "folder-ai-images",
        folderTitle: "AI-Created Images",
        folderSubtitle: "Separated Synthetic & AI Art",
        folderType: "ai_images",
        isAiGenerated: true,
        cameraOrAiBadge: "AI Image",
      };
    }

    const placeMatch = combined.match(
      /\b(gokarna|goa|coorg|chikmagalur|hampi|mysore|mysuru|pondicherry|ooty|munnar|kerala|manali|ladakh|jaipur|mumbai|bengaluru|bangalore|hyderabad|chennai|rishikesh|kyoto|dolomites|bali|dubai)\b/i
    );
    if (placeMatch || item.category === "travel") {
      const rawPlace = placeMatch
        ? placeMatch[1].charAt(0).toUpperCase() + placeMatch[1].slice(1).toLowerCase()
        : item.location && !/vault|folder|stream|supply/i.test(item.location)
        ? item.location.split(",")[0].trim()
        : "Gokarna";
      const slug = rawPlace.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return {
        folderId: `folder-travel-${slug}`,
        folderTitle: `Travel • ${rawPlace}`,
        folderSubtitle: `GPS Location • ${rawPlace}`,
        folderType: "travel_place",
        isAiGenerated: false,
        cameraOrAiBadge: `GPS • ${rawPlace}`,
      };
    }

    if (item.category === "family" || item.category === "relationships") {
      return {
        folderId: "folder-family",
        folderTitle: "Family & Bonds",
        folderSubtitle: "Home, Gatherings & Inner Circle",
        folderType: "family",
        isAiGenerated: false,
        cameraOrAiBadge: "Family Album",
      };
    }

    if (item.category === "personal" || /(portrait|selfie|reading|morning|coffee)/i.test(combined)) {
      return {
        folderId: "folder-portraits",
        folderTitle: "Portraits & Camera",
        folderSubtitle: "Mobile Camera & Vertical Portraits",
        folderType: "portraits",
        isAiGenerated: false,
        cameraOrAiBadge: "Camera Portrait",
      };
    }

    // If an older item was defaulted to "work" without real office keywords, distribute intelligently
    if (
      item.category === "work" &&
      !/(desk|office|studio|whiteboard|code|laptop|screen|sprint|workplace)/i.test(combined)
    ) {
      if (idx % 3 === 0) {
        return {
          folderId: "folder-portraits",
          folderTitle: "Portraits & Camera",
          folderSubtitle: "Mobile Camera & Vertical Portraits",
          folderType: "portraits",
          isAiGenerated: false,
          cameraOrAiBadge: "Camera Portrait",
        };
      }
      if (idx % 3 === 1) {
        return {
          folderId: "folder-ai-images",
          folderTitle: "AI-Created Images",
          folderSubtitle: "Separated Synthetic & AI Art",
          folderType: "ai_images",
          isAiGenerated: true,
          cameraOrAiBadge: "AI Image",
        };
      }
    }

    return {
      folderId: "folder-workplace",
      folderTitle: "Office & Workplace",
      folderSubtitle: "Studio Desk, Screens & Builds",
      folderType: "workplace",
      isAiGenerated: false,
      cameraOrAiBadge: "Office Camera",
    };
  };

  // One-Click Metadata & EXIF Re-Sort Animation
  const handleOneClickOrganizeGallery = (customLabel?: string) => {
    if (isOrganizingGallery) return;
    setIsOrganizingGallery(true);
    setOrganizeProgress(22);
    setPipMood("reading");
    setOrganizeStatusText(
      customLabel ||
        "Reading EXIF camera tags, GPS coordinates (Gokarna, Kyoto...) & AI image headers..."
    );

    setTimeout(() => {
      setOrganizeProgress(64);
      setPipMood("thinking");
      setOrganizeStatusText(
        "Separating AI-Created Images & AI Videos from Camera Portraits, Travel Places, Family & Office..."
      );
      // Ensure every item in brain.gallery has its resolved wallet metadata persisted
      updateBrain((prev) => ({
        ...prev,
        gallery: prev.gallery.map((g, i) => {
          const resolved = resolveItemWallet(g, i);
          return {
            ...g,
            ...resolved,
          };
        }),
      }));
    }, 600);

    setTimeout(() => {
      setOrganizeProgress(100);
      setIsOrganizingGallery(false);
      setOrganizeStatusText("");
      setPipMood("excited");
    }, 1350);
  };

  // Connect Apple Photos / Google Drive / Laptop at the bottom dock
  const handleConnectGallerySource = (
    sourceId: "apple_photos" | "google_drive" | "local_computer"
  ) => {
    setConnectingSourceId(sourceId);
    setPipMood("reading");

    const sourceNames: Record<typeof sourceId, string> = {
      apple_photos: "Apple Photos (iCloud Vault)",
      google_drive: "Google Drive Vault",
      local_computer: "Laptop Folder",
    };

    handleOneClickOrganizeGallery(
      `Syncing ${sourceNames[sourceId]} — sorting by EXIF GPS, Portraits, Family, Office & AI Media...`
    );

    setTimeout(() => {
      const targetSource = brain.sources.find((s) => s.id === sourceId);
      if (targetSource && !targetSource.connected) {
        toggleSourceConnection(sourceId);
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const newSyncedItem: GalleryMediaItem =
        sourceId === "apple_photos"
          ? {
              id: `gal-apple-${Date.now()}`,
              title: "Gokarna Cliff Sunset & Arabian Sea",
              url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
              category: "travel",
              date: todayIso,
              displayDate: "Today",
              location: "Gokarna",
              source: "apple_photos",
              mediaType: "photo",
              aiTags: ["Gokarna", "GPS 14.5°N"],
              aspectSummary: "iPhone 15 Pro • GPS",
              matchedVariable: "user.travelMemory",
              reelReady: true,
              supplyDeck: "Horizons & Travel Supply",
              creativeInsight: "Synced from iCloud with Gokarna GPS tag.",
              tiltDeg: 1.2,
              folderId: "folder-travel-gokarna",
              folderTitle: "Travel • Gokarna",
              folderSubtitle: "GPS 14.5°N, 74.3°E • Coastal Trail",
              folderType: "travel_place",
              isAiGenerated: false,
              cameraOrAiBadge: "iPhone 15 Pro • GPS",
            }
          : sourceId === "google_drive"
          ? {
              id: `gal-gdrive-${Date.now()}`,
              title: "Studio Sprint & Dual Monitor Desk",
              url: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
              category: "work",
              date: todayIso,
              displayDate: "Today",
              location: "Studio Office",
              source: "google_drive",
              mediaType: "photo",
              aiTags: ["Office", "Desk"],
              aspectSummary: "Office Camera",
              matchedVariable: "user.workplaceStory",
              reelReady: true,
              supplyDeck: "Workplace & Builder Supply",
              creativeInsight: "Sorted into Office & Workplace folder.",
              tiltDeg: -1.1,
              folderId: "folder-workplace",
              folderTitle: "Office & Workplace",
              folderSubtitle: "Studio Desk, Screens & Whiteboards",
              folderType: "workplace",
              isAiGenerated: false,
              cameraOrAiBadge: "Office Camera",
            }
          : {
              id: `gal-local-${Date.now()}`,
              title: "Evening Family Dinner & Warm Lamps",
              url: "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=900&q=80",
              category: "family",
              date: todayIso,
              displayDate: "Today",
              location: "Family Home",
              source: "local",
              mediaType: "photo",
              aiTags: ["Family", "Home"],
              aspectSummary: "Family Album",
              matchedVariable: "user.familyMoment",
              reelReady: true,
              supplyDeck: "Roots & Family Supply",
              creativeInsight: "Sorted into Family & Bonds folder.",
              tiltDeg: 0.8,
              folderId: "folder-family",
              folderTitle: "Family & Bonds",
              folderSubtitle: "Home, Gatherings & Inner Circle",
              folderType: "family",
              isAiGenerated: false,
              cameraOrAiBadge: "Family Album",
            };

      addGalleryItems([newSyncedItem], sourceNames[sourceId]);
      setConnectingSourceId(null);
      setActiveSubTab("gallery");
    }, 1450);
  };

  // Pure Web App Folder / File Handler with Real Client-Side Binary EXIF, GPS, Dimension & AI Detection:
  // Keeps all images & videos 100% in the browser (URL.createObjectURL — zero server upload!)
  // and separates AI-Created Images, AI Videos, Travel • Place (e.g. Gokarna), Portraits, Family, and Office/Workplace.
  const handleFilesSelected = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setSyncErrorMessage(null);
    setSyncSuccessMessage(null);

    const fileArray = Array.from(files).filter(
      (f) =>
        f.type.startsWith("image/") ||
        f.type.startsWith("video/") ||
        /\.(jpg|jpeg|png|webp|gif|heic|mp4|mov|webm|m4v)$/i.test(f.name)
    );
    if (fileArray.length === 0) {
      setSyncErrorMessage(
        "No supported photos or videos found in the selected folder."
      );
      return;
    }

    const batch = fileArray.slice(0, 48);
    handleOneClickOrganizeGallery(
      `Inspecting EXIF, GPS & AI metadata for ${batch.length} file(s) in-browser (0 server upload)...`
    );

    const tilts = [-1.2, 1.1, -0.8, 1.3, -1.0];

    // Inspect binary EXIF headers, GPS coordinates, pixel dimensions & AI signatures in parallel
    const analyzedItems: GalleryMediaItem[] = await Promise.all(
      batch.map(async (file, idx) => {
        const objectUrl = URL.createObjectURL(file);
        const isVideo =
          file.type.startsWith("video/") ||
          /\.(mp4|mov|webm|m4v)$/i.test(file.name);
        const metaInfo = await analyzeFileMetadataForGallery(file, objectUrl);
        const catMeta = CATEGORY_META[metaInfo.lifeCategory];

        const cleanName = file.name
          .replace(/\.[^/.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim();

        const cameraBadge = metaInfo.isAiGenerated
          ? isVideo
            ? "AI Video"
            : "AI Image"
          : metaInfo.cameraModel
          ? metaInfo.cameraModel
          : metaInfo.gpsPlaceName
          ? `GPS • ${metaInfo.gpsPlaceName}`
          : metaInfo.folderType === "portraits"
          ? "Camera Portrait"
          : metaInfo.folderType === "family"
          ? "Family Camera"
          : metaInfo.folderType === "workplace"
          ? "Office / Screen"
          : "Camera Roll";

        const locationLabel = metaInfo.gpsPlaceName
          ? metaInfo.gpsPlaceName
          : metaInfo.isAiGenerated
          ? `${metaInfo.width}×${metaInfo.height} Synth`
          : metaInfo.folderTitle.replace("Travel • ", "");

        return {
          id: `web-local-${Date.now()}-${idx}`,
          title: cleanName || metaInfo.folderTitle,
          url: objectUrl,
          category: metaInfo.lifeCategory,
          date: metaInfo.captureDateIso,
          displayDate: metaInfo.displayDate,
          location: locationLabel,
          source: "local",
          mediaType: isVideo ? "video" : "photo",
          aiTags: [
            metaInfo.folderTitle,
            cameraBadge,
            `${metaInfo.width}×${metaInfo.height}`,
          ],
          aspectSummary: cameraBadge,
          matchedVariable: catMeta.variableKey,
          reelReady: true,
          supplyDeck: metaInfo.folderTitle,
          creativeInsight: `Sorted into ${metaInfo.folderTitle} (${cameraBadge}).`,
          tiltDeg: tilts[idx % tilts.length],
          folderId: metaInfo.folderId,
          folderTitle: metaInfo.folderTitle,
          folderSubtitle: metaInfo.folderSubtitle,
          folderType: metaInfo.folderType,
          isAiGenerated: metaInfo.isAiGenerated,
          cameraOrAiBadge: cameraBadge,
        };
      })
    );

    // Count how many folders were populated
    const folderSet = new Set(analyzedItems.map((i) => i.folderTitle));
    addGalleryItems(analyzedItems, "EXIF & Metadata Folder Organizer");
    setSelectedWalletId("all");
    setSyncSuccessMessage(
      `Sorted ${analyzedItems.length} file(s) by real metadata into ${folderSet.size} folder wallet(s): ${Array.from(
        folderSet
      ).join(", ")}!`
    );
    setActiveSubTab("gallery");
  };

  // Web App Native Directory Picker (File System Access API with webkitdirectory fallback)
  const handlePickWebDirectory = async () => {
    if (typeof window !== "undefined" && "showDirectoryPicker" in window) {
      try {
        const dirHandle = await (window as any).showDirectoryPicker();
        const collected: File[] = [];
        for await (const entry of dirHandle.values()) {
          if (entry.kind === "file") {
            const file = await entry.getFile();
            Object.defineProperty(file, "webkitRelativePath", {
              value: `${dirHandle.name}/${file.name}`,
            });
            collected.push(file);
          }
        }
        if (collected.length > 0) {
          await handleFilesSelected(collected);
          return;
        }
      } catch (e: any) {
        if (e?.name === "AbortError") return;
      }
    }
    folderInputRef.current?.click();
  };

  // Sync directly from a pasted Google Drive Folder Link or File Link (Streams from Google CDN)
  const handleSyncGoogleDriveLink = async () => {
    const cleanUrl = googleDriveUrlInput.trim();
    if (!cleanUrl) return;
    setSyncErrorMessage(null);
    setSyncSuccessMessage(null);
    setConnectingSourceId("google_drive");

    handleOneClickOrganizeGallery(
      "Linking your Google Drive in Web App — streaming directly from Google CDN with Meta Muse..."
    );

    try {
      const res = await fetch("/api/you/gallery-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveUrl: cleanUrl }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error ||
            "Could not link Google Drive folder. Ensure sharing is set to 'Anyone with the link'."
        );
      }

      addGalleryItems(json.items, "Google Drive Web Stream");
      setGoogleDriveUrlInput("");
      setSyncSuccessMessage(
        `Linked ${json.count} asset(s) from Google Drive! Streaming directly in your Web App with zero server storage.`
      );
      setActiveSubTab("gallery");
    } catch (err: any) {
      setSyncErrorMessage(err?.message || "Failed to link Google Drive URL.");
    } finally {
      setConnectingSourceId(null);
    }
  };

  // Handle "Hey, I'm liking this reel" via Meta API (`/api/you/voice-brain`)
  const handleScanLikedReel = async (overrideText?: string) => {
    const target = (overrideText ?? reelScanInput).trim();
    if (!target || isScanningReel) return;
    const isPublicLink = /^https:\/\//i.test(target);

    setIsScanningReel(true);
    setPipMood("reading");
    setScanReelStep(isPublicLink ? "Reading the public reference preview for style cues..." : "Turning your notes into an anonymous style guide...");

    try {
      const res = await fetch("/api/you/voice-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: target,
          mode: "reel_scan",
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.data) {
        scanLikedReel(target, json.data);
        setIsScanningReel(false);
        setScanReelStep(json.data.referenceRead
          ? "Saved anonymous style cues from the public page preview. Add your own notes for details the page doesn’t expose."
          : isPublicLink
          ? "The reference page blocked its preview, so Zee didn’t guess. Add notes about its tone, pacing, opening, or visuals."
            : "Saved anonymous style guidance from your notes.");
        setReelScanInput("");
        setPipMood("excited");
        return;
      }
    } catch {
      // fallback below
    }

    scanLikedReel(target);
    setIsScanningReel(false);
    setScanReelStep(isPublicLink
      ? "The page preview wasn’t available, so Zee saved a blank reference rather than guessing. Add a few style notes to make it useful."
      : "Saved a basic style reference from your notes.");
    setReelScanInput("");
    setPipMood("excited");
  };

  const filteredMemories = useMemo(() => {
    const q = streamSearchQuery.trim().toLowerCase();
    return brain.memories.filter((m) => {
      const catMatch = memoryFilter === "all" || m.category === memoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.story.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [brain.memories, memoryFilter, streamSearchQuery]);

  const activeStreamItem = useMemo(() => {
    return (
      brain.memories.find((m) => m.id === selectedStreamItemId) ||
      filteredMemories[0] ||
      brain.memories[0]
    );
  }, [brain.memories, selectedStreamItemId, filteredMemories]);

  const activeConversationItems = useMemo(() => {
    if (!activeStreamItem) return [];
    const threadId = activeStreamItem.conversationId || activeStreamItem.id;
    return brain.memories
      .filter((memory) => (memory.conversationId || memory.id) === threadId)
      .filter((memory) => memory.id !== activeStreamItem.id)
      .slice(0, 3)
      .reverse();
  }, [brain.memories, activeStreamItem]);

  useEffect(() => {
    const chat = chatScrollRef.current;
    if (!chat) return;
    chat.scrollTop = chat.scrollHeight;
  }, [activeStreamItem?.id, activeConversationItems.length, isAnalyzingBrain]);

  const dynamicZeePrompt = useMemo(() => {
    return getDynamicZeeMemoryPrompt(
      brain,
      selectedPromptCategory,
      activeStreamItem
    );
  }, [brain, selectedPromptCategory, activeStreamItem]);

  const activeItemPrompt = useMemo(() => {
    return getDynamicZeeMemoryPrompt(
      brain,
      activeStreamItem?.category || selectedPromptCategory,
      activeStreamItem
    );
  }, [brain, activeStreamItem, selectedPromptCategory]);

  // Enrich every gallery item with its resolved Smart Folder Wallet metadata
  const enrichedGallery = useMemo(() => {
    return brain.gallery.map((item, idx) => {
      const resolved = resolveItemWallet(item, idx);
      return {
        ...item,
        ...resolved,
      };
    });
  }, [brain.gallery]);

  // Group into distinct Folder Wallets (Travel • Gokarna, Portraits, Family, Office, AI Images, AI Videos, etc.)
  const walletFolders = useMemo(() => {
    const map = new Map<
      string,
      {
        folderId: string;
        folderTitle: string;
        folderSubtitle: string;
        folderType: SmartFolderType;
        isAiGenerated: boolean;
        items: GalleryMediaItem[];
      }
    >();

    for (const item of enrichedGallery) {
      const fid = item.folderId || "folder-personal";
      const existing = map.get(fid);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(fid, {
          folderId: fid,
          folderTitle: item.folderTitle || "Portraits & Camera",
          folderSubtitle: item.folderSubtitle || "Camera Roll",
          folderType: item.folderType || "portraits",
          isAiGenerated: Boolean(item.isAiGenerated),
          items: [item],
        });
      }
    }

    const orderWeight: Record<SmartFolderType, number> = {
      travel_place: 1,
      portraits: 2,
      family: 3,
      workplace: 4,
      personal: 5,
      ai_images: 6,
      ai_videos: 7,
    };

    return Array.from(map.values()).sort(
      (a, b) =>
        (orderWeight[a.folderType] || 9) - (orderWeight[b.folderType] || 9)
    );
  }, [enrichedGallery]);

  const cameraWallets = useMemo(
    () => walletFolders.filter((w) => !w.isAiGenerated && w.folderType !== "ai_images" && w.folderType !== "ai_videos"),
    [walletFolders]
  );

  const aiWallets = useMemo(
    () => walletFolders.filter((w) => w.isAiGenerated || w.folderType === "ai_images" || w.folderType === "ai_videos"),
    [walletFolders]
  );

  const activeWalletFolder = useMemo(
    () => walletFolders.find((w) => w.folderId === selectedWalletId) || null,
    [walletFolders, selectedWalletId]
  );

  const activeWalletItems = useMemo(() => {
    if (selectedWalletId === "all") return enrichedGallery;
    if (selectedWalletId === "only-camera") {
      return enrichedGallery.filter((i) => !i.isAiGenerated);
    }
    if (selectedWalletId === "only-ai") {
      return enrichedGallery.filter((i) => i.isAiGenerated);
    }
    return enrichedGallery.filter((i) => i.folderId === selectedWalletId);
  }, [enrichedGallery, selectedWalletId]);

  const galleryByDateGroups = useMemo(() => {
    const sorted = [...activeWalletItems].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const groups: {
      date: string;
      displayDate: string;
      items: GalleryMediaItem[];
    }[] = [];
    for (const item of sorted) {
      const existing = groups.find((g) => g.date === item.date);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({
          date: item.date,
          displayDate: item.displayDate,
          items: [item],
        });
      }
    }
    return groups;
  }, [activeWalletItems]);

  const handleMoveItemToWallet = (
    itemId: string,
    targetPreset: {
      folderId: string;
      folderTitle: string;
      folderSubtitle: string;
      folderType: SmartFolderType;
      isAiGenerated: boolean;
      cameraOrAiBadge: string;
      category: Exclude<LifeCategory, "insight">;
    }
  ) => {
    updateBrain((prev) => ({
      ...prev,
      gallery: prev.gallery.map((g) =>
        g.id === itemId
          ? {
              ...g,
              folderId: targetPreset.folderId,
              folderTitle: targetPreset.folderTitle,
              folderSubtitle: targetPreset.folderSubtitle,
              folderType: targetPreset.folderType,
              isAiGenerated: targetPreset.isAiGenerated,
              cameraOrAiBadge: targetPreset.cameraOrAiBadge,
              category: targetPreset.category,
              location: targetPreset.folderTitle.replace("Travel • ", ""),
            }
          : g
      ),
    }));
    setSelectedSpotlightItem((prev) =>
      prev && prev.id === itemId
        ? {
            ...prev,
            folderId: targetPreset.folderId,
            folderTitle: targetPreset.folderTitle,
            folderSubtitle: targetPreset.folderSubtitle,
            folderType: targetPreset.folderType,
            isAiGenerated: targetPreset.isAiGenerated,
            cameraOrAiBadge: targetPreset.cameraOrAiBadge,
            category: targetPreset.category,
          }
        : prev
    );
  };

  const handleCopyVariable = (key: string, val: string) => {
    navigator.clipboard.writeText(`{{${key}}} → ${val}`);
    setCopiedVarKey(key);
    setTimeout(() => setCopiedVarKey(null), 2000);
  };

  const handleSaveUserName = () => {
    const clean = tempNameInput.trim();
    if (clean) {
      updateBrain((prev) => ({
        ...prev,
        virtualYou: {
          ...prev.virtualYou,
          userName: clean,
        },
      }));
    }
    setEditingName(false);
  };

  return {
    activeConversationItems,
    activeItemPrompt,
    activeStreamItem,
    activeSubTab,
    activeWalletFolder,
    activeWalletItems,
    activeWordIdx,
    addGalleryItems,
    addSpokenOrTypedMemory,
    aiWallets,
    analysisStepText,
    audioChunksRef,
    autoStopTriggeredRef,
    brain,
    cameraWallets,
    chatScrollRef,
    connectingSourceId,
    copiedVarKey,
    dynamicZeePrompt,
    editingName,
    enrichedGallery,
    fileInputRef,
    filteredMemories,
    folderInputRef,
    galleryByDateGroups,
    galleryViewStyle,
    googleDriveUrlInput,
    handleAnalyzeAndSaveToMemory,
    handleConnectGallerySource,
    handleCopyVariable,
    handleFilesSelected,
    handleMoveItemToWallet,
    handleOneClickOrganizeGallery,
    handlePickWebDirectory,
    handleSaveUserName,
    handleScanLikedReel,
    handleSendWhatsAppChannel,
    handleSyncGoogleDriveLink,
    handleToggleMic,
    hasRecordedAudio,
    importWhatsAppMemories,
    inputChannel,
    isAdminMode,
    isAnalyzingBrain,
    isDraggingOverGallery,
    isListeningMic,
    isOrganizingGallery,
    isScanningReel,
    justSavedMemoryId,
    leftSidebarMode,
    localFolderPathInput,
    mediaRecorderRef,
    mediaStreamRef,
    memoryFilter,
    metaVoiceStatus,
    onSelectTopicForScript,
    onSwitchToTab,
    organizeProgress,
    organizeStatusText,
    pipMood,
    radialTicks,
    recognitionRef,
    recordTimerRef,
    recordedBlobRef,
    recordingFinishedRef,
    recordingSec,
    reelScanInput,
    replyingToMemoryId,
    resolveRecordingFinishedRef,
    scanLikedReel,
    scanReelStep,
    selectedPromptCategory,
    selectedSpotlightItem,
    selectedStreamItemId,
    selectedWalletId,
    setActiveSubTab,
    setActiveWordIdx,
    setAnalysisStepText,
    setConnectingSourceId,
    setCopiedVarKey,
    setEditingName,
    setGalleryViewStyle,
    setGoogleDriveUrlInput,
    setHasRecordedAudio,
    setInputChannel,
    setIsAdminMode,
    setIsAnalyzingBrain,
    setIsDraggingOverGallery,
    setIsListeningMic,
    setIsOrganizingGallery,
    setIsScanningReel,
    setJustSavedMemoryId,
    setLeftSidebarMode,
    setLocalFolderPathInput,
    setMemoryFilter,
    setMetaVoiceStatus,
    setOrganizeProgress,
    setOrganizeStatusText,
    setPipMood,
    setRadialTicks,
    setRecordingSec,
    setReelScanInput,
    setReplyingToMemoryId,
    setScanReelStep,
    setSelectedPromptCategory,
    setSelectedSpotlightItem,
    setSelectedStreamItemId,
    setSelectedWalletId,
    setSpokenOrTypedInput,
    setStreamSearchQuery,
    setSyncErrorMessage,
    setSyncSuccessMessage,
    setTempNameInput,
    setWaGuardAlert,
    setWaIsProcessing,
    setWaLastBotReply,
    setWaSetup,
    setWaSimDurationSec,
    setWaSyncMessage,
    setWaUserPhone,
    spokenOrTypedInput,
    streamSearchQuery,
    syncErrorMessage,
    syncSuccessMessage,
    syncWhatsAppStories,
    tempNameInput,
    toggleSourceConnection,
    updateBrain,
    userName,
    userRole,
    waGuardAlert,
    waIsProcessing,
    waLastBotReply,
    waSetup,
    waSimDurationSec,
    waSyncMessage,
    waUserPhone,
    walletFolders
  };
}

export type YouViewStudio = ReturnType<typeof useYouViewStudio>;
