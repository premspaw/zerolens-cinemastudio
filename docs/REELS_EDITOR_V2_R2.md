# Reels Editor v2: Cloudflare R2 and worker setup

Reels v2 keeps project/job state in Supabase Postgres and stores private originals and render artifacts in a dedicated Cloudflare R2 bucket. Do not use the public CDN bucket for user footage.

Apply the migration from the repository root:

```powershell
npx.cmd supabase@latest db push
```

Set these server/worker variables in Railway (or the equivalent secret manager). Never put the R2 secret key or Supabase service-role key in Vite/browser variables.

```text
REELS_EDITOR_V2=true
VITE_REELS_EDITOR_V2=true

VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY

R2_ACCOUNT_ID=YOUR_CLOUDFLARE_ACCOUNT_ID
R2_ACCESS_KEY_ID=YOUR_R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY=YOUR_R2_SECRET_ACCESS_KEY
REELS_R2_BUCKET_NAME=zerolens-reels-private
# Optional; defaults to https://<account>.r2.cloudflarestorage.com
R2_ENDPOINT=https://YOUR_ACCOUNT_ID.r2.cloudflarestorage.com
REELS_R2_CORS_ORIGINS=https://YOUR_WEB_APP.example,capacitor://localhost,http://localhost

REDIS_URL=rediss://:PASSWORD@YOUR_REDIS_HOST:6379
REELS_V2_WORKER_CONCURRENCY=1

OPENAI_API_KEY=YOUR_OPENAI_KEY
REELS_OPENAI_MODEL=gpt-4o
REELS_TRANSCRIBE_MODEL=whisper-1
# Gemini is optional; it is only used when the user selects Gemini.
GEMINI_API_KEY=YOUR_GEMINI_KEY
REELS_GEMINI_MODEL=gemini-2.5-flash
# Required for audio-bearing sources before speech cleanup is applied.
REELS_ALIGNMENT_URL=http://alignment-service:8080/align
```

Run the web server and the worker as separate processes:

```powershell
npm.cmd run server
npm.cmd run reels:worker
```

The browser requests an object-scoped, short-lived R2 PUT URL, uploads one original, and calls source finalization. Finalization downloads the object server-side, probes it with FFprobe, hashes it, and only then registers it in the immutable project revision. Source and artifact read URLs are also short-lived and owner-scoped.

If R2, Supabase service-role access, Redis, or the alignment service is missing, v2 reports a visible configuration/job failure. It does not silently switch providers, expose originals, or claim a successful export. Leave `REELS_EDITOR_V2` unset/false to keep the legacy editor during migration validation.
