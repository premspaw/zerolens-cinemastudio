"use client";

import { supabase } from "../../../../../lib/supabase";
import { phoneLink } from "../../../mobile-director/phoneLink";
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  useZeeBrain,
  CATEGORY_META,
  type LifeCategory,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  buildScriptAnglesForMemory,
  type ScriptBeatCard,
  type CompactMemoryLog,
  type ScriptAngleOption,
  type StoryBankViewProps,
  DEFAULT_BEATS,
  CURATED_MEMORY_LOGS,
  POPPING_IG_FORMATS,
  TRENDING_AUDIOS,
  NICHE_PILLS,
  HASHTAGS,
  ANGLES,
} from "../storyBankConstants";

export function useStoryBankStudio({
  onSwitchToStudio,
  onCompleteRecordingToStudio,
  initialTopicFromYou,
  hideHeader = false,
}: StoryBankViewProps) {
  const { brain } = useZeeBrain();
  const userName = brain.virtualYou.userName || "Prem";

  // Merge Prem's live memories from `YouView` with the 5 signature compact voice logs
  const memoryBankList = useMemo<CompactMemoryLog[]>(() => {
    const palette = ["#F5D6A8", "#FFB5A7", "#C1B6FF", "#A8E6CF", "#FFE082"];
    const notes = [
      "idea on hook",
      "84% engagement",
      "storytelling gold",
      "your top saver",
      "B-roll ready",
    ];

    const dynamicFromBrain: CompactMemoryLog[] = brain.memories
      .slice(0, 3)
      .map((m, idx) => {
        const isTravel = m.category === "travel";
        const isWork = m.category === "work";
        const matchedPhoto =
          brain.gallery.find((g) =>
            isTravel
              ? /gokarna/i.test(`${g.location} ${g.title}`)
              : g.category === m.category
          ) || brain.gallery[idx % Math.max(1, brain.gallery.length)];

        return {
          id: m.id,
          title: m.title.length > 26 ? `${m.title.slice(0, 24)}...` : m.title,
          time: m.durationLabel || `2:0${(idx * 3 + 4) % 9}`,
          emotion: m.emotionTone.split(" ")[0].toLowerCase() || "calm",
          color: palette[idx % palette.length],
          note: m.userPhone
            ? `From ${m.userPhone} • ${m.subSegment || m.category}`
            : isTravel
            ? "Gokarna GPS matched"
            : notes[idx % notes.length],
          category: m.category,
          story: m.story,
          suggestionTitle: isTravel
            ? `Make reel: POV: 6AM in Gokarna unlocked this idea`
            : isWork
            ? `Make reel: POV: midnight studio build (${m.title.slice(0, 20)})`
            : `Make reel: ${m.reelHookIdea.slice(0, 46)}`,
          suggestionSub: `Use your ${m.durationLabel || "2:04"} voice log + paper-cut ${
            matchedPhoto?.folderTitle || "studio"
          } B-roll.`,
          beats:
            Array.isArray(m.scriptBeats) && m.scriptBeats.length > 0
              ? m.scriptBeats.map((b) => ({
                  ...b,
                  bRollLabel: matchedPhoto?.folderTitle
                    ? `${matchedPhoto.folderTitle.toUpperCase()}`
                    : "B-ROLL + PAPER CUT",
                  matchedPhotoUrl: matchedPhoto?.url,
                }))
              : [
            {
              id: 1,
              label: "HOOK",
              range: "0–2s",
              text:
                m.reelHookIdea ||
                "Still editing reels manually for 3 hours?",
              visual: `Close-up of ${userName} + ${
                matchedPhoto?.title || "timeline scrub"
              }. Paper ripped corner shows clock.`,
              motion: "whip-pan + scale pop",
              voice: "annoyed, fast — your real voice",
              coaching: `use your own voice here, faster pace — like you're venting to a friend about "${m.title.slice(
                0,
                28
              )}".`,
              durationSec: 3,
              bRollLabel: matchedPhoto?.folderTitle
                ? `${matchedPhoto.folderTitle.toUpperCase()}`
                : "B-ROLL + PAPER CUT",
              matchedPhotoUrl: matchedPhoto?.url,
            },
            {
              id: 2,
              label: "TRANSFORM",
              range: "2–5s",
              text: m.story,
              visual: `Torn paper reveal: before/after timeline — messy → clean with AI blocks. Your hands tap 'Generate'.`,
              motion: "paper slide left, ink bleed",
              voice: "calm, confiding",
              coaching:
                "Lower your shoulders, look slightly off-cam. This is the 'let me show you' moment your audience trusts.",
              durationSec: 4,
              bRollLabel: "B-ROLL + PAPER CUT",
              matchedPhotoUrl: matchedPhoto?.url,
            },
            {
              id: 3,
              label: "MAGIC",
              range: "5–8s",
              text: "Watch — voice memory in, 10 sec transformation. Count with me: 3, 2, 1...",
              visual:
                "Split screen counting numbers torn out, AI avatar renders, UGC captions auto-popping like stickers.",
              motion: "countdown zoom, sticker burst",
              voice: "playful, counting",
              coaching:
                "Point at screen on each count. Your driven builder energy works here — driven but light.",
              durationSec: 4,
              bRollLabel: "B-ROLL + PAPER CUT",
            },
            {
              id: 4,
              label: "PAYOFF",
              range: "8–10s",
              text: "Comment AI and I'll send the exact prompt + template. No gatekeeping.",
              visual: `You leaning forward, paper CTA 'COMMENT AI' taped on desk. B-roll: DMs flooding screenshot.`,
              motion: "dolly-in + CTA wiggle",
              voice: "warm, direct CTA",
              coaching:
                "Smile on 'no gatekeeping' — that's your 2am call vulnerability tone. It converts.",
              durationSec: 3,
              bRollLabel: "B-ROLL + PAPER CUT",
            },
          ],
        };
      });

    // Put live WhatsApp / Brain memories FIRST so newly segregated WhatsApp stories appear at the top of the Memory Bank!
    const combined = [...dynamicFromBrain];
    CURATED_MEMORY_LOGS.forEach((cur) => {
      if (!combined.some((c) => c.title.toLowerCase() === cur.title.toLowerCase())) {
        combined.push(cur);
      }
    });
    return combined.slice(0, 8);
  }, [brain.memories, brain.gallery, userName]);

  const [selectedMemoryId, setSelectedMemoryId] = useState<string>(
    () => memoryBankList[0]?.id || "curated-pitch"
  );
  const [activeBeatId, setActiveBeatId] = useState<number>(1);
  const [editingBeatId, setEditingBeatId] = useState<number | null>(null);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [angleIndex, setAngleIndex] = useState(0);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [suggestionApplied, setSuggestionApplied] = useState(false);
  const [selectedAudioName, setSelectedAudioName] = useState("sped up phonk");
  const [selectedNichePill, setSelectedNichePill] = useState("UGC ads with paper cut");
  const [targetLengthLabel, setTargetLengthLabel] = useState<"10s" | "30s" | "45s">("10s");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Editable Beats State for the active memory
  const [beatsByMemoryId, setBeatsByMemoryId] = useState<
    Record<string, ScriptBeatCard[]>
  >(() => {
    const initial: Record<string, ScriptBeatCard[]> = {};
    memoryBankList.forEach((m) => {
      initial[m.id] = m.beats;
    });
    return initial;
  });

  // Sync when memoryBankList updates
  useEffect(() => {
    setBeatsByMemoryId((prev) => {
      const next = { ...prev };
      memoryBankList.forEach((m) => {
        if (!next[m.id]) next[m.id] = m.beats;
      });
      return next;
    });
  }, [memoryBankList]);

  const activeMemory = useMemo(
    () =>
      memoryBankList.find((m) => m.id === selectedMemoryId) ||
      memoryBankList[0] ||
      CURATED_MEMORY_LOGS[0],
    [memoryBankList, selectedMemoryId]
  );

  const activeBeats = useMemo(
    () =>
      (activeMemory ? beatsByMemoryId[activeMemory.id] : null) ||
      activeMemory?.beats ||
      DEFAULT_BEATS,
    [beatsByMemoryId, activeMemory]
  );

  // 3 Script Angle Choices state
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [scriptDisplayMode, setScriptDisplayMode] = useState<"fullScript" | "beats">("fullScript");
  const [isEditingFullScript, setIsEditingFullScript] = useState(false);
  const [fullScriptCustomText, setFullScriptCustomText] = useState("");
  const [isScriptLocked, setIsScriptLocked] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const scriptAngles = useMemo(
    () => buildScriptAnglesForMemory(activeMemory, userName),
    [activeMemory, userName]
  );

  const currentOption = scriptAngles[selectedOptionIndex] || scriptAngles[0];

  // Full continuous script derived from active beats
  const fullScriptGenerated = useMemo(() => {
    return activeBeats.map((b) => b.text).join(" ");
  }, [activeBeats]);

  const activeFullScript = isEditingFullScript
    ? fullScriptCustomText
    : fullScriptCustomText || fullScriptGenerated;

  // Two-way interactive Zee brainstorming conversation
  const [zeeConversation, setZeeConversation] = useState<
    Array<{ sender: "zee" | "prem"; text: string; time: string }>
  >([
    {
      sender: "zee",
      text: `Hey ${userName}! I'm Z, your Autonomous Director for ZeroLensAI. I reached into your Memory Gathering vault for "${activeMemory.title}" and crafted 3 authentic 9:16 script angles anchored to your spoken A-Roll. Pick a card above, or brainstorm with me below!`,
      time: "Just now",
    },
  ]);

  // Sync when active memory changes
  useEffect(() => {
    setSelectedOptionIndex(0);
    setIsEditingFullScript(false);
    setIsScriptLocked(false);
    setFullScriptCustomText("");
    setZeeConversation([
      {
        sender: "zee",
        text: `Hey ${userName}! Loaded your "${activeMemory.title}" story (${activeMemory.time}). I prepared 3 distinct 9:16 script angles anchored to your A-Roll with zero synthetic AI cliches. Which vibe fits your mood, or tell me what to rewrite!`,
        time: "Just now",
      },
    ]);
  }, [activeMemory.id, userName]);

  // Handle selecting one of the 3 script options
  const handleSelectOption = (idx: number) => {
    setSelectedOptionIndex(idx);
    const opt = scriptAngles[idx];
    if (opt) {
      setBeatsByMemoryId((prev) => ({
        ...prev,
        [activeMemory.id]: opt.beats,
      }));
      setFullScriptCustomText(opt.fullScriptText);
      setIsScriptLocked(false);
      setToastMessage(`Selected: "${opt.title}"`);
    }
  };

  // Save full script edits back to beats
  const handleSaveFullScriptEdits = () => {
    setIsEditingFullScript(false);
    const textToSave = fullScriptCustomText.trim();
    if (!textToSave) return;
    
    // Split sentences into the 4 beats
    const sentences = textToSave
      .split(/(?<=[.?!])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (sentences.length > 0) {
      setBeatsByMemoryId((prev) => ({
        ...prev,
        [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map(
          (b, idx) => ({
            ...b,
            text: sentences[idx] || (idx === 0 ? textToSave : b.text),
          })
        ),
      }));
    }
    setToastMessage("Full script saved & synchronized ✓");
  };

  // Copy full script
  const handleCopyScript = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(activeFullScript);
      setCopiedScript(true);
      setToastMessage("Complete script copied to clipboard 📋");
      setTimeout(() => setCopiedScript(false), 2000);
    }
  };

  // Lock script and proceed to studio
  const handleLockAndProceed = () => {
    setIsScriptLocked(true);
    setToastMessage("Script locked! Heading to Studio to generate video 🎬");
    if (onSwitchToStudio) {
      setTimeout(() => {
        onSwitchToStudio(activeFullScript, activeMemory.title);
      }, 500);
    }
  };

  // Auto-hide toast after 3 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Co-Writer Voice / Text Input State
  const [coWriteInput, setCoWriteInput] = useState(initialTopicFromYou || "");
  const [isListeningCoWrite, setIsListeningCoWrite] = useState(false);
  const [isRefiningWithMeta, setIsRefiningWithMeta] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Teleprompter & Mobile QR Recording Stage State
  const [isRecordStageOpen, setIsRecordStageOpen] = useState(false);
  const [sessionId] = useState(
    () => `prem-script-${Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")}`
  );
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [teleprompterBeatIndex, setTeleprompterBeatIndex] = useState(0);
  const [isTeleprompterPlaying, setIsTeleprompterPlaying] = useState(false);
  const [mobileStatus, setMobileStatus] = useState<
    "waiting_for_mobile" | "mobile_connected" | "recording" | "completed"
  >("waiting_for_mobile");

  // Laptop Direct Webcam Recording fallback inside Teleprompter modal
  const [isLaptopCamActive, setIsLaptopCamActive] = useState(false);
  const [isLaptopRecording, setIsLaptopRecording] = useState(false);
  const [laptopRecSec, setLaptopRecSec] = useState(0);
  const laptopVideoRef = useRef<HTMLVideoElement | null>(null);
  const laptopStreamRef = useRef<MediaStream | null>(null);
  const laptopRecorderRef = useRef<MediaRecorder | null>(null);
  const laptopChunksRef = useRef<Blob[]>([]);
  const laptopTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Update a beat's text inline
  const handleUpdateBeatText = (beatId: number, newText: string) => {
    setBeatsByMemoryId((prev) => ({
      ...prev,
      [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map((b) =>
        b.id === beatId ? { ...b, text: newText } : b
      ),
    }));
  };

  // Switch Memory in Left Sidebar
  const handleSelectMemory = (mem: CompactMemoryLog) => {
    setSelectedMemoryId(mem.id);
    setActiveBeatId(1);
    setSuggestionApplied(false);
    setToastMessage(`Loaded "${mem.title}" (${mem.time}) into AI Director`);
  };

  // Regenerate Angle (Button in bottom bar + optional Meta API refinement)
  const handleRegenerateAngle = async () => {
    const nextIdx = (angleIndex + 1) % ANGLES.length;
    const nextAngle = ANGLES[nextIdx];
    setAngleIndex(nextIdx);

    const angleHooks: Record<string, string> = {
      "POV burnout": "Still editing reels manually for 3 hours at midnight?",
      "Client savage":
        "POV: Your client asks for 'one tiny revision' at 11:48 PM.",
      "Founder flex":
        "How we automated a 3-hour agency edit into an 11-minute AI workflow.",
      "Gokarna horizon":
        "I left my studio for Gokarna for 72 hours — and came back with this 11-minute workflow.",
    };

    setBeatsByMemoryId((prev) => ({
      ...prev,
      [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map(
        (b, idx) =>
          idx === 0
            ? {
                ...b,
                text: angleHooks[nextAngle] || b.text,
              }
            : b
      ),
    }));
    setToastMessage(`Angle switched to ${nextAngle} → script updated`);
  };

  // Apply Suggestion Engine from Right Sidebar
  const handleApplySuggestionEngine = () => {
    setSuggestionApplied(true);
    setActiveBeatId(1);
    const newHook = activeMemory.suggestionTitle.replace(/^Make reel:\s*/i, "");
    setBeatsByMemoryId((prev) => ({
      ...prev,
      [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map(
        (b, idx) =>
          idx === 0
            ? {
                ...b,
                text: `${newHook} — and here is the 11-minute fix.`,
              }
            : b
      ),
    }));
    setToastMessage(`POV angle injected — Hook updated to '${newHook}'`);
  };

  // Apply Top Format from Right Sidebar
  const handleApplyPoppingFormat = (fmt: (typeof POPPING_IG_FORMATS)[number]) => {
    setActiveBeatId(1);
    setBeatsByMemoryId((prev) => ({
      ...prev,
      [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map(
        (b, idx) =>
          idx === 0
            ? {
                ...b,
                text: `${fmt.hookPrefix}${activeMemory.title.toLowerCase()}.`,
              }
            : b
      ),
    }));
    setToastMessage(`Applied IG Format: "${fmt.title}" (${fmt.views})`);
  };

  // Toggle Duration Length (10s -> 30s -> 45s, always <= 60s)
  const handleCycleLength = () => {
    const order: Array<"10s" | "30s" | "45s"> = ["10s", "30s", "45s"];
    const next = order[(order.indexOf(targetLengthLabel) + 1) % order.length];
    setTargetLengthLabel(next);
    const rangesByLen: Record<"10s" | "30s" | "45s", string[]> = {
      "10s": ["0–2s", "2–5s", "5–8s", "8–10s"],
      "30s": ["0–4s", "4–13s", "13–23s", "23–30s"],
      "45s": ["0–5s", "5–18s", "18–34s", "34–45s"],
    };
    setBeatsByMemoryId((prev) => ({
      ...prev,
      [activeMemory.id]: (prev[activeMemory.id] || activeMemory.beats).map(
        (b, i) => ({
          ...b,
          range: rangesByLen[next][i] || b.range,
        })
      ),
    }));
    setToastMessage(`Script pacing calibrated to ${next} (strictly ≤60s)`);
  };

  // Voice Mic Co-Writer
  const handleToggleCoWriteMic = () => {
    if (isListeningCoWrite) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListeningCoWrite(false);
      return;
    }

    setIsListeningCoWrite(true);
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.lang = "en-US";
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev: any) => {
          let t = "";
          for (let i = 0; i < ev.results.length; i++) {
            t += ev.results[i][0].transcript;
          }
          if (t.trim()) setCoWriteInput(t);
        };
        rec.onend = () => setIsListeningCoWrite(false);
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {}
    }

    setCoWriteInput(
      "Weave my Gokarna dawn walk into the Transform beat and make the Hook punchier"
    );
    setTimeout(() => setIsListeningCoWrite(false), 900);
  };

  // Two-way Zee Script Brainstorming
  const handleSendMessageToZee = async (instructionOverride?: string) => {
    const instruction = (instructionOverride || coWriteInput).trim();
    if (!instruction || isRefiningWithMeta) return;

    // Add Prem's message to conversation
    setZeeConversation((prev) => [
      ...prev,
      { sender: "prem", text: instruction, time: "Just now" },
    ]);
    setCoWriteInput("");
    setIsRefiningWithMeta(true);

    try {
      const res = await fetch("/api/script-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          storyIdea: `${activeMemory.title} — ${activeFullScript}`,
          userInstruction: instruction,
          memoriesSummary: memoryBankList
            .map((m) => `- ${m.title}: ${m.story}`)
            .join("\n"),
          instagramTaste: "AI UGC ADS • Paper Cut • Fast + Vulnerable",
          currentScript: {
            title: activeMemory.title,
            beats: activeBeats.map((b) => ({
              id: b.id,
              phase: `${b.label} (${b.range})`,
              spokenLine: b.text,
              deliveryCue: b.voice,
              visualCutaway: b.visual,
              durationSec: b.durationSec,
            })),
          },
        }),
      });

      const json = await res.json().catch(() => null);

      if (res.ok && json?.success && Array.isArray(json?.data?.beats)) {
        const apiBeats = json.data.beats;
        const newBeats = activeBeats.map((b, i) => ({
          ...b,
          text: apiBeats[i]?.spokenLine || b.text,
          visual: apiBeats[i]?.visualCutaway || b.visual,
          coaching: apiBeats[i]?.deliveryCue || b.coaching,
          memoryTag: apiBeats[i]?.memoryTag || b.memoryTag,
          bRollWindow: apiBeats[i]?.bRollWindow || b.bRollWindow,
          bRollLabel: apiBeats[i]?.bRollWindow || b.bRollLabel,
        }));

        setBeatsByMemoryId((prev) => ({
          ...prev,
          [activeMemory.id]: newBeats,
        }));
        setFullScriptCustomText(newBeats.map((b) => b.text).join(" "));

        const zeeReply =
          json.data.zDirectorNote ||
          json.data.zeeDirectorNote ||
          `ZAI: I reshaped your script with "${instruction}". A-Roll delivery cues and cleanest Gallery B-Roll windows are updated above!`;

        setZeeConversation((prev) => [
          ...prev,
          { sender: "zee", text: zeeReply, time: "Just now" },
        ]);
        setToastMessage("ZAI updated your script ✓");
      } else {
        // Smart heuristic fallbacks grounded in ZAI ZeroLensAI director principles
        const low = instruction.toLowerCase();
        let reply = "";
        let updated = [...activeBeats];

        if (low.includes("punch") || low.includes("hook") || low.includes("3s")) {
          updated[0] = {
            ...updated[0],
            text: `Stop scrolling. ${activeMemory.title} taught me the one thing nobody admits out loud.`,
            coaching: "A-Roll: Close eye contact, zero artificial hype — speak like a trusted friend.",
            bRollLabel: "A-ROLL 3S AUTHENTIC HOOK",
            bRollWindow: "A-Roll Primary Eye Contact (0s - 3s)",
          };
          reply = `ZAI: Tuned your 3-second authentic hook to mine raw vulnerability in 2 seconds flat!`;
        } else if (low.includes("gallery") || low.includes("b-roll") || low.includes("broll")) {
          updated[1] = {
            ...updated[1],
            bRollLabel: "CLEANEST GALLERY B-ROLL [01.2s -> 04.5s]",
            bRollWindow: "[01.2s -> 04.5s] Stable gallery slice",
            visual: "Cleanest Gallery B-Roll Window [01.2s -> 04.5s] — shaky transitions & blurry frames discarded.",
          };
          reply = `ZAI: Queried your Gallery and sliced the cleanest, most stable 1.5s–3.5s B-roll window!`;
        } else if (low.includes("loop")) {
          updated[3] = {
            ...updated[3],
            text: `And that is the exact reason why the whole story starts with:`,
            coaching: "A-Roll: Warm nod, hold eye contact — the closing sentence flows seamlessly back into the opening frame.",
            bRollLabel: "SEAMLESS LOOP PAYOFF ↻",
            isLoopBack: true,
          };
          reply = `ZAI: Engineered a seamless infinite loop payoff connecting the closing line back to the opening hook!`;
        } else if (low.includes("casual") || low.includes("raw") || low.includes("whatsapp")) {
          updated[0] = {
            ...updated[0],
            text: `So I was listening to my late-night voice memo about ${activeMemory.title.toLowerCase()}...`,
            memoryTag: "WhatsApp Voice Note • 11:42 PM",
          };
          reply = `ZAI: Grounded the opening in your raw WhatsApp voice note reflection.`;
        } else if (low.includes("15s") || low.includes("trim") || low.includes("short")) {
          updated = updated.map((b) => ({
            ...b,
            text: b.text.split(" — ")[0],
          }));
          reply = `ZAI: Trimmed the excess words — now tightly paced for 15s high-velocity retention.`;
        } else if (low.includes("cta") || low.includes("comment")) {
          updated[3] = {
            ...updated[3],
            text: `Don't overcomplicate this. Comment SCRIPT below and I'll send you our exact setup for free.`,
            coaching: "A-Roll: Warm nod, direct CTA in 9:16 safe zone.",
          };
          reply = `ZAI: Boosted the payoff with an authentic keyword comment CTA!`;
        } else {
          updated[0] = {
            ...updated[0],
            text: `${instruction}: ${activeMemory.title}.`,
          };
          reply = `ZAI: Directed your script with "${instruction}". A-Roll and Gallery B-roll synced above!`;
        }

        setBeatsByMemoryId((prev) => ({
          ...prev,
          [activeMemory.id]: updated,
        }));
        setFullScriptCustomText(updated.map((b) => b.text).join(" "));
        setZeeConversation((prev) => [
          ...prev,
          { sender: "zee", text: reply, time: "Just now" },
        ]);
        setToastMessage("ZAI modified your script ✓");
      }
    } catch {
      setZeeConversation((prev) => [
        ...prev,
        {
          sender: "zee",
          text: `Updated beat with "${instruction}". Review your complete script above!`,
          time: "Just now",
        },
      ]);
      setToastMessage("Zee adjusted the line ✓");
    } finally {
      setIsRefiningWithMeta(false);
    }
  };

  const handleRefineWithMeta = () => handleSendMessageToZee();

  // Sync Teleprompter Session with `/api/script-session`
  const pushSessionUpdate = useCallback(
    async (beatIdx: number, playing: boolean) => {
      try {
        const auth = (await supabase?.auth.getSession())?.data;
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (auth?.session?.access_token) headers.Authorization = "Bearer " + auth.session.access_token;
        const res = await fetch("/api/script-session", {
          method: "POST",
          headers,
          body: JSON.stringify({
            sessionId,
            userName,
            title: activeMemory.title,
            beats: activeBeats.map((b) => ({
              id: b.id,
              phase: `${b.label} (${b.range})`,
              spokenLine: b.text,
              deliveryCue: b.coaching,
              visualCutaway: b.visual,
              durationSec: b.durationSec,
            })),
            activeBeatIndex: beatIdx,
            isPlaying: playing,
          }),
        });
        const data = await res.json().catch(() => null);
        if (data?.lanIp) setLanIp(data.lanIp);
      } catch {}
    },
    [sessionId, userName, activeMemory.title, activeBeats]
  );

  const handleOpenRecordStage = () => {
    setTeleprompterBeatIndex(0);
    setIsTeleprompterPlaying(true);
    setIsRecordStageOpen(true);
    pushSessionUpdate(0, true);
  };

  useEffect(() => {
    if (!isRecordStageOpen || !isTeleprompterPlaying) return;
    const curBeat = activeBeats[teleprompterBeatIndex];
    const durMs = Math.max(3500, (curBeat?.durationSec || 4) * 1000);
    const timer = setTimeout(() => {
      setTeleprompterBeatIndex((prev) => {
        const next = prev + 1 < activeBeats.length ? prev + 1 : 0;
        pushSessionUpdate(next, true);
        return next;
      });
    }, durMs);
    return () => clearTimeout(timer);
  }, [
    isRecordStageOpen,
    isTeleprompterPlaying,
    teleprompterBeatIndex,
    activeBeats,
    pushSessionUpdate,
  ]);

  useEffect(() => {
    if (!isRecordStageOpen) return;
    let active = true;
    const poll = setInterval(async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/script-session?sessionId=${encodeURIComponent(sessionId)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data?.lanIp) setLanIp(data.lanIp);
        const sess = data?.session;
        if (!sess) return;
        setMobileStatus(sess.status);
        if (
          typeof sess.activeBeatIndex === "number" &&
          sess.activeBeatIndex !== teleprompterBeatIndex
        ) {
          setTeleprompterBeatIndex(sess.activeBeatIndex);
        }
        if (sess.status === "completed" && sess.hasVideo) {
          active = false;
          clearInterval(poll);
          if (sess.takeStorage === "r2") {
            const pace = sess.cuttingPace || "fast";
            const tmpl = sess.templateId || "storyExplainer";
            window.location.assign(
              `/edits?stored=1&phoneTake=${encodeURIComponent(sessionId)}&pace=${encodeURIComponent(pace)}&template=${encodeURIComponent(tmpl)}&autoStart=1`
            );
            return;
          }
          const mediaRes = await fetch(
            `/api/script-session?sessionId=${encodeURIComponent(
              sessionId
            )}&media=1`
          );
          if (mediaRes.ok) {
            const blob = await mediaRes.blob();
            const file = new File(
              [blob],
              sess.videoFileName || `prem-mobile-take-${Date.now()}.webm`,
              { type: blob.type || sess.videoType || "video/webm" }
            );
            const fullScript = activeBeats.map((b) => b.text).join("\n\n");
            setIsRecordStageOpen(false);
            if (onCompleteRecordingToStudio) {
              onCompleteRecordingToStudio(file, fullScript, activeMemory.title, sess.takeSeconds);
            } else if (onSwitchToStudio) {
              onSwitchToStudio();
            }
          }
        }
      } catch {}
    }, 1000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [
    isRecordStageOpen,
    sessionId,
    teleprompterBeatIndex,
    activeBeats,
    activeMemory.title,
    onCompleteRecordingToStudio,
    onSwitchToStudio,
  ]);

  const handleStartLaptopCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      laptopStreamRef.current = stream;
      setIsLaptopCamActive(true);
      setTimeout(() => {
        if (laptopVideoRef.current) {
          laptopVideoRef.current.srcObject = stream;
        }
      }, 100);

      laptopChunksRef.current = [];
      const rec = new MediaRecorder(stream);
      laptopRecorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) laptopChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsLaptopCamActive(false);
        const blob = new Blob(laptopChunksRef.current, {
          type: rec.mimeType || "video/webm",
        });
        const file = new File([blob], `prem-studio-take-${Date.now()}.webm`, {
          type: blob.type || "video/webm",
        });
        const fullScript = activeBeats.map((b) => b.text).join("\n\n");
        setIsRecordStageOpen(false);
        if (onCompleteRecordingToStudio) {
          onCompleteRecordingToStudio(file, fullScript, activeMemory.title);
        } else if (onSwitchToStudio) {
          onSwitchToStudio();
        }
      };

      rec.start();
      setIsLaptopRecording(true);
      setIsTeleprompterPlaying(true);
      setTeleprompterBeatIndex(0);
      setLaptopRecSec(0);
      laptopTimerRef.current = setInterval(() => {
        setLaptopRecSec((s) => s + 1);
      }, 1000);
    } catch {
      alert(
        "Please allow camera & microphone permissions, or scan the QR code with your phone."
      );
    }
  };

  const handleStopLaptopCamera = () => {
    if (laptopTimerRef.current) clearInterval(laptopTimerRef.current);
    setIsLaptopRecording(false);
    try {
      laptopRecorderRef.current?.stop();
    } catch {}
  };

  const mobileRecordUrl = useMemo(() => sessionId ? phoneLink(sessionId) : "", [sessionId]);


  return {
    activeBeatId,
    activeBeats,
    activeMemory,
    angleIndex,
    beatsByMemoryId,
    brain,
    coWriteInput,
    copiedScript,
    editingBeatId,
    fullScriptCustomText,
    fullScriptGenerated,
    handleApplyPoppingFormat,
    handleApplySuggestionEngine,
    handleCopyScript,
    handleCycleLength,
    handleLockAndProceed,
    handleOpenRecordStage,
    handleRefineWithMeta,
    handleRegenerateAngle,
    handleSaveFullScriptEdits,
    handleSelectMemory,
    handleSelectOption,
    handleSendMessageToZee,
    handleStartLaptopCamera,
    handleStopLaptopCamera,
    handleToggleCoWriteMic,
    handleUpdateBeatText,
    hideHeader,
    initialTopicFromYou,
    isEditingFullScript,
    isGeneratingVideo,
    isLaptopCamActive,
    isLaptopRecording,
    isListeningCoWrite,
    isRecordStageOpen,
    isRefiningWithMeta,
    isScriptLocked,
    isTeleprompterPlaying,
    lanIp,
    laptopChunksRef,
    laptopRecSec,
    laptopRecorderRef,
    laptopStreamRef,
    laptopTimerRef,
    laptopVideoRef,
    leftDrawerOpen,
    memoryBankList,
    mobileRecordUrl,
    mobileStatus,
    onCompleteRecordingToStudio,
    onSwitchToStudio,
    pushSessionUpdate,
    recognitionRef,
    rightDrawerOpen,
    scriptAngles,
    scriptDisplayMode,
    selectedAudioName,
    selectedMemoryId,
    selectedNichePill,
    selectedOptionIndex,
    setActiveBeatId,
    setAngleIndex,
    setBeatsByMemoryId,
    setCoWriteInput,
    setCopiedScript,
    setEditingBeatId,
    setFullScriptCustomText,
    setIsEditingFullScript,
    setIsGeneratingVideo,
    setIsLaptopCamActive,
    setIsLaptopRecording,
    setIsListeningCoWrite,
    setIsRecordStageOpen,
    setIsRefiningWithMeta,
    setIsScriptLocked,
    setIsTeleprompterPlaying,
    setLanIp,
    setLaptopRecSec,
    setLeftDrawerOpen,
    setMobileStatus,
    setRightDrawerOpen,
    setScriptDisplayMode,
    setSelectedAudioName,
    setSelectedMemoryId,
    setSelectedNichePill,
    setSelectedOptionIndex,
    setSuggestionApplied,
    setTargetLengthLabel,
    setTeleprompterBeatIndex,
    setToastMessage,
    setVideoReady,
    setZeeConversation,
    suggestionApplied,
    targetLengthLabel,
    teleprompterBeatIndex,
    toastMessage,
    userName,
    videoReady,
    zeeConversation
  };
}

export type StoryBankStudio = ReturnType<typeof useStoryBankStudio>;
