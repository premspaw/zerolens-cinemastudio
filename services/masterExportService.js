import fs from 'fs';
import path from 'path';
import { fetchAllowedProxyResource } from '../server/utils/safeProxy.js';
import { createExportTempDirectory, validateExportInput } from '../server/utils/exportTemp.js';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { fileURLToPath } from 'url';
import * as audioService from './audioService.js';
import * as storageService from './storageService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EXPORT_SHORT_EDGES = new Map([['320p', 360], ['360p', 360], ['480p', 480], ['1080p', 1080], ['1440p', 1440]]);

// Set ffmpeg & ffprobe binary paths so duration/audio stream probing works on Windows & Cloud Run
if (ffmpegStatic) ffmpeg.setFfmpegPath(ffmpegStatic);
if (ffprobeStatic?.path) ffmpeg.setFfprobePath(ffprobeStatic.path);

function probeClipMediaInfo(filePath, fallbackSec = 15) {
    return new Promise((resolve) => {
        ffmpeg.ffprobe(filePath, (err, meta) => {
            if (err) return resolve({ duration: fallbackSec, hasAudio: true });
            const streams = Array.isArray(meta?.streams) ? meta.streams : [];
            const hasAudio = streams.some((s) => s.codec_type === 'audio');
            const dur = Number(meta?.format?.duration);
            if (Number.isFinite(dur) && dur > 0.5) return resolve({ duration: dur, hasAudio });
            const streamDur = Number(streams.find((s) => Number(s.duration) > 0.5)?.duration);
            resolve({
                duration: Number.isFinite(streamDur) && streamDur > 0.5 ? streamDur : fallbackSec,
                hasAudio,
            });
        });
    });
}

/**
 * Two-pass EBU R128 loudness normalization (I=-14 LUFS, linear=true, resampled to 48kHz)
 * run ONCE on the joined master output with -c:v copy so speech never pumps and seams never jump.
 */
async function applyTwoPassLinearLoudnorm(inputPath, outputPath, outputDuration) {
    let stderrLog = '';
    await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .audioFilters('loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json')
            .outputOptions(['-vn', '-f', 'null'])
            .output(process.platform === 'win32' ? 'NUL' : '/dev/null')
            .on('stderr', (line) => { stderrLog += `${line}\n`; })
            .on('error', reject)
            .on('end', resolve)
            .run();
    });

    const jsonMatch = stderrLog.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
    let measured = null;
    if (jsonMatch) {
        try { measured = JSON.parse(jsonMatch[0]); } catch { measured = null; }
    }

    const loudnormPass2 = measured && Number.isFinite(Number(measured.input_i))
        ? `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true,aresample=48000`
        : 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000';

    await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .outputOptions([
                '-c:v', 'copy',
                '-af', loudnormPass2,
                '-c:a', 'aac',
                '-b:a', '192k',
                '-ar', '48000',
                '-ac', '2',
                '-movflags', '+faststart',
                ...(outputDuration ? ['-t', String(outputDuration)] : []),
            ])
            .on('error', reject)
            .on('end', resolve)
            .output(outputPath)
            .run();
    });
}

/**
 * Master Ad Compiler:
 * 1. Generates TTS Voiceover from script.
 * 2. Downloads Veo video clips.
 * 3. Stitches clips, adds voiceover, and mixes background music.
 * 4. Uploads final export to Supabase/GCS.
 */
export const compileUGCAd = async (taskId, script, sceneVideos, bgMusicPath, progressCallback, targetDuration = 0, voiceoverAudio = '', soundEffectsAudio = '', nativeAudio = false, sceneTrims = [], ownerUserId = '', storageOptions = {}) => {
    validateExportInput({ script, sceneVideos, bgMusicPath });
    if (!Array.isArray(sceneTrims) || (sceneTrims.length && sceneTrims.length !== sceneVideos.length)) {
        throw Object.assign(new Error('Scene trim ranges must match the video clips.'), { status: 400 });
    }
    for (const trim of sceneTrims) {
        if (!trim || !Number.isFinite(Number(trim.start)) || !Number.isFinite(Number(trim.end)) || Number(trim.start) < 0 || Number(trim.end) <= Number(trim.start)) {
            throw Object.assign(new Error('Each scene trim needs a valid start and end time.'), { status: 400 });
        }
    }
    if (sceneTrims.length && !nativeAudio) {
        throw Object.assign(new Error('Scene trimming is only supported for clips with native synchronized audio.'), { status: 400 });
    }
    const temporary = createExportTempDirectory(path.join(__dirname, 'temp'));
    const tempDir = temporary.directory;
    const cleanup = () => temporary.cleanup();

    try {
        console.log(`[EXPORT] Starting Ad Compilation for Task: ${taskId}`);
        if (progressCallback) progressCallback(1, 5, nativeAudio ? 'Preserving Omni generated audio...' : voiceoverAudio ? 'Loading uploaded narration...' : 'Synthesizing voiceover...');

        // 1. Use supplied narration audio when present; otherwise synthesize the script.
        let voiceoverPath = '';
        if (nativeAudio) {
            // The generated video clips already contain their synchronized audio.
        } else if (voiceoverAudio) {
            const match = String(voiceoverAudio).match(/^data:(audio\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
            if (!match) throw new Error('Uploaded narration audio is not a valid base64 audio data URL.');
            const mimeType = match[1].toLowerCase();
            const extension = ({ 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/wave': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/flac': 'flac' })[mimeType];
            if (!extension) throw new Error(`Unsupported narration audio format: ${mimeType}`);
            voiceoverPath = path.join(tempDir, `voiceover.${extension}`);
            const audioBuffer = Buffer.from(match[2], 'base64');
            if (!audioBuffer.length) throw new Error('Uploaded narration audio is empty.');
            fs.writeFileSync(voiceoverPath, audioBuffer);
        } else {
            const ttsResult = await audioService.synthesizeSpeech(script.fullScript || script.hook);
            if (!ttsResult.success) throw new Error(`TTS Failed: ${ttsResult.error}`);
            fs.writeFileSync(voiceoverPath, Buffer.from(ttsResult.audioContent, 'base64'));
        }
        if (!nativeAudio) console.log(`[EXPORT] Voiceover ready: ${voiceoverPath}`);
        let voiceoverPublicUrl = '';
        if (!nativeAudio && voiceoverAudio && String(voiceoverAudio).startsWith('data:audio/')) {
            const cleanOwnerId = ownerUserId ? String(ownerUserId).trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
            const voiceStoragePath = cleanOwnerId
                ? `users/${cleanOwnerId}/audio/voiceover-${taskId}-${Date.now()}.mp3`
                : `z3d-audio/voiceover-${taskId}-${Date.now()}.mp3`;
            voiceoverPublicUrl = storageOptions.pipelineC
                ? await storageService.uploadToR2(fs.readFileSync(voiceoverPath), voiceStoragePath, 'audio/mpeg')
                : await storageService.uploadToGCS(fs.readFileSync(voiceoverPath), voiceStoragePath, 'audio/mpeg');
        }

        let soundEffectsPath = '';
        if (soundEffectsAudio) {
            const match = String(soundEffectsAudio).match(/^data:(audio\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
            if (!match) throw new Error('Sound effects audio is not a valid base64 audio data URL.');
            const extension = ({ 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/wave': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/flac': 'flac' })[match[1].toLowerCase()];
            if (!extension) throw new Error(`Unsupported sound effects format: ${match[1]}`);
            soundEffectsPath = path.join(tempDir, `sound-effects.${extension}`);
            const soundEffectsBuffer = Buffer.from(match[2], 'base64');
            if (!soundEffectsBuffer.length) throw new Error('Generated sound effects audio is empty.');
            fs.writeFileSync(soundEffectsPath, soundEffectsBuffer);
        }

        if (progressCallback) progressCallback(2, 5, 'Downloading video sequences...');

        // 2. Asset Collection (Videos)
        const videoPaths = [];
        for (let i = 0; i < sceneVideos.length; i++) {
            const url = sceneVideos[i];
            const still = sceneTrims[i]?.still === true;
            const localPath = path.join(tempDir, `scene_${i}${still ? '' : '.mp4'}`);

            console.log(`[EXPORT] Downloading scene ${i}: ${url}`);
            const { buffer, contentType } = await fetchAllowedProxyResource(url, { maxBytes: (still ? 10 : 100) * 1024 * 1024 });
            if (still && !/^image\/(?:png|jpeg|webp)(?:;|$)/i.test(contentType || '')) {
                throw new Error('A still scene must be a saved PNG, JPEG, or WebP image.');
            }
            fs.writeFileSync(localPath, buffer);
            videoPaths.push(localPath);
        }

        if (progressCallback) progressCallback(3, 5, 'Assembling cinematic timeline...');

        // 3. FFmpeg Processing
        const joinedRawPath = path.resolve(tempDir, 'joined_raw_ad.mp4');
        const finalOutputPath = path.resolve(tempDir, 'final_ugc_ad.mp4');
        const probedMediaInfo = await Promise.all(
            videoPaths.map(async (vp, idx) => {
                const trim = sceneTrims[idx];
                if (trim?.still === true) return { duration: Number(trim.end), hasAudio: false };
                const info = await probeClipMediaInfo(vp, 15);
                if (trim && Number(trim.end) > Number(trim.start)) {
                    return { duration: Number(trim.end) - Number(trim.start), hasAudio: info.hasAudio };
                }
                return info;
            })
        );
        const probedClipDurations = probedMediaInfo.map((m) => m.duration);
        const exactDuration = nativeAudio && storageOptions.hardCuts && sceneTrims.length
            ? probedClipDurations.reduce((sum, seconds) => sum + seconds, 0)
            : 0;
        let closingLogoPath = '';
        if (nativeAudio && storageOptions.closingLogoUrl) {
            const { buffer } = await fetchAllowedProxyResource(storageOptions.closingLogoUrl, { maxBytes: 4 * 1024 * 1024 });
            const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
            if (buffer.length < 24 || !buffer.subarray(0, 8).equals(pngSignature)
                || buffer.readUInt32BE(16) > 2048 || buffer.readUInt32BE(20) > 2048) {
                throw new Error('The closing logo must be a PNG image up to 2048 pixels wide or tall.');
            }
            closingLogoPath = path.resolve(tempDir, 'closing-logo.png');
            fs.writeFileSync(closingLogoPath, buffer);
        }
        let resolvedMusicPath = bgMusicPath && fs.existsSync(bgMusicPath) ? bgMusicPath : '';
        if (!resolvedMusicPath && storageOptions?.bgMusicUrl && /^https:\/\//i.test(storageOptions.bgMusicUrl)) {
            const musicTarget = path.resolve(tempDir, 'post_mix_music.mp3');
            try {
                const { buffer } = await fetchAllowedProxyResource(storageOptions.bgMusicUrl, { maxBytes: 50 * 1024 * 1024 });
                fs.writeFileSync(musicTarget, buffer);
                if (fs.existsSync(musicTarget) && fs.statSync(musicTarget).size > 0) resolvedMusicPath = musicTarget;
            } catch (musicErr) {
                console.warn('[EXPORT] Could not fetch bgMusicUrl for post-mix:', musicErr?.message || musicErr);
            }
        }
        let resolvedVoiceTrackPath = '';
        if (storageOptions?.voiceTrackUrl) {
            const rawVoiceUrl = String(storageOptions.voiceTrackUrl).trim();
            const voiceDataMatch = rawVoiceUrl.match(/^data:(audio\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
            if (voiceDataMatch) {
                const ct = voiceDataMatch[1].toLowerCase();
                const voiceBuf = Buffer.from(voiceDataMatch[2], 'base64');
                const ext = ct.includes('wav') || voiceBuf.slice(0, 4).toString('ascii') === 'RIFF' ? 'wav' : ct.includes('mp4') || ct.includes('m4a') || ct.includes('aac') ? 'm4a' : ct.includes('ogg') ? 'ogg' : 'mp3';
                const voiceTarget = path.resolve(tempDir, `post_mix_voice.${ext}`);
                fs.writeFileSync(voiceTarget, voiceBuf);
                if (fs.existsSync(voiceTarget) && fs.statSync(voiceTarget).size > 0) resolvedVoiceTrackPath = voiceTarget;
            } else if (/^https:\/\//i.test(rawVoiceUrl)) {
                try {
                    const { buffer, contentType } = await fetchAllowedProxyResource(rawVoiceUrl, { maxBytes: 50 * 1024 * 1024 });
                    const ct = String(contentType || '').toLowerCase();
                    const isWav = ct.includes('wav') || /\.wav(?:[?#]|$)/i.test(rawVoiceUrl) || buffer.slice(0, 4).toString('ascii') === 'RIFF';
                    const isM4a = ct.includes('mp4') || ct.includes('m4a') || ct.includes('aac') || /\.(?:m4a|aac|mp4)(?:[?#]|$)/i.test(rawVoiceUrl);
                    const isOgg = ct.includes('ogg') || ct.includes('opus') || /\.(?:ogg|opus)(?:[?#]|$)/i.test(rawVoiceUrl);
                    const ext = isWav ? 'wav' : isM4a ? 'm4a' : isOgg ? 'ogg' : 'mp3';
                    const voiceTarget = path.resolve(tempDir, `post_mix_voice.${ext}`);
                    fs.writeFileSync(voiceTarget, buffer);
                    if (fs.existsSync(voiceTarget) && fs.statSync(voiceTarget).size > 0) resolvedVoiceTrackPath = voiceTarget;
                } catch (voiceErr) {
                    console.warn('[EXPORT] Could not fetch voiceTrackUrl for post-mix:', voiceErr?.message || voiceErr);
                }
            }
        }
        const hasMusic = Boolean(resolvedMusicPath);
        const hasExternalVoiceTrack = Boolean(resolvedVoiceTrackPath);
        if (storageOptions.pipelineC && storageOptions.voiceTrackUrl && !hasExternalVoiceTrack) {
            throw new Error('The voiceover could not be loaded for export. Retry to mix the saved track.');
        }

        await new Promise((resolve, reject) => {
            let command = ffmpeg();

            // Add Video Inputs
            videoPaths.forEach(p => {
                command = command.input(p);
            });

            // Add separate narration only for legacy exports. Omni clips carry native audio.
            if (!nativeAudio) command = command.input(voiceoverPath);

            // Add Background Music if provided
            if (hasMusic) {
                command = command.input(resolvedMusicPath);
            }

            if (hasExternalVoiceTrack) {
                command = command.input(resolvedVoiceTrackPath);
            }

            if (soundEffectsPath) command = command.input(soundEffectsPath);
            if (closingLogoPath) command = command.input(closingLogoPath);

            // Complex Filter for Concatenation + Audio Mixing
            // Normalize every clip to the target aspectRatio & resolution so FFmpeg concat succeeds for both 9:16 and 16:9
            const isLandscape = ['16:9', '4:3'].includes(storageOptions?.aspectRatio);
            const normRes = String(storageOptions?.resolution || '720p').toLowerCase().trim();
            const shortEdge = EXPORT_SHORT_EDGES.get(normRes) || 720;
            const ratio = ['4:3', '3:4'].includes(storageOptions?.aspectRatio) ? 4 / 3 : 16 / 9;
            const longEdge = Math.round(shortEdge * ratio / 2) * 2;
            const targetW = isLandscape ? longEdge : shortEdge;
            const targetH = isLandscape || storageOptions?.aspectRatio === '1:1' ? shortEdge : longEdge;
            const scalePadFilter = `fps=30,scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,format=yuv420p`;
            const audioNormFilter = 'aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo';
            const XFADE_SEC = 0.12;
            const filters = [];
            if (nativeAudio) {
                const hardCuts = storageOptions.hardCuts === true;
                const propertyLabel = storageOptions.propertyVisualization === true;
                const kineticEndCard = storageOptions.kineticEndCard && (storageOptions.kineticEndCard.headline || storageOptions.kineticEndCard.subline)
                    ? storageOptions.kineticEndCard
                    : null;
                const hasPostVideoOverlays = Boolean(closingLogoPath || propertyLabel || kineticEndCard);
                const joinedVideoLabel = hasPostVideoOverlays ? '[v_joined]' : '[v_out]';
                const videoLabels = [];
                const audioLabels = [];
                videoPaths.forEach((_, i) => {
                    const trim = sceneTrims[i];
                    const clipHasAudio = probedMediaInfo[i]?.hasAudio !== false;
                    const clipDur = Math.max(0.5, Number(probedClipDurations[i]) || 15);
                    if (!trim) {
                        filters.push(`[${i}:v]${scalePadFilter}[v_norm_${i}]`);
                        if (clipHasAudio) {
                            filters.push(`[${i}:a]${audioNormFilter}[a_norm_${i}]`);
                        } else {
                            filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000:d=${clipDur.toFixed(3)}[a_norm_${i}]`);
                        }
                        videoLabels.push(`[v_norm_${i}]`);
                        audioLabels.push(`[a_norm_${i}]`);
                    } else {
                        const start = Number(trim.start).toFixed(3);
                        const end = Number(trim.end).toFixed(3);
                        const padVideo = hardCuts ? `,tpad=stop_mode=clone:stop_duration=${clipDur},trim=duration=${clipDur}` : '';
                        const padAudio = hardCuts ? `,apad,atrim=duration=${clipDur}` : '';
                        const source = trim.still === true ? 'trim=end_frame=1,setpts=PTS-STARTPTS' : `trim=start=${start}:end=${end},setpts=PTS-STARTPTS`;
                        filters.push(`[${i}:v]${source},${scalePadFilter}${padVideo}[v_trim_${i}]`);
                        if (clipHasAudio) {
                            filters.push(`[${i}:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,${audioNormFilter}${padAudio}[a_trim_${i}]`);
                        } else {
                            filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000:d=${clipDur.toFixed(3)}[a_trim_${i}]`);
                        }
                        videoLabels.push(`[v_trim_${i}]`);
                        audioLabels.push(`[a_trim_${i}]`);
                    }
                });

                // Matched video xfade + audio acrossfade (both overlap by exact 0.12s -> ZERO A/V lip-sync drift!)
                const joinedNativeLabel = '[a_native]';
                if (hardCuts && videoLabels.length > 1) {
                    const interleaved = videoLabels.map((label, i) => label + audioLabels[i]).join('');
                    filters.push(`${interleaved}concat=n=${videoLabels.length}:v=1:a=1${joinedVideoLabel}${joinedNativeLabel}`);
                } else if (videoLabels.length > 1) {
                    let prevV = videoLabels[0];
                    let prevA = audioLabels[0];
                    let cumulativeDur = probedClipDurations[0];
                    for (let i = 1; i < videoLabels.length; i += 1) {
                        const isLast = i === videoLabels.length - 1;
                        const nextV = isLast ? joinedVideoLabel : `[v_xf_${i}]`;
                        const nextA = isLast ? '[a_native]' : `[a_xf_${i}]`;
                        const offset = Math.max(0.1, +(cumulativeDur - XFADE_SEC).toFixed(3));
                        filters.push(`${prevV}${videoLabels[i]} xfade=transition=fade:duration=${XFADE_SEC}:offset=${offset} ${nextV}`);
                        filters.push(`${prevA}${audioLabels[i]} acrossfade=d=${XFADE_SEC}:c1=tri:c2=tri ${nextA}`);
                        cumulativeDur = offset + probedClipDurations[i];
                        prevV = nextV;
                        prevA = nextA;
                    }
                } else {
                    filters.push(`${videoLabels[0]} copy ${joinedVideoLabel}`);
                    filters.push(`${audioLabels[0]} acopy [a_native]`);
                }

                let currentVideoLabel = joinedVideoLabel;
                const joinedDuration = probedClipDurations.reduce((sum, seconds) => sum + seconds, 0)
                    - (hardCuts ? 0 : XFADE_SEC * Math.max(0, videoLabels.length - 1));

                if (closingLogoPath) {
                    const logoIdx = videoPaths.length + Number(hasMusic) + Number(hasExternalVoiceTrack) + Number(Boolean(soundEffectsPath));
                    const logoSize = Math.round(shortEdge * 0.2);
                    const margin = Math.round(shortEdge * 0.05);
                    const showFrom = Math.max(0, joinedDuration - 2).toFixed(3);
                    const nextLabel = (propertyLabel || kineticEndCard) ? '[v_branded]' : '[v_out]';
                    filters.push(`[${logoIdx}:v]format=rgba,scale=${logoSize}:${logoSize}:force_original_aspect_ratio=decrease[v_logo]`);
                    filters.push(`${currentVideoLabel}[v_logo]overlay=x=W-w-${margin}:y=H-h-${margin}:enable='gte(t,${showFrom})'${nextLabel}`);
                    currentVideoLabel = nextLabel;
                }

                if (propertyLabel) {
                    const inset = Math.round(shortEdge * 0.045);
                    const fontSize = Math.round(shortEdge * 0.028);
                    const boxPadding = Math.round(shortEdge * 0.012);
                    const nextLabel = kineticEndCard ? '[v_proplabel]' : '[v_out]';
                    filters.push(`${currentVideoLabel}drawtext=fontfile=public/fonts/Montserrat.ttf:text='AI-generated visualization':fontsize=${fontSize}:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=${boxPadding}:x=${inset}:y=${inset}${nextLabel}`);
                    currentVideoLabel = nextLabel;
                }

                if (kineticEndCard) {
                    const escapeDrawtext = (str) => String(str || '')
                        .replace(/\\/g, '\\\\')
                        .replace(/'/g, "\\'")
                        .replace(/:/g, '\\:')
                        .replace(/%/g, '\\%')
                        .replace(/\r?\n/g, ' ')
                        .trim();
                    const endCardDur = Math.max(1.5, Math.min(Math.max(1.5, joinedDuration * 0.45), Number(kineticEndCard.durationSec) || 2.8));
                    const showFrom = Math.max(0, +(joinedDuration - endCardDur).toFixed(3));
                    const badgeText = escapeDrawtext(kineticEndCard.badge);
                    const headlineText = escapeDrawtext(kineticEndCard.headline);
                    const sublineText = escapeDrawtext(kineticEndCard.subline);
                    const headlineSize = Math.round(shortEdge * 0.056);
                    const sublineSize = Math.round(shortEdge * 0.032);
                    const badgeSize = Math.round(shortEdge * 0.026);
                    const slidePx = Math.round(shortEdge * 0.045);
                    const baseY = Math.round(targetH * 0.72);
                    const drawSteps = [];
                    if (badgeText) {
                        const badgeY = Math.round(baseY - headlineSize * 1.15);
                        const boxPad = Math.round(shortEdge * 0.014);
                        drawSteps.push(
                            `drawtext=fontfile=public/fonts/Montserrat.ttf:text='${badgeText}':fontsize=${badgeSize}:fontcolor=0x0A0B0E:box=1:boxcolor=0xD5FF40@0.96:boxborderw=${boxPad}:x=(w-text_w)/2:y='${badgeY}+${slidePx}*(1-min(1,(t-${showFrom})/0.35))':alpha='min(1,max(0,(t-${showFrom})/0.25))':enable='gte(t,${showFrom})'`
                        );
                    }
                    if (headlineText) {
                        const boxPad = Math.round(shortEdge * 0.02);
                        drawSteps.push(
                            `drawtext=fontfile=public/fonts/Montserrat.ttf:text='${headlineText}':fontsize=${headlineSize}:fontcolor=white:borderw=2:bordercolor=black@0.75:box=1:boxcolor=black@0.58:boxborderw=${boxPad}:x=(w-text_w)/2:y='${baseY}+${slidePx}*(1-min(1,(t-${showFrom})/0.42))':alpha='min(1,max(0,(t-${showFrom})/0.30))':enable='gte(t,${showFrom})'`
                        );
                    }
                    if (sublineText) {
                        const subY = Math.round(baseY + (headlineText ? headlineSize * 1.45 : 0));
                        const boxPad = Math.round(shortEdge * 0.014);
                        drawSteps.push(
                            `drawtext=fontfile=public/fonts/Montserrat.ttf:text='${sublineText}':fontsize=${sublineSize}:fontcolor=0xD5FF40:borderw=1:bordercolor=black@0.7:box=1:boxcolor=black@0.55:boxborderw=${boxPad}:x=(w-text_w)/2:y='${subY}+${slidePx}*(1-min(1,(t-${(showFrom + 0.12).toFixed(3)})/0.42))':alpha='min(1,max(0,(t-${(showFrom + 0.12).toFixed(3)})/0.30))':enable='gte(t,${(showFrom + 0.12).toFixed(3)})'`
                        );
                    }
                    if (drawSteps.length > 0) {
                        filters.push(`${currentVideoLabel}${drawSteps.join(',')}[v_out]`);
                    } else {
                        filters.push(`${currentVideoLabel}copy[v_out]`);
                    }
                }

                if (hasMusic || hasExternalVoiceTrack) {
                    let nextIdx = videoPaths.length;
                    let musicInputIdx = -1;
                    let voiceInputIdx = -1;
                    if (hasMusic) {
                        musicInputIdx = nextIdx;
                        nextIdx += 1;
                    }
                    if (hasExternalVoiceTrack) {
                        voiceInputIdx = nextIdx;
                        nextIdx += 1;
                    }

                    const mixInputs = [];
                    if (hasExternalVoiceTrack) {
                        filters.push(`${joinedNativeLabel} volume=0.18 [a_bed]`);
                        mixInputs.push('[a_bed]');
                        if (hasMusic) {
                            filters.push(`[${voiceInputIdx}:a] ${audioNormFilter},asplit=2[a_voice_main][a_voice_sc]`);
                            filters.push(`[${musicInputIdx}:a] ${audioNormFilter},volume=0.22[a_music_raw]`);
                            filters.push(`[a_music_raw][a_voice_sc] sidechaincompress=threshold=0.03:ratio=6:attack=40:release=300 [a_music_ducked]`);
                            mixInputs.push('[a_voice_main]', '[a_music_ducked]');
                        } else {
                            filters.push(`[${voiceInputIdx}:a] ${audioNormFilter},volume=1.0 [a_voice_main]`);
                            mixInputs.push('[a_voice_main]');
                        }
                    } else if (hasMusic) {
                        // Duck music dynamically under native Omni speech
                        filters.push(`${joinedNativeLabel} asplit=2[a_native_main][a_native_sc]`);
                        filters.push(`[${musicInputIdx}:a] ${audioNormFilter},volume=0.22[a_music_raw]`);
                        filters.push(`[a_music_raw][a_native_sc] sidechaincompress=threshold=0.03:ratio=6:attack=40:release=300 [a_music_ducked]`);
                        mixInputs.push('[a_native_main]', '[a_music_ducked]');
                    }
                    filters.push(`${mixInputs.join('')} amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0 [a_out]`);
                } else {
                    filters.push(`${joinedNativeLabel} acopy [a_out]`);
                }
            } else {
                const voiceIdx = videoPaths.length;
                const musicIdx = voiceIdx + 1;
                const soundEffectsIdx = voiceIdx + 1 + (hasMusic ? 1 : 0);
                const normalizedVInputs = videoPaths.map((_, i) => {
                    filters.push(`[${i}:v]${scalePadFilter}[v_norm_${i}]`);
                    return `[v_norm_${i}]`;
                }).join('');
                filters.push(`${normalizedVInputs} concat=n=${videoPaths.length}:v=1:a=0 [v_out]`);
                const mixInputs = [];
                if (hasMusic) {
                    filters.push(`[${voiceIdx}:a] ${audioNormFilter},asplit=2[voice_main][voice_sc]`);
                    filters.push(`[${musicIdx}:a] ${audioNormFilter},volume=0.18[bg_raw]`);
                    filters.push(`[bg_raw][voice_sc] sidechaincompress=threshold=0.03:ratio=6:attack=40:release=300 [bg_ducked]`);
                    mixInputs.push('[voice_main]', '[bg_ducked]');
                } else {
                    filters.push(`[${voiceIdx}:a] ${audioNormFilter},volume=1.0 [voice_main]`);
                    mixInputs.push('[voice_main]');
                }
                if (soundEffectsPath) {
                    filters.push(`[${soundEffectsIdx}:a] ${audioNormFilter},volume=0.42 [sfx_low]`);
                    mixInputs.push('[sfx_low]');
                }
                filters.push(`${mixInputs.join('')} amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0 [a_out]`);
            }

            command
                // fluent-ffmpeg maps these labeled filter outputs from the outputs
                // passed to complexFilter. Do not add another pair of -map options.
                .complexFilter(filters, ['v_out', 'a_out'])
                .outputOptions([
                    '-c:v', 'libx264',
                    '-preset', 'fast',
                    '-crf', '18',
                    '-c:a', 'aac',
                    '-b:a', '192k',
                    '-ar', '48000',
                    '-ac', '2',
                    '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart',
                    ...(exactDuration ? ['-t', String(exactDuration)] : []),
                    ...(!nativeAudio && Number.isFinite(Number(targetDuration)) && Number(targetDuration) > 0
                        ? ['-t', String(Math.min(90, Math.max(2, Number(targetDuration))))]
                        : [])
                ])
                .on('start', (cmd) => console.log('[FFMPEG] Command:', cmd))
                .on('error', (err) => {
                    console.error('[FFMPEG] Error:', err);
                    reject(err);
                })
                .on('end', () => {
                    console.log('[FFMPEG] Join render complete');
                    resolve();
                })
                .output(joinedRawPath)
                .run();
        });

        // Two-pass linear loudnorm (-14 LUFS + aresample=48000) run ONCE on the joined master audio
        try {
            if (progressCallback) progressCallback(3, 5, 'Applying two-pass linear loudness normalization (-14 LUFS)...');
            await applyTwoPassLinearLoudnorm(joinedRawPath, finalOutputPath, exactDuration);
        } catch (lnErr) {
            console.warn('[FFMPEG] Two-pass loudnorm skipped; using joined master:', lnErr?.message || lnErr);
            fs.copyFileSync(joinedRawPath, finalOutputPath);
        }

        if (progressCallback) progressCallback(4, 5, 'Vaulting final asset...');

        // 4. Upload to Cloudflare R2 (streamed) or GCS fallback
        const fileName = `final_ugc_ad_${Date.now()}.mp4`;
        const storagePath = ownerUserId ? `users/${ownerUserId}/generated/${fileName}` : fileName;
        let uploadUrl = '';
        if (storageService.isR2Configured?.() && typeof storageService.uploadFileToR2 === 'function') {
            uploadUrl = await storageService.uploadFileToR2(finalOutputPath, storagePath, 'video/mp4');
        } else {
            const finalBuffer = fs.readFileSync(finalOutputPath);
            uploadUrl = storageOptions.pipelineC
                ? await storageService.uploadToR2(finalBuffer, storagePath, 'video/mp4')
                : await storageService.uploadToGCS(finalBuffer, storagePath, 'video/mp4');
        }

        if (progressCallback) progressCallback(5, 5, 'Ad materialization successful!');

        cleanup();
        return { success: true, url: uploadUrl, filename: fileName, storagePath, voiceoverUrl: voiceoverPublicUrl };

    } catch (error) {
        console.error(`[EXPORT] Compilation Fatal:`, error);
        cleanup();
        throw error;
    }
};
