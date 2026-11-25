-- ZeroLens Motion Transfer Studio: persistent job tracking (prevents double-billing across restarts)
CREATE TABLE IF NOT EXISTS public.motion_transfer_jobs (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  mode text NOT NULL DEFAULT 'motion_transfer',
  engine text NOT NULL DEFAULT 'seedance_pro',
  status text NOT NULL DEFAULT 'queued',
  stage text NOT NULL DEFAULT 'init',
  aspect_ratio text NOT NULL DEFAULT 'auto',
  resolution text NOT NULL DEFAULT '1080p',
  duration_sec integer NOT NULL DEFAULT 8,
  creative_brief text DEFAULT '',
  source_meta jsonb DEFAULT '{}'::jsonb,
  source_video_url text DEFAULT '',
  depth_video_url text DEFAULT '',
  motion_analysis jsonb DEFAULT '{}'::jsonb,
  subject_forensics jsonb DEFAULT '{}'::jsonb,
  character_sheets jsonb DEFAULT '[]'::jsonb,
  environment_plates jsonb DEFAULT '[]'::jsonb,
  compiled_prompt text DEFAULT '',
  render_idempotency_key text DEFAULT '',
  render_task_id text DEFAULT '',
  raw_render_url text DEFAULT '',
  final_export_url text DEFAULT '',
  credits_charged numeric DEFAULT 0,
  credits_refunded boolean DEFAULT false,
  model_snapshot jsonb DEFAULT '{}'::jsonb,
  error text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_motion_transfer_jobs_user_created
  ON public.motion_transfer_jobs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_motion_transfer_jobs_status
  ON public.motion_transfer_jobs (status);

ALTER TABLE public.motion_transfer_jobs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'motion_transfer_jobs'
      AND policyname = 'Users can view own motion transfer jobs'
  ) THEN
    CREATE POLICY "Users can view own motion transfer jobs"
      ON public.motion_transfer_jobs
      FOR SELECT
      USING (auth.uid()::text = user_id);
  END IF;
END $$;
