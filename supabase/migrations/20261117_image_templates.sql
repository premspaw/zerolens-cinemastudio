-- Create or extend public.remix_templates for both Video and Image AI Remix templates.
-- Self-contained & idempotent: safe to run even if 20260409_remix_templates.sql was never applied.

CREATE TABLE IF NOT EXISTS public.remix_templates (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  media_type text NOT NULL DEFAULT 'video',
  video_url text,
  image_url text,
  thumbnail_url text,
  prompt text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'trending',
  aspect_ratio text NOT NULL DEFAULT '9:16',
  duration text,
  default_model text,
  use_template_as_reference boolean NOT NULL DEFAULT true,
  reference_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  remix_count integer DEFAULT 0,
  created_by text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.remix_templates
  ALTER COLUMN video_url DROP NOT NULL;

ALTER TABLE public.remix_templates
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'video',
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS duration text,
  ADD COLUMN IF NOT EXISTS default_model text,
  ADD COLUMN IF NOT EXISTS use_template_as_reference boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS reference_images jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.remix_templates
  DROP CONSTRAINT IF EXISTS remix_templates_media_type_check;

ALTER TABLE public.remix_templates
  ADD CONSTRAINT remix_templates_media_type_check
  CHECK (media_type IN ('video', 'image'));

ALTER TABLE public.remix_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Remix templates are viewable by everyone" ON public.remix_templates;
CREATE POLICY "Remix templates are viewable by everyone"
  ON public.remix_templates FOR SELECT
  USING (true);

-- Allow 'remix_template' in public.assets fallback if assets_type_check exists
DO $$
BEGIN
  IF to_regclass('public.assets') IS NOT NULL THEN
    ALTER TABLE public.assets DROP CONSTRAINT IF EXISTS assets_type_check;
    ALTER TABLE public.assets
      ADD CONSTRAINT assets_type_check
      CHECK (type IN ('video', 'image', 'character', 'upscaled', 'remix_template'))
      NOT VALID;
  END IF;
END $$;
