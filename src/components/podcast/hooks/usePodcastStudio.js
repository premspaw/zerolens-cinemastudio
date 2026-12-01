import { useState, useRef } from 'react';
import { useShorts } from '../../../hooks/useShorts';
import { useAppStore } from '../../../store';
import { getApiUrl } from '../../../config/apiConfig';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import {
  LANGUAGES,
  THEMES,
  uid,
  fileToBase64,
  resizeImageBlob,
  createWavUrl,
  uploadToGCS,
} from '../podcastConstants';

export function usePodcastStudio() {
  const { spend, refund } = useShorts();
  const userProfile = useAppStore((s) => s.userProfile);

  // hosts
  const [hosts, setHosts] = useState([
    { name: 'Host 1', voice: 'Kore', imgUrl: null, imgFile: null, generatedImg: null },
    { name: 'Host 2', voice: 'Puck', imgUrl: null, imgFile: null, generatedImg: null },
  ]);
  const updateHost = (i, u) =>
    setHosts((p) => p.map((h, idx) => (idx === i ? { ...h, ...u } : h)));

  // config
  const [lang, setLang] = useState(LANGUAGES[0]);
  const [theme, setTheme] = useState(THEMES[0]);
  const [aspect, setAspect] = useState('9:16');
  const [duration, setDuration] = useState('8');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');

  // podcast setup
  const [podcastLocation, setPodcastLocation] = useState('');

  // image engine
  const [imgEngine, setImgEngine] = useState('nb2');
  const [gpt2Quality, setGpt2Quality] = useState('low');

  // gallery
  const [gallery, setGallery] = useState([]);
  const [brokenGalleryIds, setBrokenGalleryIds] = useState(new Set());
  const addToGallery = (item) =>
    setGallery((prev) => [item, ...prev].slice(0, 60));

  // dialogue
  const [lines, setLines] = useState([
    { id: uid(), hostId: 0, text: '', type: 'Intro', audioUrl: null, videoUrl: null },
    { id: uid(), hostId: 1, text: '', type: 'Discussion', audioUrl: null, videoUrl: null },
  ]);
  const [activeLine, setActiveLine] = useState(0);

  const updateLine = (i, u) =>
    setLines((p) => p.map((l, idx) => (idx === i ? { ...l, ...u } : l)));
  const removeLine = (i) => {
    setLines((p) => p.filter((_, idx) => idx !== i));
    setActiveLine((a) => Math.max(0, a - (i <= a ? 1 : 0)));
  };
  const moveLine = (i, d) =>
    setLines((p) => {
      const n = [...p];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const addLine = (h) =>
    setLines((p) => [
      ...p,
      { id: uid(), hostId: h, text: '', type: 'Discussion', audioUrl: null, videoUrl: null },
    ]);

  // generation state
  const [genScript, setGenScript] = useState(false);
  const [genH0Img, setGenH0Img] = useState(false);
  const [genH1Img, setGenH1Img] = useState(false);
  const [genAudioIdx, setGenAudioIdx] = useState(null);
  const [genVideoIdx, setGenVideoIdx] = useState(null);
  const [videoMsg, setVideoMsg] = useState('');

  // monitor
  const [previewVideo, setPreviewVideo] = useState(null);
  const [monitorMode, setMonitorMode] = useState('hosts');
  const videoRef = useRef(null);

  // global window bridge for setting preview
  if (typeof window !== 'undefined') {
    window._podcastSetPreview = (url) => {
      setPreviewVideo(url);
      setMonitorMode('video');
    };
  }

  // toast
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };
  const handleErr = (e, ctx) => {
    console.error(ctx, e);
    showToast(`${ctx}: ${e?.message || e}`, 'error');
  };

  // Generate Script
  const generateScript = async () => {
    if (!topic.trim()) return showToast('Enter a topic first', 'error');
    setGenScript(true);
    try {
      const prompt = `Write a natural ${lang.label} podcast conversation about: "${topic}".
Podcast: "${title || 'Untitled'}"
Host 1: ${hosts[0].name}
Host 2: ${hosts[1].name}
Rules:
- Write in ${lang.label} (use native script if not English)
- 6–8 exchanges, alternating hosts, 20–30 words each
- Mix: 1 intro, 4+ discussion, 1 outro exchange
- Sound authentic, conversational, not scripted
Return ONLY valid JSON: { "lines": [{ "hostId": 0, "text": "...", "type": "Intro" }, ...] }`;

      const res = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-2.5-flash',
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      let parsed;
      try {
        parsed = JSON.parse(data.text || '{}');
      } catch {
        parsed = {};
      }
      if (parsed.lines?.length) {
        setLines(
          parsed.lines.map((l) => ({
            id: uid(),
            hostId: l.hostId ?? 0,
            text: l.text || '',
            type: l.type || 'Discussion',
            audioUrl: null,
            videoUrl: null,
          }))
        );
        setActiveLine(0);
        showToast(`Script ready in ${lang.label}!`, 'success');
      } else {
        showToast('Script generation returned empty — try rephrasing topic', 'error');
      }
    } catch (e) {
      handleErr(e, 'Script generation');
    }
    setGenScript(false);
  };

  // Generate Host AI Image
  const generateHostImg = async (i) => {
    const host = hosts[i];
    if (!host.imgFile) return showToast('Upload a photo first', 'error');
    if (i === 0) setGenH0Img(true);
    else setGenH1Img(true);
    try {
      const locationDesc = podcastLocation.trim()
        ? `Location/Setup: ${podcastLocation.trim()}.`
        : '';
      const combinedScene = `${theme.prompt}${locationDesc ? ' ' + locationDesc : ''}`;
      const basePrompt = `This is the reference photo of "${host.name}". Generate a professional wide-angle portrait of this EXACT person sitting in a podcast setup. Setting: ${combinedScene}. The host should be at a desk with a professional condenser microphone, looking natural and authentic. Style: cinematic photography, ultra-realistic, 8k, perfect lighting, depth of field. Match the person's face and features from the reference photo with 100% consistency. No extra text, no watermarks.`;

      if (imgEngine === 'gpt2') {
        const b64DataUrl = await new Promise((res) => {
          const r = new FileReader();
          r.onload = () => res(r.result);
          r.readAsDataURL(host.imgFile);
        });
        const gptRes = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'gpt-image-2',
            prompt: basePrompt,
            quality: gpt2Quality,
            size:
              aspect === '16:9'
                ? '1536x1024'
                : aspect === '1:1'
                ? '1024x1024'
                : '1024x1536',
            image: b64DataUrl,
          }),
        });
        if (!gptRes.ok) throw new Error(await gptRes.text());
        const gptData = await gptRes.json();
        const url = gptData.url || gptData.imageUrl;
        if (url) {
          updateHost(i, { generatedImg: url });
          addToGallery({ id: Date.now().toString(), type: 'image', url, prompt: basePrompt });
          showToast(`Host ${i + 1} AI portrait ready! (GPT Image 2)`, 'success');
        } else {
          updateHost(i, { generatedImg: host.imgUrl });
          showToast('Using original photo as reference', 'info');
        }
      } else {
        const b64 = await fileToBase64(host.imgFile);
        const res = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            parts: [
              { inlineData: { mimeType: host.imgFile.type, data: b64 } },
              { text: basePrompt },
            ],
            model:
              imgEngine === 'nb2-lite'
                ? 'nano-banana-2-lite'
                : imgEngine === 'nb2-open'
                ? 'nano-banana-2-open'
                : 'nano-banana-pro',
            generationConfig: {
              imageConfig: {
                aspectRatio:
                  aspect === '9:16' ? '9:16' : aspect === '16:9' ? '16:9' : '1:1',
              },
            },
          }),
        });
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        if (data.imageData) {
          const imgDataUrl = `data:image/png;base64,${data.imageData}`;
          updateHost(i, { generatedImg: imgDataUrl });
          addToGallery({ id: Date.now().toString(), type: 'image', url: imgDataUrl, prompt: basePrompt });
          showToast(`Host ${i + 1} AI portrait ready!`, 'success');
          uploadToGCS(imgDataUrl, 'image', `Podcast host ${i + 1} portrait`);
        } else {
          updateHost(i, { generatedImg: host.imgUrl });
          showToast('Using original photo as reference', 'info');
        }
      }
    } catch (e) {
      handleErr(e, `Host ${i + 1} image`);
    }
    if (i === 0) setGenH0Img(false);
    else setGenH1Img(false);
  };

  // Generate Audio
  const generateAudio = async (lineIdx) => {
    const line = lines[lineIdx];
    if (!line?.text?.trim()) return;
    setGenAudioIdx(lineIdx);
    try {
      const host = hosts[line.hostId];
      const res = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: line.text }] }],
          model: 'gemini-2.5-flash-preview-tts',
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: host.voice || 'Kore' } },
            },
          },
        }),
      });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      if (data.audio) {
        updateLine(lineIdx, { audioUrl: createWavUrl(data.audio) });
        showToast(`Voice generated for line ${lineIdx + 1}`, 'success');
      }
    } catch (e) {
      handleErr(e, 'Voice generation');
    }
    setGenAudioIdx(null);
  };

  const generateAllAudio = async () => {
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].text?.trim()) {
        await generateAudio(i);
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  };

  // Generate Video
  const generateVideo = async (lineIdx) => {
    const line = lines[lineIdx];
    if (!line?.text?.trim()) return;
    const host = hosts[line.hostId];
    const refImg = host.generatedImg || host.imgUrl;
    if (!refImg)
      return showToast(`Upload/generate Host ${line.hostId + 1} photo first`, 'error');

    const cost = 93;
    const store = useAppStore.getState();
    if (!ensureSignedInOrRedirect({ userProfile: store.userProfile, isAdmin: store.isAdmin, returnTab: 'ugc' })) return;
    if (store.userShorts < cost && store.userProfile?.role !== 'admin') {
      showToast(`Need ${cost} Shorts`, 'error');
      store.setActiveTab('pricing');
      return;
    }
    const spendRes = await spend('veo_fast', cost);
    if (!spendRes?.success) {
      showToast('Insufficient Shorts!', 'error');
      useAppStore.getState().setActiveTab('pricing');
      return;
    }

    setGenVideoIdx(lineIdx);
    setVideoMsg('Initializing Veo 3.1…');
    try {
      const res = await fetch(refImg.startsWith('data:') ? refImg : refImg);
      const blob = await res.blob();
      const imageBase64 = await resizeImageBlob(blob);

      const prompt = `${host.name} — ${hosts[line.hostId].voice} voice — podcast presenter speaking directly to camera. ${theme.prompt}. The host is saying: "${line.text}". Natural lip-sync, authentic expression, ${lang.label} podcast style, UGC authentic look.`.substring(0, 900);

      const veoRes = await fetch(getApiUrl('/api/veo/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          image: { imageBytes: imageBase64, mimeType: 'image/jpeg' },
          config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: aspect === '1:1' ? '9:16' : aspect,
            durationSeconds: +duration,
            includeAudio: false,
          },
        }),
      });
      if (!veoRes.ok) throw new Error(await veoRes.text());
      const veoData = await veoRes.json();

      const pollMsgs = [
        'Generating Frames…',
        'Animating Host…',
        'Lip-Sync Processing…',
        'Rendering…',
        'Finalizing…',
      ];
      let done = veoData.done || false;
      let opName = veoData.operationName || veoData.name;
      let videoUri = veoData.videoUri || null;
      let pc = 0;

      while (!done) {
        await new Promise((r) => setTimeout(r, 10000));
        setVideoMsg(pollMsgs[Math.min(pc++, pollMsgs.length - 1)]);
        try {
          const pRes = await fetch(
            getApiUrl(`/api/veo/status?operation=${encodeURIComponent(opName)}`)
          );
          if (pRes.ok) {
            const pd = await pRes.json();
            done = pd.done;
            if (done) videoUri = pd.videoUri || pd.uri;
          } else {
            done = true;
          }
        } catch {
          done = true;
        }
      }

      if (videoUri) {
        setVideoMsg('Downloading…');
        const dlRes = await fetch(videoUri);
        const dlBlob = await dlRes.blob();
        const url = URL.createObjectURL(dlBlob);
        updateLine(lineIdx, { videoUrl: url });
        setPreviewVideo(url);
        setMonitorMode('video');
        showToast(`Clip ready for line ${lineIdx + 1}!`, 'success');
        uploadToGCS(url, 'video', lines[lineIdx]?.text || 'Podcast clip');
      } else {
        showToast('No video returned — try rephrasing', 'error');
        refund('veo_fast', cost);
      }
    } catch (e) {
      refund('veo_fast', cost);
      handleErr(e, 'Video generation');
    }
    setGenVideoIdx(null);
    setVideoMsg('');
  };

  const voiced = lines.filter((l) => l.audioUrl).length;
  const clipped = lines.filter((l) => l.videoUrl).length;
  const progress = lines.length > 0 ? (clipped / lines.length) * 100 : 0;

  return {
    hosts,
    updateHost,
    lang,
    setLang,
    theme,
    setTheme,
    aspect,
    setAspect,
    duration,
    setDuration,
    title,
    setTitle,
    topic,
    setTopic,
    podcastLocation,
    setPodcastLocation,
    imgEngine,
    setImgEngine,
    gpt2Quality,
    setGpt2Quality,
    gallery,
    setGallery,
    brokenGalleryIds,
    setBrokenGalleryIds,
    lines,
    activeLine,
    setActiveLine,
    updateLine,
    removeLine,
    moveLine,
    addLine,
    genScript,
    genH0Img,
    genH1Img,
    genAudioIdx,
    genVideoIdx,
    videoMsg,
    previewVideo,
    setPreviewVideo,
    monitorMode,
    setMonitorMode,
    videoRef,
    toast,
    setToast,
    showToast,
    generateScript,
    generateHostImg,
    generateAudio,
    generateAllAudio,
    generateVideo,
    voiced,
    clipped,
    progress,
  };
}

