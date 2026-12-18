"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Home } from 'lucide-react';
import { roomToMentionToken } from '../../MentionTextarea';
import { useUGC } from '../../../context/UGCContext';
import { useShorts } from '../../../../../hooks/useShorts';
import { fileToBase64, resizeImage } from '../../../utils/imageUtils';
import { uploadToSupabase } from '../../../utils/storageUtils';
import { getApiUrl, resolveUrl } from '../../../../../config/apiConfig';
import { GoogleGenAI } from '@google/genai';
import {
  type RoomSlot,
  DEFAULT_ROOMS,
  buildRoomTourPrompt,
  buildRoomScript,
} from '../homeTourConstants';

export function useHomeTourState() {
  const { spend, refund } = useShorts();
  const {
    getApiKey,
    fetchImageAsBlob,
    addToGallery,
    updateGalleryItem,
    setTimeline,
    showToast,
    handleApiError,
    currentUserId,
    isAdmin,
    isGlobalAdmin,
    getCurrentCost,
    videoGenMode,
    setVideoGenMode,
    videoResolution,
    aspectRatio,
    setAspectRatio,
    includeAudio,
    isGeneratingVideo,
    setIsGeneratingVideo,
    videoProgressMsg,
    setVideoProgressMsg,
    isSidebarOpen,
    setIsSidebarOpen,
    isChatCollapsed,
    setIsChatCollapsed,
    imgEngine,
    setImgEngine,
    getImageCost,
  } = useUGC();

  // ── Local state ──────────────────────────────────────────────
  const [realtorImg, setRealtorImg] = useState<{ url: string; file?: File } | null>(null);
  const [startFrameImg, setStartFrameImg] = useState<{ url: string; file?: File } | null>(null);
  const [propertyName, setPropertyName] = useState('');
  const [propertyPrice, setPropertyPrice] = useState('');
  const [propertyLocation, setPropertyLocation] = useState('');
  const [tourStyle, setTourStyle] = useState<'friendly' | 'luxury' | 'energetic' | 'minimal'>('friendly');
  const [pathStyle, setPathStyle] = useState<'Walking Path' | 'Camera Path' | 'Reveal Path' | 'Story Path'>('Walking Path');
  const [chatTab, setChatTab] = useState<'script' | 'video'>('script');

  // Continuous Walkthrough States
  const [tourMode, setTourMode] = useState<'individual' | 'continuous'>('individual');
  const [continuousDuration, setContinuousDuration] = useState<10 | 20 | 30>(20);
  const [continuousScript, setContinuousScript] = useState('');
  const [continuousSegments, setContinuousSegments] = useState<{ segmentIndex: number; script: string; prompt: string }[]>([]);
  const [selectedContinuousSegments, setSelectedContinuousSegments] = useState<Set<number>>(new Set());
  const [isGeneratingContinuousScript, setIsGeneratingContinuousScript] = useState(false);
  const [isGeneratingContinuousVideo, setIsGeneratingContinuousVideo] = useState(false);
  const [autoWriteMode, setAutoWriteMode] = useState<boolean>(true);
  const [manualDuration, setManualDuration] = useState<number>(30);

  const parseTimeToSeconds = (timeStr: string): number => {
    const parts = timeStr.trim().split(':').map(Number);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      return parts[0] * 60 + parts[1];
    }
    return 0;
  };

  const parseScriptIntoSegments = (text: string, activeSequence: any[], manualDurationVal: number) => {
    if (!text || !text.trim()) return [];
    const trimmed = text.trim();
    const newSegments: { segmentIndex: number; script: string; prompt: string }[] = [];

    // Format 1: JSON prompt structure (object or array)
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          parsed.forEach((item, idx) => {
            newSegments.push({
              segmentIndex: idx,
              script: item.dialogue || item.script || item.text || '',
              prompt: item.prompt || item.visual_prompt || item.description || JSON.stringify(item)
            });
          });
          if (newSegments.length > 0) return newSegments;
        } else if (parsed.segments && Array.isArray(parsed.segments)) {
          parsed.segments.forEach((seg: any, idx: number) => {
            newSegments.push({
              segmentIndex: seg.segmentIndex ?? idx,
              script: seg.script || seg.dialogue || '',
              prompt: seg.prompt || seg.visual_prompt || seg.description || ''
            });
          });
          if (newSegments.length > 0) return newSegments;
        } else if (parsed.prompt || parsed.dialogue) {
          newSegments.push({
            segmentIndex: 0,
            script: parsed.dialogue || '',
            prompt: parsed.prompt || ''
          });
          return newSegments;
        }
      } catch (e) {
        // Fall back to text parsing if not valid JSON
      }
    }

    const rawBlocks = trimmed.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    const hasTimestamps = rawBlocks.some(b => /\d+:\d+\s*[-–—]\s*\d+:\d+/.test(b));

    // Format 2: Timestamped blocks (e.g. 0:00 - 0:10 (Visual) "Dialogue")
    if (hasTimestamps) {
      interface ParsedBlock {
        timeRange: string;
        startSeconds: number;
        visualDesc: string;
        spokenScript: string;
      }
      const groups: { [key: number]: ParsedBlock[] } = {};

      rawBlocks.forEach((block) => {
        const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
        let timeRange = '';
        let startSeconds = 0;
        let visualDesc = '';
        let spokenScript = '';

        lines.forEach(line => {
          const matchTime = line.match(/^(\d+:\d+)\s*[-–—]\s*(\d+:\d+)\s*(?:\(([^)]+)\))?/i);
          if (matchTime) {
            timeRange = `${matchTime[1]} - ${matchTime[2]}`;
            startSeconds = parseTimeToSeconds(matchTime[1]);
            visualDesc = matchTime[3] || '';
          } else if (line.startsWith('"') || line.startsWith('“') || line.startsWith("'")) {
            spokenScript = line.replace(/^["'“`]|["'”`]$/g, '').trim();
          } else {
            if (!visualDesc) visualDesc = line;
            else if (!spokenScript) spokenScript = line;
          }
        });

        const segmentIndex = Math.floor(startSeconds / 10);
        if (!groups[segmentIndex]) groups[segmentIndex] = [];
        groups[segmentIndex].push({ timeRange, startSeconds, visualDesc, spokenScript });
      });

      const sortedIndices = Object.keys(groups).map(Number).sort((a, b) => a - b);
      sortedIndices.forEach((origIndex, idx) => {
        const group = groups[origIndex];
        group.sort((a, b) => a.startSeconds - b.startSeconds);

        const combinedScript = group.map(b => b.spokenScript).filter(Boolean).join(' ');
        const combinedPrompt = group.map(b => {
          return b.visualDesc ? `${b.visualDesc}. ${b.spokenScript}` : b.spokenScript;
        }).join(' ');

        newSegments.push({
          segmentIndex: idx,
          script: combinedScript.trim() || combinedPrompt.trim(),
          prompt: combinedPrompt.trim()
        });
      });
      return newSegments;
    }

    // Format 3: Explicit Clip/Shot/Scene header blocks or @mention blocks
    const clipBlocks = rawBlocks.filter(b => /^(clip|shot|scene)\s*\d+/i.test(b) || b.includes('@'));
    if (clipBlocks.length >= 2) {
      clipBlocks.forEach((block, idx) => {
        const dialogueMatch = block.match(/(?:dialogue|speech|voiceover):\s*["'“`]?([^"'”`\n]+)["'”`]?/i);
        const script = dialogueMatch ? dialogueMatch[1].trim() : block;
        
        newSegments.push({
          segmentIndex: idx,
          script,
          prompt: block.replace(/(?:dialogue|speech|voiceover):\s*["'“`]?([^"'”`\n]+)["'”`]?/i, '').trim()
        });
      });
      return newSegments;
    }

    // Format 4: Default paragraph/duration split
    const targetSec = manualDurationVal || 30;
    const numSegments = Math.max(1, Math.floor(targetSec / 10));
    const blocks = rawBlocks.length >= numSegments 
      ? rawBlocks 
      : trimmed.split(/(?<=[.!?])\s+|\n+/).filter(s => s.trim().length > 0);

    const sentencesPerSeg = Math.max(1, Math.ceil(blocks.length / numSegments));

    for (let i = 0; i < numSegments; i++) {
      const chunkSentences = blocks.slice(i * sentencesPerSeg, (i + 1) * sentencesPerSeg);
      const chunkText = chunkSentences.join(' ').replace(/^["'“`]|["'”`]$/g, '').trim() || trimmed;

      newSegments.push({
        segmentIndex: i,
        script: chunkText,
        prompt: chunkText
      });
    }

    return newSegments;
  };

  const handleSplitManualPrompt = (customText?: string) => {
    const textToUse = typeof customText === 'string' ? customText : continuousScript;
    if (!textToUse || !textToUse.trim()) {
      if (typeof customText !== 'string') {
        showToast('Please paste or enter your custom prompt script first', 'error');
      }
      return;
    }
    const activeSequence = getActiveWalkthroughSequence();
    const segments = parseScriptIntoSegments(textToUse, activeSequence, manualDuration);
    setContinuousSegments(segments);

    const initialSet = new Set<number>();
    segments.forEach((_, idx) => initialSet.add(idx));
    setSelectedContinuousSegments(initialSet);

    if (typeof customText !== 'string') {
      showToast(`Split prompt into ${segments.length} segments!`, 'success');
    }
  };;

  // Script and language states
  const [language, setLanguage] = useState('English');
  const [isGeneratingSingleScript, setIsGeneratingSingleScript] = useState(false);

  const [rooms, setRooms] = useState<RoomSlot[]>(
    DEFAULT_ROOMS.map(r => ({
      ...r,
      images: [],
      script: '',
      prompt: '',
      generatedVideo: null,
    }))
  );

  const [isGeneratingScripts, setIsGeneratingScripts] = useState(false);
  const [generatingRoomId, setGeneratingRoomId] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string>('front');

  // ── Upload realtor image ──────────────────────────────────────
  const handleRealtorUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRealtorImg({ url: URL.createObjectURL(file), file });
  };

  const handleStartFrameUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStartFrameImg({ url: URL.createObjectURL(file), file });
  };

  // ── Upload room image ─────────────────────────────────────────
  const handleRoomUpload = (roomId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setRooms(prev => prev.map(r => {
      if (r.id === roomId && r.images.length < 4) {
        return {
    sidebarWidth,
    sequenceShotCount,
    mentionableRooms,
    totalDuration,
    filledRoomCount,
    removeRoomImage,
    removeRoom,
    addCustomRoom,
    activeRoom, ...r, images: [...r.images, { url, file }] };
      }
      return r;
    }));
  };

  // ── Remove room image ─────────────────────────────────────────
  const removeRoomImage = (roomId: string, imageIndex: number) => {
    setRooms(prev => prev.map(r => {
      if (r.id === roomId) {
        const newImages = [...r.images];
        newImages.splice(imageIndex, 1);
        return { ...r, images: newImages };
      }
      return r;
    }));
  };

  const updateRoomDuration = (roomId: string, newDuration: number) => {
    setRooms(prev => prev.map(r =>
      r.id === roomId ? { ...r, duration: newDuration } : r
    ));
  };

  // ── Add custom room slot ──────────────────────────────────────
  const addCustomRoom = () => {
    const roomName = window.prompt("Enter the name for the custom room (e.g., Terrace, Basement):");
    if (!roomName || roomName.trim() === '') return;

    const newRoom: RoomSlot = {
      id: `custom-${Date.now()}`,
      label: roomName.trim(),
      icon: Home,
      images: [],
      script: '',
      prompt: '',
      generatedVideo: null,
      duration: 5,
    };
    setRooms(prev => [...prev, newRoom]);
  };

  // ── Remove room slot ──────────────────────────────────────────
  const removeRoom = (roomId: string) => {
    setRooms(prev => prev.filter(r => r.id !== roomId));
  };

  // ── Generate AI scripts for all rooms ────────────────────────
  const generateTourScripts = async () => {
    setIsGeneratingScripts(true);
    try {
      const filledRooms = rooms.filter(r => r.images && r.images.length > 0);
      if (filledRooms.length === 0) {
        showToast('Upload at least one room photo first', 'error');
        return;
      }

      let offset = 0;
      const filledRoomsWithTimes = filledRooms.map((room) => {
        const start = offset;
        const end = offset + room.duration;
        offset = end;

        const fmt = (s: number) => {
          const m = Math.floor(s / 60);
          const sec = s % 60;
          return `${m}:${String(sec).padStart(2, '0')}`;
        };

        return {
          ...room,
          timeRange: `[${fmt(start)} - ${fmt(end)}]`
        };
      });

      const propertyContext = [
        propertyName && `Property: ${propertyName}`,
        propertyPrice && `Price: ${propertyPrice}`,
        propertyLocation && `Location: ${propertyLocation}`,
      ].filter(Boolean).join(', ');

      const tourScriptPrompt = `
You are a professional real estate video copywriter.
Generate a cohesive property tour script and visual video prompts for the following rooms:
${filledRoomsWithTimes.map((r) => `- Room: "${r.label}" (ID: "${r.id}", Duration: ${r.duration} seconds, Timestamp Range: ${r.timeRange})`).join('\n')}

Property Details:
- Context: ${propertyContext || 'Premium Property'}
- Tour Tone/Style: ${tourStyle}
- Language: ${language}
- Has Realtor/Agent: ${realtorImg ? 'Yes' : 'No'}

For each room, generate:
1. "script": A spoken monologue for this room.
   - It MUST be written in ${language} (if Dravidian/Hindi, write in that language's script).
   - CRITICAL WORD COUNT LIMIT FOR 10-SECOND SHOTS: The script monologue MUST be strictly between 18 and 22 words maximum per 10-second shot (ABSOLUTE MAX 25 SHORT WORDS). Do NOT write 35+ or 40+ words — it is physically impossible to speak that fast naturally in 10 seconds! Keep sentences punchy, clear, and elegant.
   - CRITICAL: Provide ONLY the raw spoken words. Do NOT include ANY timestamps (like [0:00 - 0:10]), room names (like "KITCHEN:"), speaker labels, or stage directions in the script text. Output strictly the monologue.
   - CRITICAL RESTRICTION: You are STRICTLY FORBIDDEN from using the word "Welcome" or any greeting. Start immediately with a sharp observation about the space (e.g. "Step into this beautiful...", "Notice the...", "Here we have...").
2. "prompt": A detailed visual motion prompt describing the cinematic video shot for this room. Use this EXACT Universal Prompt Structure:
   - MULTI-IMAGE FEATURE SHOWCASE: Visually analyze the attached reference photos for this room. Describe smooth camera dolly/pan movements and subtle cuts showcasing key features (e.g., cabinetry, countertops, sink, lighting, appliances) across 5 to 10 seconds.
   - REFERENCE LOCK: "Maintain the exact room layout, furniture placement, colors, materials, proportions, and architectural details from the reference image. Do not redesign, replace, remove, or reposition any furniture or decorative elements." If "Has Realtor" is Yes: "Preserve the realtor's facial identity, hairstyle, clothing, body proportions, and speaking style consistently throughout the entire shot."
   - CHARACTER ACTION (If "Has Realtor" is Yes): Give the realtor specific, purposeful behavior (e.g., "confidently introduces each feature with natural pointing gestures, briefly looking toward the feature before returning her gaze to the camera").
   - CAMERA BEHAVIOR: Smooth gimbal movement following the realtor or panning across key room details.
   - LIGHTING: "Preserve the lighting exactly as shown in the reference image, enhancing natural warmth and depth."
   - CONTINUITY: "One continuous cinematic shot. No cuts. Consistent identity."
   - DIALOGUE INCLUSION: Include exact spoken dialogue inside the prompt field formatted as: "The character says: '[exact dialogue]'."

Return a JSON array of objects, each object structured as:
{
  "id": "room ID matching the input room ID exactly",
  "script": "spoken monologue in ${language}",
  "prompt": "visual prompt for video generation"
}
      `.trim();

      const responseSchema = {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                script: { type: 'STRING' },
                prompt: { type: 'STRING' }
              },
              required: ['id', 'script', 'prompt']
            }
          };

      let responseText: string | undefined;

      // Try server-side first (uses service account with separate billing)
      try {
        const serverResp = await fetch(getApiUrl('/api/ugc/generate-text'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: tourScriptPrompt, model: 'gemini-3.1-pro-preview', responseSchema }),
        });
        if (serverResp.ok) {
          const serverData = await serverResp.json();
          responseText = serverData.text;
        } else {
          console.warn('[TourScripts] Server-side failed, falling back to client-side...');
        }
      } catch (serverErr) {
        console.warn('[TourScripts] Server unreachable, falling back to client-side...', serverErr);
      }

      // Fallback to client-side
      if (!responseText) {
        const ai = new GoogleGenAI({ apiKey: getApiKey() });
      let parts: any[] = [{ text: tourScriptPrompt }];
      const imagesFound = [];

      for (const r of filledRoomsWithTimes) {
        if (r.images && r.images.length > 0) {
          try {
            for (const img of r.images) {
              const blob = await fetchImageAsBlob(img.url);
              const base64 = await fileToBase64(blob);
              parts.push({ text: `\n--- Photo of ${r.label} ---` });
              parts.push({
                inlineData: {
                  data: base64,
                  mimeType: blob.type || 'image/jpeg'
                }
              });
            }
            imagesFound.push(r.label);
          } catch (e) {
            console.warn(`Failed to attach image for ${r.label}`, e);
          }
        }
      }

      if (imagesFound.length > 0) {
        parts[0].text = `IMPORTANT VISUAL CONTEXT: I have attached photos for the following rooms: ${imagesFound.join(', ')}. \n\nCRITICAL INSTRUCTION: You MUST visually analyze these photos. Do NOT hallucinate generic room descriptions. Your "script" and "prompt" MUST accurately describe the specific furniture, colors, layout, windows, and architectural details visible in these exact images.\n\n` + parts[0].text;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: parts,
        config: {
          responseMimeType: 'application/json',
          responseSchema,
        }
      });
      responseText = response.text;
      }

      if (!responseText) throw new Error('Empty response from AI');
      const generatedList = JSON.parse(responseText) as { id: string; script: string; prompt: string }[];
      
      const updatedRooms = rooms.map((room) => {
        const generated = generatedList.find(g => g.id === room.id);
        if (generated) {
          const timeData = filledRoomsWithTimes.find(t => t.id === room.id);
          const prefix = timeData ? `${timeData.timeRange} ${room.label.toUpperCase()}: ` : '';
          
          const cleanScript = generated.script
            .replace(/^\[\d+:\d+\s*[-–]\s*\d+:\d+\]\s*[^:]*:\s*/i, '')
            .trim();

          return {
            ...room,
            script: `${prefix}${cleanScript}`,
            prompt: generated.prompt
          };
        }
        return room;
      });

      setRooms(updatedRooms);
      showToast(`Scripts generated for ${filledRooms.length} rooms in ${language}!`, 'success');
    } catch (e) {
      handleApiError(e, 'Tour script generation');
    }
    setIsGeneratingScripts(false);
  };

  // ── Generate AI script for a single room ────────────────────────
  const generateSingleRoomScript = async (roomId: string) => {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;

    setIsGeneratingSingleScript(true);
    try {
      const filledRooms = rooms.filter(r => r.images && r.images.length > 0);
      let offset = 0;
      let timeRange = '';
      
      for (const fr of filledRooms) {
        if (fr.id === room.id) {
          const start = offset;
          const end = offset + room.duration;
          const fmt = (s: number) => {
            const m = Math.floor(s / 60);
            const sec = s % 60;
            return `${m}:${String(sec).padStart(2, '0')}`;
          };
          timeRange = `[${fmt(start)} - ${fmt(end)}]`;
          break;
        }
        offset += fr.duration;
      }

      const propertyContext = [
        propertyName && `Property: ${propertyName}`,
        propertyPrice && `Price: ${propertyPrice}`,
        propertyLocation && `Location: ${propertyLocation}`,
      ].filter(Boolean).join(', ');

      const isFirstRoom = filledRooms[0]?.id === room.id;
      const minWords = Math.round(room.duration * 1.8);
      const maxWords = Math.round(room.duration * 2.2);

      const num10sClips = Math.max(1, Math.ceil(room.duration / 10));

      const prompt = `
You are a professional real estate video copywriter & director for Google Omni Flash.
Generate a property tour script and 10-second segmented visual video prompts for the following single room:
- Room: "${room.label}" (Selected Duration: ${room.duration} seconds — requiring ${num10sClips} x 10-second Omni Flash video clips)
- Attached Reference Photos: ${room.images?.length || 0} photos

Property Details:
- Context: ${propertyContext || 'Premium Property'}
- Tour Tone/Style: ${tourStyle}
- Language: ${language}
- Has Realtor/Agent: ${realtorImg ? 'Yes' : 'No'}

Please generate:
1. "script": A complete continuous spoken monologue for this room (${room.duration} seconds total). 
   - It MUST be written in ${language} (if Dravidian/Hindi, write in that language's script).
   - CRITICAL DYNAMIC WORD COUNT LIMIT FOR ${room.duration} SECONDS: The script monologue MUST be strictly between ${minWords} and ${maxWords} words total (target ~2.0 to 2.2 words per second). For ${room.duration}s, write between ${minWords} and ${maxWords} words. Do NOT exceed ${maxWords} words! Keep dialogue natural, clear, and elegant.
   - CRITICAL: Provide ONLY the raw spoken words. Do NOT include ANY timestamps, room names (like "KITCHEN:"), speaker labels, or stage directions in the script text. Output strictly the monologue.
   - CRITICAL RESTRICTION: You are STRICTLY FORBIDDEN from using the word "Welcome" or any greeting. Start immediately with an engaging observation about the space.

2. "prompt": 10-SECOND SEGMENTED OMNI FLASH PROMPTS.
   - CRITICAL OMNI FLASH REQUIREMENT: The Omni Flash video generator accepts ONLY 10 SECONDS of video prompt input per clip. Because this room duration is ${room.duration} seconds (${num10sClips} x 10s clips), you MUST format the "prompt" field as ${num10sClips} distinct 10-second timestamped scene blocks (e.g. 0:00–0:10, 0:10–0:20, 0:20–0:30).
   - For EACH 10-second clip block, describe the camera framing, lighting, and visual features from attached reference photos for that 10s window, along with its 10s voiceover excerpt inside quotes.
   - Example format for ${room.duration}s:
${Array.from({ length: num10sClips }).map((_, i) => `     ${(i * 10).toString().padStart(2, '0')}:00–${((i + 1) * 10).toString().padStart(2, '0')}:00 (${i === 0 ? 'Wide shot of complete room' : i === 1 ? 'Close-up shot of sink and window' : 'Hero shot of storage cabinets'}) "spoken dialogue for clip ${i + 1}"`).join('\n')}

Return a JSON object structured exactly as:
{
  "script": "complete monologue in ${language}",
  "prompt": "formatted 10-second segmented Omni Flash prompts"
}
      `.trim();

      let parts: any[] = [{ text: prompt }];

      if (room.images && room.images.length > 0) {
        try {
          for (const img of room.images) {
            const blob = await fetchImageAsBlob(img.url);
            const base64 = await fileToBase64(blob);
            parts.push({
              inlineData: {
                data: base64,
                mimeType: blob.type || 'image/jpeg'
              }
            });
          }
          parts[0].text = `IMPORTANT VISUAL CONTEXT: I have attached photos of this room.\n\nCRITICAL INSTRUCTION: You MUST visually analyze these photos. Do NOT hallucinate generic room descriptions. Your "script" and "prompt" MUST accurately describe the specific furniture, colors, layout, windows, and architectural details visible in these exact images.\n\n` + parts[0].text;
        } catch (e) {
          console.warn('Failed to attach image for script gen', e);
        }
      }

      const serverResp = await fetch(getApiUrl('/api/ugc/generate-text'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-2.5-flash',
          parts,
          userId: currentUserId,
          responseSchema: {
            type: 'OBJECT',
            properties: {
              script: { type: 'STRING' },
              prompt: { type: 'STRING' }
            },
            required: ['script', 'prompt']
          }
        })
      });

      const serverData = await serverResp.json().catch(() => ({}));
      if (!serverResp.ok || !serverData.text) {
        throw new Error(serverData.error || 'Empty response from AI');
      }
      const responseText = serverData.text;
      
      const generated = JSON.parse(responseText) as { script: string; prompt: string };
      
      const prefix = timeRange ? `${timeRange} ${room.label.toUpperCase()}: ` : '';
      const cleanScript = generated.script
        .replace(/^\[\d+:\d+\s*[-–]\s*\d+:\d+\]\s*[^:]*:\s*/i, '')
        .trim();

      setRooms(prev => prev.map(r =>
        r.id === roomId ? { ...r, script: `${prefix}${cleanScript}`, prompt: generated.prompt } : r
      ));

      // If room duration is > 10s or prompt has timestamps, auto-populate continuousSegments for Omni Flash
      if (room.duration > 10 || generated.prompt.includes('0:00') || generated.prompt.includes('00:00')) {
        const parsedSegs = parseScriptIntoSegments(generated.prompt, activeSequence, room.duration);
        if (parsedSegs.length > 0) {
          setContinuousScript(generated.prompt);
          setContinuousSegments(parsedSegs);
          setSelectedContinuousSegments(new Set(parsedSegs.map((_, idx) => idx)));
        }
      }

      showToast(`Script rewritten for ${room.label} in ${language}!`, 'success');
    } catch (e) {
      handleApiError(e, 'Single room script generation');
    } finally {
      setIsGeneratingSingleScript(false);
    }
  };

  // ── Generate AI script for continuous walkthrough ───────────────
  const generateContinuousTourScript = async () => {
    const activeSequence = getActiveWalkthroughSequence();
    if (activeSequence.length < 2 && !rooms.some(r => r.images && r.images.length > 0)) {
      showToast('Please upload photos for at least 2 shots or rooms first', 'error');
      return;
    }

    setIsGeneratingContinuousScript(true);
    try {
      const propertyContext = [
        propertyName && `Property: ${propertyName}`,
        propertyPrice && `Price: ${propertyPrice}`,
        propertyLocation && `Location: ${propertyLocation}`,
      ].filter(Boolean).join(', ');

      const numSegments = Math.max(1, activeSequence.length - 1);
      const actualDuration = numSegments * 10;

      const segmentInstructions = [];
      for (let i = 0; i < numSegments; i++) {
        const fromRoom = activeSequence[i]?.label || `Shot ${i + 1}`;
        const toRoom = activeSequence[(i + 1) % activeSequence.length]?.label || `Shot ${i + 2}`;
        
        let pathInstruction = `describe camera pan/dolly walking from ${fromRoom} into ${toRoom}`;
        if (pathStyle === 'Camera Path') pathInstruction = `describe a cinematic, smooth, floating camera transition moving directly from ${fromRoom} into ${toRoom} (focus on pure camera movement)`;
        else if (pathStyle === 'Reveal Path') pathInstruction = `describe a suspenseful reveal transition, starting close on an architectural detail in ${fromRoom} and smoothly opening up to reveal ${toRoom}`;
        else if (pathStyle === 'Story Path') pathInstruction = `describe a narrative-driven transition following a lifestyle flow from ${fromRoom} into ${toRoom}`;

        segmentInstructions.push(`   - For Segment Index ${i}: ${pathInstruction}.`);
      }

      // Read all images for visual analysis
      let parts: any[] = [];
      for (const r of activeSequence) {
        if (r.images && r.images.length > 0) {
          for (const img of r.images) {
            try {
              const blob = await fetchImageAsBlob(img.url);
              const base64 = await fileToBase64(blob);
              parts.push({ text: `\n--- Photo of ${r.label} ---` });
              parts.push({
                inlineData: {
                  data: base64,
                  mimeType: blob.type || 'image/jpeg'
                }
              });
            } catch (e) {
              console.warn('[ContinuousScript] Failed to resolve image for', r.label, e);
            }
          }
        }
      }

      const visualContextInstruction = parts.length > 0
        ? `\nCRITICAL VISUAL ANALYSIS: I have attached photos of the rooms/spaces. You MUST analyze these photos. Do NOT hallucinate generic room features. Your generated "script" and "segments" MUST accurately describe the specific furniture, kitchen accessories (like cutlery drawers, hydraulic lift cabinets, pull-out shelves), layout, colors, and architectural details visible in these photos.`
        : '';

      const promptText = `
You are a master real estate & interior architecture video director and copywriter.
${visualContextInstruction}

TASK: Generate a multi-shot showcase prompt script for Google Omni Flash 1.2 (${actualDuration} Seconds Total | Multi-Shot with Hard Cuts).

The property tour moves through the following rooms/spaces:
${activeSequence.map((r, i) => `${i + 1}. Room: "${r?.label || 'Room'}" (${r.images?.length || 0} reference photos attached)`).join('\n')}

Property Details:
- Context: ${propertyContext || 'Premium Modular Property'}
- Tone: ${tourStyle}
- Language: ${language}
- Has Realtor: ${realtorImg ? 'Yes' : 'No'}

CRITICAL INSTRUCTIONS FOR DYNAMIC SCRIPT & SHOTS:
1. "script": Format the main script as an AI-driven multi-shot showcase with explicit Hard Cuts.
   - USE YOUR AI BRAIN FOR DEEP VISUAL ANALYSIS: Carefully analyze ALL attached reference photos for each room slot (${activeSequence.map(r => r.label).join(', ')}). Look at what specific features are visible in each uploaded photo (e.g. overall room layout, sink & window, tall pull-out pantry, hydraulic overhead lift cabinets, under-cabinet LED lighting, built-in appliances, cutlery drawers).
   - DYNAMIC IMAGE-DRIVEN TIMINGS: Do NOT force rigid static timestamps. Dynamically assign start and end timestamps (e.g. 0:00–0:04, 0:04–0:08, 0:08–0:13, etc.) based on the number and complexity of features visible in the uploaded images, adding up to exactly ${actualDuration} seconds total.
   - DEDICATED FEATURE SHOTS: Create a dedicated shot segment for each key feature visible in the reference photos. Explicitly describe what feature from the uploaded photos is being showcased in that shot segment.
   - SPOKEN MONOLOGUE PACING: Match the voice monologue to the shot duration (~2.5 to 3.0 words per second: e.g. 10–14 words for a 4s shot, 15–20 words for a 6s shot, 18–22 words max for a 10s shot). Keep sentences natural, clear, and punchy.
   - Format EACH shot in the script as:
     [start_time]–[end_time]
     [Shot framing and detailed visual description of features from reference image]
     Voice: "[spoken monologue in ${language}]"
     Hard Cut

2. "segments": An array of exactly ${numSegments} objects. One for each 10-second video generation block.
${segmentInstructions.join('\n')}
   - In each segment prompt, describe camera movement across the specific features shown in the reference photos (e.g. sink, pull-out pantry, hydraulic cabinets, lighting).
   - Include strict geometric & reference locks: "Preserve every cabinet, countertop, sink, pull-out pantry, hydraulic cabinet, lighting, appliances, colours, materials, textures, and layout exactly as shown in reference images. No object morphing, no camera distortion, crisp transitions."

Return a JSON object structured exactly as:
{
  "script": "the complete formatted Multi-Shot with Hard Cuts script text",
  "segments": [
    {
      "segmentIndex": 0,
      "script": "spoken monologue for segment 0",
      "prompt": "detailed visual motion prompt for segment 0"
    }
  ]
}
      `.trim();

      parts.unshift({ text: promptText });

      const responseSchema = {
        type: 'OBJECT',
        properties: {
          script: { type: 'STRING' },
          segments: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                segmentIndex: { type: 'INTEGER' },
                script: { type: 'STRING' },
                prompt: { type: 'STRING' }
              },
              required: ['segmentIndex', 'script', 'prompt']
            }
          }
        },
        required: ['script', 'segments']
      };

      let responseText: string | undefined;

      // Try server-side first (uses service account with separate billing)
      try {
        const serverResp = await fetch(getApiUrl('/api/ugc/generate-text'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: promptText, parts, model: 'gemini-2.5-flash', responseSchema }),
        });
        if (serverResp.ok) {
          const serverData = await serverResp.json();
          responseText = serverData.text;
        } else {
          console.warn('[ContinuousScript] Server-side failed, falling back to client-side...');
        }
      } catch (serverErr) {
        console.warn('[ContinuousScript] Server unreachable, falling back to client-side...', serverErr);
      }

      // Fallback to client-side if server didn't return a result
      if (!responseText) {
        const ai = new GoogleGenAI({ apiKey: getApiKey() });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: parts,
          config: {
            responseMimeType: 'application/json',
            responseSchema,
          }
        });
        responseText = response.text;
      }

      if (!responseText) throw new Error("Empty response from AI");
      const generated = JSON.parse(responseText) as {
        script: string;
        segments: { segmentIndex: number; script: string; prompt: string }[];
      };

      setContinuousScript(generated.script);
      setContinuousSegments(generated.segments);
      setSelectedContinuousSegments(new Set(generated.segments.map((s: any) => s.segmentIndex)));
      showToast(`Continuous script generated for ${numSegments} transition segments!`, 'success');
    } catch (e) {
      handleApiError(e, 'Continuous script generation');
    } finally {
      setIsGeneratingContinuousScript(false);
    }
  };

  // ── Generate Video for Continuous Walkthrough ───────────────────
  const generateContinuousVideo = async (specificSegmentIndex?: number) => {
    const activeSequence = getActiveWalkthroughSequence();
    if (autoWriteMode && activeSequence.length < 2 && !rooms.some(r => r.images && r.images.length > 0)) {
      showToast('Please upload photos for at least 2 shots or rooms first', 'error');
      return;
    }

    let currentSegments = continuousSegments;
    if (currentSegments.length === 0 && continuousScript.trim()) {
      currentSegments = parseScriptIntoSegments(continuousScript, activeSequence, manualDuration);
      setContinuousSegments(currentSegments);
      const initialSet = new Set<number>();
      currentSegments.forEach((_, idx) => initialSet.add(idx));
      setSelectedContinuousSegments(initialSet);
    }

    const numSegments = Math.max(1, currentSegments.length > 0 ? currentSegments.length : activeSequence.length - 1);
    if (currentSegments.length === 0) {
      showToast('Please auto-write or split the script/prompt sequence first', 'error');
      return;
    }

    const isSingle = typeof specificSegmentIndex === 'number';
    let segmentsToGenerateList: number[] = [];
    if (isSingle) {
      segmentsToGenerateList = [specificSegmentIndex!];
    } else {
      segmentsToGenerateList = Array.from(selectedContinuousSegments).sort((a,b) => a-b);
    }

    if (segmentsToGenerateList.length === 0) {
      showToast('Please select at least one segment to generate', 'error');
      return;
    }

    const segmentsToGenerate = segmentsToGenerateList.length;

    const segmentDuration = 10;
    const singleSegmentCost = getCurrentCost(false, segmentDuration);
    const totalCost = singleSegmentCost * segmentsToGenerate;

    if (!isAdmin && !isGlobalAdmin) {
      const spendRes = await spend('veo_fast', totalCost as any);
      if (!spendRes?.success) {
        showToast(`Need ${totalCost} Coins to generate walkthrough`, 'error');
        return;
      }
    }

    setIsGeneratingContinuousVideo(true);
    setVideoProgressMsg(`Starting continuous walkthrough...`);

    const pendingGalleryIds: string[] = [];
    try {
      const generatedClips: { index: number; url: string; roomId: string; galleryId: string }[] = [];

      for (const i of segmentsToGenerateList) {
        const startRoom = activeSequence[i % activeSequence.length] || activeSequence[0];
        const endRoom = activeSequence[(i + 1) % activeSequence.length] || activeSequence[0];
        const galleryId = `room-vid-${startRoom?.id || i}-${Date.now()}`;
        pendingGalleryIds.push(galleryId);

        const segmentData = currentSegments.find(s => s.segmentIndex === i) || {
          prompt: `Camera moves from ${startRoom.label} to ${endRoom.label}...`
        };

        addToGallery({
          id: galleryId,
          type: 'video',
          url: '',
          loading: true,
          prompt: segmentData.prompt
        });
      }

      for (const i of segmentsToGenerateList) {
        const startRoom = activeSequence[i % activeSequence.length] || activeSequence[0];
        const endRoom = activeSequence[(i + 1) % activeSequence.length] || activeSequence[0];
        const segmentData = currentSegments.find(s => s.segmentIndex === i) || {
          script: `Touring from ${startRoom.label} to ${endRoom.label}`,
          prompt: `A continuous camera walkthrough walking from ${startRoom.label} into ${endRoom.label}.`
        };

        setVideoProgressMsg(`Generating Segment ${i + 1}/${numSegments}: ${startRoom.label} → ${endRoom.label}...`);

        let imagePayload: { imageBytes: string; mimeType: string } | undefined;
        
        if (i === 0 && startFrameImg) {
          try {
            const blob = await fetchImageAsBlob(startFrameImg.url || (startFrameImg.file ? URL.createObjectURL(startFrameImg.file) : ''));
            const base64 = await resizeImage(blob);
            imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
          } catch(e) {}
        }

        if (!imagePayload && realtorImg) {
          let compositePrompt = `
The FIRST image is the REALTOR/AGENT reference photo.
The SECOND image is the ${startRoom.label} of a property.
TASK: Generate ONE single coherent photo of this realtor standing inside the ${startRoom.label}, facing the camera with a welcoming gesture.
CRITICAL: The face/likeness must match the first reference photo exactly.
          `.trim();

          const refImages = [
            { url: realtorImg.url || (realtorImg.file ? URL.createObjectURL(realtorImg.file) : '') },
            { url: startRoom.images[0].url }
          ];

          const compResponse = await fetch(getApiUrl('/api/generate-image'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'gemini-nano-banana-3',
              prompt: compositePrompt,
              aspect_ratio: aspectRatio,
              size: '2K',
              userId: currentUserId,
              folder: 'ugc/generated',
              referenceImages: refImages,
            }),
          });

          if (compResponse.ok) {
            const compData = await compResponse.json();
            let compositeUrl = compData.imageUrl || compData.url;
            if (compData.jobId) {
              let attempts = 0;
              const pollUrl = getApiUrl(`/api/job-status/${compData.jobId}`);
              while (attempts < 30) {
                await new Promise(r => setTimeout(r, 3000));
                attempts++;
                const pollRes = await fetch(pollUrl);
                if (pollRes.ok) {
                  const pollData = await pollRes.json();
                  if (pollData.status === 'done' && pollData.imageUrl) {
                    compositeUrl = pollData.imageUrl;
                    break;
                  }
                }
              }
            }
            if (compositeUrl) {
              const blob = await fetchImageAsBlob(compositeUrl);
              const base64 = await resizeImage(blob);
              imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
            }
          }
        }

        if (!imagePayload && startRoom.images && startRoom.images.length > 0) {
          const blob = await fetchImageAsBlob(startRoom.images[0].url);
          const base64 = await resizeImage(blob);
          imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
        }

        let finalPrompt = segmentData.prompt;
        finalPrompt += `\n\nSTRICT GEOMETRY PRESERVATION: Do NOT morph, warp, distort, or flip the room layout. Cut to the scene is completely fine, but absolutely NO morphing between objects. The background structure, walls, cabinets, furniture, and geometric details MUST remain 100% stable. No weird transitions. Only smooth, steady forward walkthrough camera motion.`;

        if (realtorImg) {
          finalPrompt += `\n\nCRITICAL FACE LIKENESS LOCK: The realtor/agent in the video MUST have the exact face likeness, bone structure, skin tone, hair, and identity matching the realtor reference photo. Maintain complete facial consistency.`;
        }

        if (includeAudio && segmentData.script) {
          // Clean accidental UI labels like "[0:00 - 0:10] BEDROOM 2:" that AI sometimes hallucinates
          const cleanScript = segmentData.script.replace(/^\[.*?\]\s*(.*?:\s*)?/, '').trim();
          finalPrompt += `\n\nThe person in the video is speaking to the camera. They say exactly: "${cleanScript}"`;
        }

        let imageToSend = '';
        if (imagePayload) {
          imageToSend = `data:${imagePayload.mimeType};base64,${imagePayload.imageBytes}`;
        }

        let refImagesList: any[] = [];
        
        if (startFrameImg) {
          try {
            const blob = await fetchImageAsBlob(startFrameImg.url || (startFrameImg.file ? URL.createObjectURL(startFrameImg.file) : ''));
            const base64 = await resizeImage(blob);
            refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
          } catch (e) {
            console.warn('[HomeTour-Omni] Failed to attach startFrameImg:', e);
          }
        }

        // Add realtor image as the primary character reference if it exists
        if (realtorImg) {
          try {
            const blob = await fetchImageAsBlob(realtorImg.url || (realtorImg.file ? URL.createObjectURL(realtorImg.file) : ''));
            const base64 = await resizeImage(blob);
            refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
          } catch (e) {
            console.warn('[HomeTour-Omni] Failed to attach realtor image as reference:', e);
          }
        }

        // Add startRoom images
        if (startRoom.images && startRoom.images.length > 0) {
          for (const img of startRoom.images) {
            try {
              const blob = await fetchImageAsBlob(img.url);
              const base64 = await resizeImage(blob);
              refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
            } catch(e) { }
          }
        }

        if (endRoom.images && endRoom.images.length > 0) {
          for (const img of endRoom.images) {
            try {
              const blob = await fetchImageAsBlob(img.url);
              const base64 = await resizeImage(blob);
              refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
            } catch (e) {
              console.warn('[HomeTour-Omni] Failed to resolve end room reference image:', e);
            }
          }
        }

        // Attach up to 2 other rooms from the sidebar to give the model more context
        const otherRooms = activeSequence.filter(r => r.id !== startRoom.id && r.id !== endRoom.id).slice(0, 2);
        for (const r of otherRooms) {
          if (r.images && r.images.length > 0) {
            try {
              const blob = await fetchImageAsBlob(r.images[0].url);
              const base64 = await resizeImage(blob);
              refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
            } catch (e) {
              console.warn('[HomeTour-Omni] Failed to resolve other room reference image:', e);
            }
          }
        }

        const resp = await fetch(getApiUrl('/api/omni-i2v'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: imageToSend || undefined,
            motionPrompt: finalPrompt,
            duration: segmentDuration,
            aspectRatio: aspectRatio === '1:1' ? '9:16' : aspectRatio as any,
            resolution: videoResolution || '720p',
            model: 'gemini-omni-1.2-flash',
            userId: currentUserId,
            generateAudio: includeAudio,
            creditReason: 'veo_fast',
            ref_images: refImagesList
          })
        });

        const galleryId = pendingGalleryIds[segmentsToGenerateList.indexOf(i)];
        const data = await resp.json();
        if (!resp.ok || !data.videoUrl) {
          throw new Error(data.error || `Segment ${i+1} generation failed`);
        }

        generatedClips.push({ index: i, url: data.videoUrl, roomId: startRoom.id, galleryId });
      }

      setRooms(prev => prev.map(r => {
        const clip = generatedClips.find(c => c.roomId === r.id);
        if (clip) {
          const segData = currentSegments.find(s => s.segmentIndex === clip.index);
          const prefix = `[${clip.index * 10}:00 - ${(clip.index + 1) * 10}:00] ${r.label.toUpperCase()}: `;
          return {
            ...r,
            generatedVideo: clip.url,
            script: segData ? `${prefix}${segData.script}` : r.script,
            prompt: segData ? segData.prompt : r.prompt,
            duration: segmentDuration
          };
        }
        return r;
      }));

      generatedClips.forEach(clip => {
        updateGalleryItem(clip.galleryId, {
          loading: false,
          url: clip.url
        });
        setTimeline(prev => [
          ...prev,
          {
            id: clip.galleryId,
            url: clip.url,
            start: 0,
            end: segmentDuration,
            duration: segmentDuration,
            type: 'video'
          }
        ]);
      });

      showToast(`Successfully generated ${numSegments} continuous transition segments!`, 'success');
    } catch (e: any) {
      pendingGalleryIds.forEach(id => {
         updateGalleryItem(id, { loading: false, error: e.message });
      });
      if (!isAdmin && !isGlobalAdmin) {
        refund('veo_fast', totalCost as any);
      }
      handleApiError(e, 'Continuous walkthrough generation');
    } finally {
      setIsGeneratingContinuousVideo(false);
      setVideoProgressMsg('');
    }
  };

  // ── Generate AI image for active room ─────────────────────────
  const generateActiveRoomImage = async () => {
    const room = rooms.find(r => r.id === activeRoomId);
    if (!room) return;

    const imgCost = getImageCost();
    if (!isAdmin && !isGlobalAdmin) {
      const spendRes = await spend('veo_fast', imgCost as any);
      if (!spendRes || !spendRes.success) {
        showToast(`Need ${imgCost} Coins to generate image`, 'error');
        return;
      }
    }

    setGeneratingRoomId(room.id);
    showToast(`Generating ${room.label} image...`, 'info');

    const galleryId = `room-img-${Date.now()}`;
    addToGallery({ id: galleryId, type: 'image', url: '', loading: true });

    try {
      let prompt = '';
      let refImages: any[] | undefined = undefined;

      const getBase64WithPrefix = async (imgObj: any) => {
        if (!imgObj) throw new Error("No image data found");
        let blob = imgObj.file;
        const rawUrl = typeof imgObj === 'string' ? imgObj : (imgObj.url || imgObj.dataUrl || imgObj.imageUrl || '');
        if (!blob && rawUrl) blob = await fetchImageAsBlob(rawUrl) as any;
        if (!blob) throw new Error("No image data found");
        const b64 = await fileToBase64(blob);
        return `data:${blob.type || 'image/jpeg'};base64,${b64}`;
      };

      if (realtorImg && room.images && room.images.length > 0) {
        prompt = `The FIRST image is the REALTOR/AGENT reference photo.\nThe SECOND image is the ${room.label} of a property.\nTASK: Generate ONE single coherent ultra-realistic photo of this realtor standing inside the ${room.label}, facing the camera with a welcoming gesture.\nCRITICAL: The agent's face, identity, and likeness MUST exactly match the first reference photo.\nThe room background must match the second image exactly.\nUltra-realistic, lifelike texture, cinematic realism. No collage. One unified photo.`;
        refImages = [
          { url: await getBase64WithPrefix(realtorImg) },
          { url: await getBase64WithPrefix(room.images[0]) }
        ];
      } else if (realtorImg && (!room.images || room.images.length === 0)) {
        prompt = `Ultra realistic photo of a real estate agent standing inside a ${room.label}. CRITICAL: The agent's face and likeness MUST exactly match the provided reference photo. Natural lighting, warm and welcoming, lifelike textures, ultra-realistic.`;
        refImages = [{ url: await getBase64WithPrefix(realtorImg) }];
      } else if (!realtorImg && room.images && room.images.length > 0) {
        prompt = `Ultra realistic architectural photography of a ${room.label}. Enhance the provided room photo. Lifelike textures, bright natural lighting, ultra-realistic, 8k resolution.`;
        refImages = [{ url: await getBase64WithPrefix(room.images[0]) }];
      } else {
        prompt = `Ultra realistic architectural photography of a ${room.label}. Lifelike textures, bright natural lighting, ultra-realistic, 8k resolution.`;
        refImages = undefined;
      }

      if (realtorImg) {
        prompt += `\n\nCRITICAL FACE LIKENESS LOCK: Preserve every facial feature of the agent exactly — bone structure, eye shape, skin tone, nose, lips, and natural asymmetry. The face must remain 100% identical to the reference photo without any change in face symmetry.
SKIN REALISM: Enforce ultra-realistic human skin with visible pores, natural skin texture, micro-hair details, and subtle imperfections. Do NOT airbrush, do NOT use beauty filters, and do NOT make the skin look plastic or cartoonish. It must look like an ultra-natural, unedited photo of a real person.`;
      }

      const response = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: imgEngine === 'gpt-image-2.6-sunburst' || imgEngine === 'gpt-image-2.5-sunburst' ? 'gpt-image-2.6-sunburst' : imgEngine === 'gpt-image-2.6-flare' || imgEngine === 'gpt-image-2.5-flare' ? 'gpt-image-2.6-flare' : imgEngine === 'gpt2' ? 'gpt-image-2' : imgEngine === 'nb2-lite' ? 'nano-banana-2-lite' : imgEngine === 'nb2-open' ? 'nano-banana-2-open' : 'gemini-nano-banana-3',
          prompt,
          aspect_ratio: aspectRatio,
          size: '2K',
          userId: currentUserId,
          creditReason: 'veo_fast',
          folder: 'ugc/generated',
          referenceImages: refImages,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        let imageUrl = data.imageUrl || data.url;

        if (data.jobId) {
          let attempts = 0;
          const pollUrl = getApiUrl(`/api/job-status/${data.jobId}`);
          while (attempts < 30) {
            await new Promise(r => setTimeout(r, 3000));
            attempts++;
            const pollRes = await fetch(pollUrl);
            if (pollRes.ok) {
              const pollData = await pollRes.json();
              if (pollData.status === 'done' && pollData.imageUrl) {
                imageUrl = pollData.imageUrl;
                break;
              }
            }
          }
        }

        if (imageUrl) {
          const blob = await fetchImageAsBlob(imageUrl);
          const file = new File([blob], `room-${room.id}.jpg`, { type: 'image/jpeg' });
          const url = URL.createObjectURL(blob);
          
          setRooms(prev => prev.map(r => 
            r.id === room.id ? { ...r, images: [{ url, file }] } : r
          ));
          updateGalleryItem(galleryId, { loading: false, url, prompt });
          showToast(`${room.label} image generated!`, 'success');
        } else {
           updateGalleryItem(galleryId, { loading: false });
           showToast('Failed to get image URL', 'error');
        }
      } else {
        const err = await response.json();
        throw new Error(err.error || 'Generation failed');
      }
    } catch (e: any) {
      updateGalleryItem(galleryId, { loading: false });
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', imgCost as any);
      handleApiError(e, 'Room image generation');
    }
    setGeneratingRoomId(null);
  };

  // ── Generate video for single room ───────────────────────────
  const generateRoomVideo = async (room: RoomSlot) => {
    if (!room.images || room.images.length === 0) {
      showToast('Upload a photo for this room first', 'error');
      return;
    }

     const unitCost = getCurrentCost(false, room.duration);
    if (!isAdmin && !isGlobalAdmin) {
      const spendRes = await spend('veo_fast', unitCost as any);
      if (!spendRes?.success) {
        showToast(`Need ${unitCost} Coins to generate this room`, 'error');
        return;
      }
    }

    setGeneratingRoomId(room.id);
    setVideoProgressMsg(`Generating ${room.label}...`);

    const galleryId = `room-vid-${Date.now()}`;
    addToGallery({ id: galleryId, type: 'video', url: '', loading: true });

    try {
      let imagePayload: { imageBytes: string; mimeType: string } | undefined;

      if (startFrameImg) {
        try {
          const blob = await fetchImageAsBlob(startFrameImg.url || (startFrameImg.file ? URL.createObjectURL(startFrameImg.file) : ''));
          const base64 = await resizeImage(blob);
          imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
        } catch(e) {}
      }

      if (!imagePayload && realtorImg && room.images && room.images.length > 0) {
        let compositePrompt = `
The FIRST image is the REALTOR/AGENT reference photo.
The SECOND image is the ${room.label} of a property.
TASK: Generate ONE single coherent ultra-realistic photo of this realtor 
standing inside the ${room.label}, facing the camera 
with a welcoming gesture. 
CRITICAL: The agent's face, identity, and likeness MUST exactly match the first reference photo.
The room background must match the second image exactly.
Ultra-realistic, lifelike textures, cinematic realism. 
No collage. One unified photo.
        `.trim();

        if (realtorImg) {
          compositePrompt += `\n\nCRITICAL FACE LIKENESS LOCK: Preserve every facial feature of the agent exactly — bone structure, eye shape, skin tone, nose, lips, and natural asymmetry. The face must remain 100% identical to the reference photo without any change in face symmetry.
SKIN REALISM: Enforce ultra-realistic human skin with visible pores, natural skin texture, micro-hair details, and subtle imperfections. Do NOT airbrush, do NOT use beauty filters, and do NOT make the skin look plastic or cartoonish. It must look like an ultra-natural, unedited photo of a real person.`;
        }

        const getBase64WithPrefix = async (imgObj: { url?: string; file?: File }) => {
          let blob = imgObj.file;
          if (!blob && imgObj.url) blob = await fetchImageAsBlob(imgObj.url) as any;
          if (!blob) throw new Error("No image data found");
          const b64 = await fileToBase64(blob);
          return `data:${blob.type || 'image/jpeg'};base64,${b64}`;
        };

        const refImages: any[] = [
          { url: await getBase64WithPrefix(realtorImg) },
          { url: await getBase64WithPrefix(room.images[0]) }
        ];

        const response = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'gemini-nano-banana-3',
            prompt: compositePrompt,
            aspect_ratio: aspectRatio,
            size: '2K',
            userId: currentUserId,
            folder: 'ugc/generated',
            referenceImages: refImages,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          let compositeUrl = data.imageUrl || data.url;

          // Poll job status if jobId is returned
          if (data.jobId) {
            let attempts = 0;
            const pollUrl = getApiUrl(`/api/job-status/${data.jobId}`);
            while (attempts < 30) {
              await new Promise(r => setTimeout(r, 3000));
              attempts++;
              const pollRes = await fetch(pollUrl);
              if (pollRes.ok) {
                const pollData = await pollRes.json();
                if (pollData.status === 'done' && pollData.imageUrl) {
                  compositeUrl = pollData.imageUrl;
                  break;
                }
              }
            }
          }

          if (compositeUrl) {
            const blob = await fetchImageAsBlob(compositeUrl);
            const base64 = await resizeImage(blob);
            imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
          }
        }
      } else if (!imagePayload && room.images && room.images.length > 0) {
        // Just use room image directly
        const blob = await fetchImageAsBlob(room.images[0].url);
        const base64 = await resizeImage(blob);
        imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
      }

      let finalPrompt = room.prompt || buildRoomTourPrompt({
        roomLabel: room.label,
        roomScript: room.script || `Welcome to the ${room.label}`,
        hasRealtor: !!realtorImg,
        propertyName: propertyName || 'Realistic Property',
        shotIndex: rooms.filter(r => r.images && r.images.length > 0).findIndex(r => r.id === room.id),
        totalRooms: rooms.filter(r => r.images && r.images.length > 0).length,
        tourStyle,
      });

      // Inject ultra-realistic override for video
      if (!room.prompt) {
        finalPrompt += " -- cinematic ultra-realistic video, lifelike textures, highly realistic lighting, natural human motion. Focus on realism rather than commercial premium aesthetics.";
      }

      let imageToSend = '';
      if (imagePayload) {
        imageToSend = `data:${imagePayload.mimeType};base64,${imagePayload.imageBytes}`;
      }

      // Add strict geometry and layout preservation to prevent morphing, transitions, flips or perspective warping
      finalPrompt += `\n\nSTRICT GEOMETRY PRESERVATION: Do NOT morph, warp, distort, or flip the room layout. Cut to the scene is completely fine, but absolutely NO morphing between objects. The background structure, walls, kitchen counters, cabinets, furniture, and geometric details MUST remain 100% stable and identical to the starting frame image. No weird transitions. Only very subtle, slow, steady camera motion (like a slow dolly forward or a subtle pan).`;

      // Add a short face-consistency instruction when a realtor image is present
      if (realtorImg) {
        finalPrompt += `\n\nCRITICAL FACE LIKENESS LOCK: The realtor/agent in the video MUST have the exact face likeness, bone structure, skin tone, hair, and identity matching the realtor reference photo. Maintain complete facial consistency.`;
      }

      if (includeAudio && room.script) {
        // Clean accidental UI labels like "[0:00 - 0:10] BEDROOM 2:" that AI sometimes hallucinates
        const cleanScript = room.script.replace(/^\[.*?\]\s*(.*?:\s*)?/, '').trim();
        finalPrompt += `\n\nThe person in the video is speaking to the camera. They say exactly: "${cleanScript}"`;
      }

      const headers: any = { 'Content-Type': 'application/json' };
      const customKey = getApiKey();
      if (customKey) headers['x-admin-trial-key'] = customKey;

      // Resolve realtor image as a reference image for face identity lock in Omni Flash
      let refImagesList: any[] = [];
      
      if (startFrameImg) {
        try {
          const blob = await fetchImageAsBlob(startFrameImg.url || (startFrameImg.file ? URL.createObjectURL(startFrameImg.file) : ''));
          const base64 = await resizeImage(blob);
          refImagesList.push({ url: `data:${blob.type || 'image/jpeg'};base64,${base64}` });
        } catch (e) {
          console.warn('[HomeTour-Omni] Failed to attach startFrameImg:', e);
        }
      }
      
      if (realtorImg) {
        try {
          const blob = await fetchImageAsBlob(realtorImg.url || (realtorImg.file ? URL.createObjectURL(realtorImg.file) : ''));
          const base64 = await resizeImage(blob);
          refImagesList.push({ url: `data:${blob.type || 'image/jpeg'};base64,${base64}` });
        } catch (e) {
          console.warn('[HomeTour-Omni] Failed to resolve realtor reference image:', e);
        }
      }

      // Add all images of the current room as references
      if (room.images && room.images.length > 0) {
        for (const img of room.images) {
          try {
            const blob = await fetchImageAsBlob(img.url);
            const base64 = await resizeImage(blob);
            refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
          } catch (e) {
            console.warn('[HomeTour-Omni] Failed to attach current room image:', e);
          }
        }
      }

      // Attach up to 3 other rooms from the sidebar to give the model more context
      const otherRooms = rooms.filter(r => r.images && r.images.length > 0 && r.id !== room.id).slice(0, 3);
      for (const r of otherRooms) {
        if (r.images && r.images.length > 0) {
          try {
            const blob = await fetchImageAsBlob(r.images[0].url);
            const base64 = await resizeImage(blob);
            refImagesList.push({ url: `data:image/jpeg;base64,${base64}` });
          } catch (e) {
            console.warn('[HomeTour-Omni] Failed to resolve other room reference image:', e);
          }
        }
      }

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          image: imageToSend || undefined,
          motionPrompt: finalPrompt.substring(0, 2000),
          duration: room.duration,
          aspectRatio: aspectRatio === '1:1' ? '9:16' : aspectRatio as any,
          resolution: videoResolution || '720p',
          model: 'gemini-omni-1.2-flash',
          userId: currentUserId,
          generateAudio: includeAudio,
          creditReason: 'veo_fast',
          ref_images: refImagesList
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error('Your property video could not be generated. Please try again.');
      if (!data.videoUrl) throw new Error('Your property video could not be generated. Please try again.');

      const directUrl = data.videoUrl;
      const timelineId = `room-${room.id}-${Date.now()}`;

      // Update room with generated video instantly using direct URL
      setRooms(prev => prev.map(r =>
        r.id === room.id ? { ...r, generatedVideo: directUrl } : r
      ));

      // Add to gallery + timeline instantly using direct URL
      updateGalleryItem(galleryId, { loading: false, url: directUrl, prompt: finalPrompt });

      // Add to timeline
      setTimeline(prev => [
        ...prev,
        {
          id: timelineId,
          url: directUrl,
          start: 0,
          end: room.duration,
          duration: room.duration,
          type: 'video'
        }
      ]);

      showToast(`${room.label} done ✓`, 'success');
      setGeneratingRoomId(null);
      setVideoProgressMsg('');
      return;

    } catch (e: any) {
      const errMsg = e.message || JSON.stringify(e);
      updateGalleryItem(galleryId, { loading: false, error: `Error: ${errMsg}` });
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', unitCost as any);
      handleApiError(e, 'Room video generation');
    }

    setGeneratingRoomId(null);
    setVideoProgressMsg('');
  };

  // ── Generate ALL rooms sequentially ──────────────────────────
  const generateFullTour = async () => {
    const filledRooms = rooms.filter(r => r.images && r.images.length > 0);
    if (filledRooms.length === 0) {
      showToast('Upload room photos first', 'error');
      return;
    }
    if (!rooms.some(r => r.script)) {
      await generateTourScripts();
    }

    setIsGeneratingVideo(true);

    for (let i = 0; i < filledRooms.length; i++) {
      setVideoProgressMsg(
        `Room ${i + 1}/${filledRooms.length} — ${filledRooms[i].label}`
      );
      await generateRoomVideo(filledRooms[i]);

      if (i < filledRooms.length - 1) {
        await new Promise(r => setTimeout(r, 2000));
      }
    }

    setIsGeneratingVideo(false);
    setVideoProgressMsg('');
    showToast(
      `Full tour complete! ${filledRooms.length} clips in timeline — hit Render!`,
      'success'
    );
  };

  // ── Helpers ───────────────────────────────────────────────────
  const getActiveWalkthroughSequence = () => {
    // 1. Check if active room has 2 or more uploaded photos
    const activeRoomObj = rooms.find(r => r.id === activeRoomId);
    if (activeRoomObj && activeRoomObj.images && activeRoomObj.images.length >= 2) {
      return activeRoomObj.images.map((img, idx) => ({
        id: `${activeRoomObj.id}-${idx}`,
        label: `${activeRoomObj.label} (Shot ${idx + 1})`,
        images: [img]
      }));
    }

    // 2. Otherwise collect all rooms with uploaded photos
    const filled = rooms.filter(r => r.images && r.images.length > 0);
    if (filled.length >= 2) {
      return filled.map(r => ({
        id: r.id,
        label: r.label,
        images: r.images
      }));
    }

    // 3. Otherwise flatten any uploaded photos across all rooms
    const allPhotos: { id: string; label: string; images: { url: string; file: File }[] }[] = [];
    rooms.forEach(r => {
      if (r.images && r.images.length > 0) {
        r.images.forEach((img, idx) => {
          allPhotos.push({
            id: `${r.id}-${idx}`,
            label: `${r.label}${r.images.length > 1 ? ` (Shot ${idx + 1})` : ''}`,
            images: [img]
          });
        });
      }
    });

    if (allPhotos.length > 0) return allPhotos;

    // Default fallback if no room photos uploaded yet
    return rooms.slice(0, 2).map(r => ({ id: r.id, label: r.label, images: [] }));
  };

  const resolveMentionedRoomIds = (text: string): string[] => {
    if (!text) return [];
    let textToAnalyze = text;
    if (text.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(text);
        textToAnalyze = [
          parsed.prompt || '',
          parsed.dialogue || '',
          JSON.stringify(parsed.room_references || []),
          JSON.stringify(parsed.character_reference || [])
        ].join(' ');
      } catch (e) {}
    }

    const tokens = Array.from(textToAnalyze.matchAll(/@([a-zA-Z0-9_\-]+)/g)).map(m => m[1].toLowerCase());
    if (tokens.length === 0) return [];
    const matchedRoomIds = new Set<string>();

    rooms.forEach(r => {
      const roomToken = roomToMentionToken(r.label).toLowerCase();
      const roomLabelLower = r.label.toLowerCase();

      const isMatched = tokens.some(t => {
        if (t === roomToken || t === r.id.toLowerCase()) return true;
        if (roomToken.includes(t) || t.includes(roomToken)) return true;
        if (roomLabelLower.includes(t) || t.includes(roomLabelLower)) return true;
        if ((t === 'exterior' || t === 'front' || t === 'facade' || t === 'outdoor') && (r.id === 'front' || roomLabelLower.includes('front'))) return true;
        if ((t === 'living' || t === 'hall' || t === 'lounge') && r.id === 'living') return true;
        if ((t === 'bed' || t === 'bedroom') && r.id.startsWith('bedroom')) return true;
        if ((t === 'bath' || t === 'washroom') && r.id === 'bathroom') return true;
        if ((t === 'lawn' || t === 'garden') && r.id === 'lawn') return true;
        return false;
      });

      if (isMatched) {
        matchedRoomIds.add(r.id);
      }
    });

    return Array.from(matchedRoomIds);
  };

  const activeSequence = getActiveWalkthroughSequence();
  const filledRoomCount = rooms.filter(r => r.images && r.images.length > 0).length;
  const mentionableRooms = [
    ...(realtorImg ? [{
      id: 'realtor',
      label: 'Realtor / Host',
      thumb: realtorImg.url,
      type: 'realtor' as const
    }] : []),
    ...rooms
      .filter(r => r.images && r.images.length > 0)
      .map(r => ({
        id: r.id,
        label: r.label,
        thumb: r.images[0].url,
        type: 'room' as const
      }))
  ];
  const sequenceShotCount = activeSequence.length;
  const totalDuration = rooms
    .filter(r => r.images && r.images.length > 0)
    .reduce((acc, r) => acc + r.duration, 0);
  const activeRoom = rooms.find(r => r.id === activeRoomId) || rooms[0];

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(typeof window !== 'undefined' && window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const sidebarWidth = isMobile ? (typeof window !== 'undefined' ? Math.min(Math.round(window.innerWidth * 0.88), 350) : 340) : 288;

  // ── Render ────────────────────────────────────────────────────

  return {
    activeRoom,
    activeRoomId,
    activeSequence,
    addCustomRoom,
    addToGallery,
    aspectRatio,
    autoWriteMode,
    chatTab,
    continuousDuration,
    continuousScript,
    continuousSegments,
    currentUserId,
    fetchImageAsBlob,
    filledRoomCount,
    generateActiveRoomImage,
    generateContinuousTourScript,
    generateContinuousVideo,
    generateFullTour,
    generateRoomVideo,
    generateSingleRoomScript,
    generateTourScripts,
    generatingRoomId,
    getActiveWalkthroughSequence,
    getApiKey,
    getCurrentCost,
    getImageCost,
    handleApiError,
    handleRealtorUpload,
    handleRoomUpload,
    handleSplitManualPrompt,
    handleStartFrameUpload,
    imgEngine,
    includeAudio,
    isAdmin,
    isChatCollapsed,
    isGeneratingContinuousScript,
    isGeneratingContinuousVideo,
    isGeneratingScripts,
    isGeneratingSingleScript,
    isGeneratingVideo,
    isGlobalAdmin,
    isMobile,
    isSidebarOpen,
    language,
    manualDuration,
    mentionableRooms,
    pathStyle,
    propertyLocation,
    propertyName,
    propertyPrice,
    realtorImg,
    refund,
    removeRoom,
    removeRoomImage,
    rooms,
    selectedContinuousSegments,
    sequenceShotCount,
    setActiveRoomId,
    setAspectRatio,
    setAutoWriteMode,
    setChatTab,
    setContinuousDuration,
    setContinuousScript,
    setContinuousSegments,
    setGeneratingRoomId,
    setImgEngine,
    setIsChatCollapsed,
    setIsGeneratingContinuousScript,
    setIsGeneratingContinuousVideo,
    setIsGeneratingScripts,
    setIsGeneratingSingleScript,
    setIsGeneratingVideo,
    setIsMobile,
    setIsSidebarOpen,
    setLanguage,
    setManualDuration,
    setPathStyle,
    setPropertyLocation,
    setPropertyName,
    setPropertyPrice,
    setRealtorImg,
    setRooms,
    setSelectedContinuousSegments,
    setStartFrameImg,
    setTimeline,
    setTourMode,
    setTourStyle,
    setVideoGenMode,
    setVideoProgressMsg,
    showToast,
    sidebarWidth,
    spend,
    startFrameImg,
    totalDuration,
    tourMode,
    tourStyle,
    updateGalleryItem,
    updateRoomDuration,
    videoGenMode,
    videoProgressMsg,
    videoResolution
  };
}

export type HomeTourState = ReturnType<typeof useHomeTourState>;
