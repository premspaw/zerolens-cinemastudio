# FFmpeg Production Recipes (Zero-Drift Media Pipeline)

Never improvise FFmpeg flags or use `-c copy` for speech/chunk cuts (stream-copy snaps to keyframes and causes lip desync or frozen lead frames).

## 1. Normalize Variable-Frame-Rate Phone Footage to Constant 30 fps (CFR)

```bash
ffmpeg -y -i raw_input.mp4 \
  -vf "fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
  -af "aresample=async=1:first_pts=0" \
  -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -vsync cfr \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -movflags +faststart normalized_30fps.mp4
```

## 2. Frame-Accurate Chunking (Re-Encode, Never `-c copy`)

Snap `START` and `DUR` to 30 fps frame boundaries (`round(t * 30) / 30`):

```bash
ffmpeg -y -ss 4.000 -i normalized_30fps.mp4 -t 5.000 \
  -vf "fps=30,setpts=PTS-STARTPTS" \
  -af "aresample=async=1:first_pts=0,asetpts=PTS-STARTPTS" \
  -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -g 30 \
  -c:a aac -b:a 192k -ar 48000 \
  chunk_01.mp4
```

## 3. Chroma Key + Despill + Alpha Export (VP9 / ProRes 4444)

```bash
ffmpeg -y -i green_subject.mp4 \
  -vf "format=rgba,colorkey=0x00FF00:0.28:0.10,despill=type=green:mix=0.5:expand=0.0,erosion=threshold0=0:threshold1=0:threshold2=0:threshold3=12,gblur=sigma=0.6:planes=8" \
  -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le -an \
  keyed_subject_alpha.mov
```

*(For lightweight web/HyperFrames preview, swap output codec to `-c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 keyed_subject.webm`.)*

## 4. Seamless Chunk Joins (Hard Cut on Speech, Short Crossfade on Visual Joins)

- **Inside speech:** Use hard cuts on video + 20 ms anti-pop audio fade (`afade=t=in:st=0:d=0.02,afade=t=out:st=DUR-0.02:d=0.02`) so lips stay locked.
- **Visual/scene joins (non-speech or B-roll):** 0.16 s `xfade` at `OFFSET = dur1 - 0.16`:

```bash
ffmpeg -y -i chunk_01.mp4 -i chunk_02.mp4 \
  -filter_complex "[0:v][1:v]xfade=transition=fade:duration=0.16:offset=4.84,format=yuv420p[v];[0:a][1:a]acrossfade=d=0.04:c1=tri:c2=tri[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset fast -crf 18 -c:a aac -b:a 192k joined.mp4
```

## 5. Remap Original Clean Audio Back Under Edited Picture

Always discard generative video audio and lay the original cleaned audio back under the picture:

```bash
ffmpeg -y -i edited_picture_only.mp4 -i original_clean_audio.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 \
  -shortest -movflags +faststart synced_master.mp4
```

## 6. Broadcast Mastering: `-14 LUFS` Loudnorm + LUT + 3.5% Grain + Punch-In Zoom

```bash
ffmpeg -y -i synced_master.mp4 \
  -vf "crop=iw/1.14:ih/1.14:(iw-ow)/2:(ih-oh)/2,scale=1080:1920:flags=lanczos,lut3d=file=warm_cinematic.cube,noise=alls=4:allf=t+u,format=yuv420p" \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" \
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart \
  final_export.mp4
```

*(Omit `crop=...` on segments where `zoom === 1.0`, and omit `lut3d=...` when `grade === "none"`.)*
