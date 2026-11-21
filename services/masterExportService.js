import fs from 'fs';
import path from 'path';
import { fetchAllowedProxyResource } from '../server/utils/safeProxy.js';
import { createExportTempDirectory, validateExportInput } from '../server/utils/exportTemp.js';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import { fileURLToPath } from 'url';
import * as audioService from './audioService.js';
import * as storageService from './storageService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegStatic);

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
            const localPath = path.join(tempDir, `scene_${i}.mp4`);

            console.log(`[EXPORT] Downloading scene ${i}: ${url}`);
            const { buffer } = await fetchAllowedProxyResource(url, { maxBytes: 100 * 1024 * 1024 });
            fs.writeFileSync(localPath, buffer);
            videoPaths.push(localPath);
        }

        if (progressCallback) progressCallback(3, 5, 'Assembling cinematic timeline...');

        // 3. FFmpeg Processing
        const finalOutputPath = path.resolve(tempDir, 'final_ugc_ad.mp4');
        let resolvedMusicPath = bgMusicPath && fs.existsSync(bgMusicPath) ? bgMusicPath : '';
        if (!resolvedMusicPath && storageOptions?.bgMusicUrl && /^https:\/\//i.test(storageOptions.bgMusicUrl)) {
            const musicTarget = path.resolve(tempDir, 'post_mix_music.mp3');
            try {
                await downloadFile(storageOptions.bgMusicUrl, musicTarget);
                if (fs.existsSync(musicTarget) && fs.statSync(musicTarget).size > 0) resolvedMusicPath = musicTarget;
            } catch (musicErr) {
                console.warn('[EXPORT] Could not fetch bgMusicUrl for post-mix:', musicErr?.message || musicErr);
            }
        }
        let resolvedVoiceTrackPath = '';
        if (storageOptions?.voiceTrackUrl && /^https:\/\//i.test(storageOptions.voiceTrackUrl)) {
            const voiceTarget = path.resolve(tempDir, 'post_mix_voice.mp3');
            try {
                await downloadFile(storageOptions.voiceTrackUrl, voiceTarget);
                if (fs.existsSync(voiceTarget) && fs.statSync(voiceTarget).size > 0) resolvedVoiceTrackPath = voiceTarget;
            } catch (voiceErr) {
                console.warn('[EXPORT] Could not fetch voiceTrackUrl for post-mix:', voiceErr?.message || voiceErr);
            }
        }
        const hasMusic = Boolean(resolvedMusicPath);
        const hasExternalVoiceTrack = Boolean(resolvedVoiceTrackPath);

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

            // Complex Filter for Concatenation + Audio Mixing
            // Normalize every clip to the target aspectRatio & resolution so FFmpeg concat succeeds for both 9:16 and 16:9
            const isLandscape = storageOptions?.aspectRatio === '16:9';
            const is1080p = String(storageOptions?.resolution || '720p').toLowerCase() === '1080p';
            const targetW = isLandscape ? (is1080p ? 1920 : 1280) : (is1080p ? 1080 : 720);
            const targetH = isLandscape ? (is1080p ? 1080 : 720) : (is1080p ? 1920 : 1280);
            const scalePadFilter = `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,format=yuv420p`;
            const audioNormFilter = 'aformat=sample_rates=48000:channel_layouts=stereo';
            const filters = [];
            if (nativeAudio) {
                const videoAndAudioInputs = videoPaths.map((_, i) => {
                    const trim = sceneTrims[i];
                    if (!trim) {
                        filters.push(`[${i}:v]${scalePadFilter}[v_norm_${i}]`);
                        filters.push(`[${i}:a]${audioNormFilter}[a_norm_${i}]`);
                        return `[v_norm_${i}][a_norm_${i}]`;
                    }
                    const start = Number(trim.start).toFixed(3);
                    const end = Number(trim.end).toFixed(3);
                    filters.push(`[${i}:v]trim=start=${start}:end=${end},setpts=PTS-STARTPTS,${scalePadFilter}[v_trim_${i}]`);
                    filters.push(`[${i}:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,${audioNormFilter}[a_trim_${i}]`);
                    return `[v_trim_${i}][a_trim_${i}]`;
                }).join('');
                if (hasMusic || hasExternalVoiceTrack) {
                    filters.push(`${videoAndAudioInputs} concat=n=${videoPaths.length}:v=1:a=1 [v_out][a_native]`);
                    const mixInputs = [];
                    let nextIdx = videoPaths.length;
                    if (hasExternalVoiceTrack) {
                        filters.push(`[a_native] volume=0.35 [a_bed]`);
                        mixInputs.push('[a_bed]');
                    } else {
                        mixInputs.push('[a_native]');
                    }
                    if (hasMusic) {
                        filters.push(`[${nextIdx}:a] ${audioNormFilter},volume=0.16 [a_music]`);
                        mixInputs.push('[a_music]');
                        nextIdx += 1;
                    }
                    if (hasExternalVoiceTrack) {
                        filters.push(`[${nextIdx}:a] ${audioNormFilter},volume=1.0 [a_voice]`);
                        mixInputs.push('[a_voice]');
                    }
                    filters.push(`${mixInputs.join('')} amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0 [a_out]`);
                } else {
                    filters.push(`${videoAndAudioInputs} concat=n=${videoPaths.length}:v=1:a=1 [v_out][a_out]`);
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
                filters.push(`[${voiceIdx}:a] volume=1.0 [voice_main]`);
                const mixInputs = ['[voice_main]'];
                if (hasMusic) {
                    filters.push(`[${musicIdx}:a] volume=0.10 [bg_low]`);
                    mixInputs.push('[bg_low]');
                }
                if (soundEffectsPath) {
                    filters.push(`[${soundEffectsIdx}:a] volume=0.42 [sfx_low]`);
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
                    '-preset', 'medium',
                    '-crf', '20',
                    '-c:a', 'aac',
                    '-b:a', '192k',
                    '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart',
                    ...(Number.isFinite(Number(targetDuration)) && Number(targetDuration) > 0
                        ? ['-t', String(Math.min(90, Math.max(2, Number(targetDuration))))]
                        : [])
                ])
                .on('start', (cmd) => console.log('[FFMPEG] Command:', cmd))
                .on('error', (err) => {
                    console.error('[FFMPEG] Error:', err);
                    reject(err);
                })
                .on('end', () => {
                    console.log('[FFMPEG] Render complete');
                    resolve();
                })
                .output(finalOutputPath)
                .run();
        });

        if (progressCallback) progressCallback(4, 5, 'Vaulting final asset...');

        // 4. Upload to Supabase/GCS
        const finalBuffer = fs.readFileSync(finalOutputPath);
        const fileName = `final_ugc_ad_${Date.now()}.mp4`;
        const storagePath = ownerUserId ? `users/${ownerUserId}/generated/${fileName}` : fileName;
        const uploadUrl = storageOptions.pipelineC
            ? await storageService.uploadToR2(finalBuffer, storagePath, 'video/mp4')
            : await storageService.uploadToGCS(finalBuffer, storagePath, 'video/mp4');

        if (progressCallback) progressCallback(5, 5, 'Ad materialization successful!');

        cleanup();
        return { success: true, url: uploadUrl, filename: fileName, storagePath, voiceoverUrl: voiceoverPublicUrl };

    } catch (error) {
        console.error(`[EXPORT] Compilation Fatal:`, error);
        cleanup();
        throw error;
    }
};
