# Build stage
FROM node:22-trixie-slim AS builder

WORKDIR /app

# Install dependencies for both client and server
COPY package*.json ./
RUN npm ci

# Copy source code
COPY . .

# Accept build-time env vars from Railway (VITE_* must be baked in at build time)
ARG VITE_API_URL
ARG VITE_WS_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_MOBILE_RECORD_ORIGIN

# Make them available as environment variables during the Vite build
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_MOBILE_RECORD_ORIGIN=$VITE_MOBILE_RECORD_ORIGIN

# Build the frontend (React + Vite)
RUN npm run build

# Production stage
FROM node:22-trixie-slim

WORKDIR /app

# Full FFmpeg + Python 3 audio, transcription & rea-video analysis stack (Reels text rendering, Earshot SFX, faster-whisper, rea-video)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    ffmpeg \
    git \
    python3 \
    python3-pip \
    python3-pil \
    python3-numpy \
    python3-soundfile \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && pip3 install --no-cache-dir --break-system-packages faster-whisper pillow \
    && pip3 install --no-cache-dir --break-system-packages "rea-video @ git+https://github.com/JuneYaooo/rea-video"

ENV HF_HOME=/opt/hf-cache
ENV HF_HUB_DISABLE_TELEMETRY=1
RUN python3 -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')"

# Copy package.json and install production dependencies
COPY package*.json ./
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npm ci --omit=dev

# Headless Chromium + its system libraries + fonts for the server-side
# exact-preview MP4 renderer (/api/render-video). Without these, chromium.launch()
# fails and the client falls back to the "Simplified renderer".
RUN npx playwright install --with-deps chromium \
    && apt-get update && apt-get install -y --no-install-recommends \
       fonts-noto-color-emoji \
       fonts-liberation \
       fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# Copy the built dist folder, server.js, services, earshot, and necessary src files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/server ./server
COPY src/features/ZeroEdits/components/CaptionLayerOverlay.tsx ./src/features/ZeroEdits/components/CaptionLayerOverlay.tsx
COPY src/features/ZeroEdits/lib/captions/styles.ts ./src/features/ZeroEdits/lib/captions/styles.ts
COPY --from=builder /app/services ./services
COPY --from=builder /app/earshot ./earshot
COPY --from=builder /app/data/z-animator/sfx/wyzowl-sfx-kit ./data/z-animator/sfx/wyzowl-sfx-kit
COPY --from=builder /app/public ./public
COPY --from=builder /app/src/services ./src/services
COPY --from=builder /app/src/config ./src/config
COPY --from=builder /app/src/features/ZeroEdits/lib/story-transcribe.py ./src/features/ZeroEdits/lib/story-transcribe.py
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/models_list.json ./models_list.json
COPY --from=builder /app/cors.json ./cors.json
COPY --from=builder /app/HYDROGEN_PIPELINE_A_SYSTEM_PROMPT.md ./HYDROGEN_PIPELINE_A_SYSTEM_PROMPT.md
COPY --from=builder /app/.agents ./.agents
COPY --from=builder /app/.agent ./.agent

# Set Environment Variables
ENV NODE_ENV=production
ENV REELS_FFMPEG_PATH=/usr/bin/ffmpeg
ENV REELS_FFPROBE_PATH=/usr/bin/ffprobe
ENV PYTHON_BIN=/usr/bin/python3
ENV EDITS_QUEUE_CONCURRENCY=2
ENV PIPELINE_B_CONCURRENCY=2
ENV RENDER_TABS=2
ENV FFMPEG_THREADS=2
ENV PORT=8080

# Railway / Cloud Run uses the PORT env var
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/api/health || exit 1

# Start the server
CMD ["node", "server.js"]
