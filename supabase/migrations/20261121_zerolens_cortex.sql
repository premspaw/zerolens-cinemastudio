-- ZeroLens Cortex — Unified App-Wide Self-Improving Production Brain & Training Memory
-- Optional Supabase persistence mirroring server/data/cortex/<pipeline>/ and R2 cortex/<pipeline>/

CREATE TABLE IF NOT EXISTS public.cortex_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id TEXT NOT NULL UNIQUE,
  pipeline TEXT NOT NULL CHECK (pipeline IN ('pipeline-c', 'pipeline-b', 'pipeline-a', 'ugc', 'studio', 'remix', 'marketing')),
  template_id TEXT NOT NULL DEFAULT 'default',
  language TEXT NOT NULL DEFAULT 'en',
  duration_sec NUMERIC DEFAULT 0,
  content_source TEXT DEFAULT 'brief',
  style_source TEXT DEFAULT 'preset',
  audio_role TEXT DEFAULT 'none',
  model_used TEXT DEFAULT '',
  input_summary TEXT DEFAULT '',
  craft_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  signals_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  quality_score INTEGER NOT NULL DEFAULT 50 CHECK (quality_score BETWEEN 0 AND 100),
  sft_exported BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cortex_runs_pipeline_score
  ON public.cortex_runs (pipeline, quality_score DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.cortex_playbooks (
  pipeline TEXT PRIMARY KEY CHECK (pipeline IN ('pipeline-c', 'pipeline-b', 'pipeline-a', 'ugc', 'studio', 'remix', 'marketing')),
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  winning_patterns JSONB NOT NULL DEFAULT '[]'::jsonb,
  anti_slop_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Service-role only (internal anonymized training/playbook memory, never directly readable by anon clients)
ALTER TABLE public.cortex_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cortex_playbooks ENABLE ROW LEVEL SECURITY;

