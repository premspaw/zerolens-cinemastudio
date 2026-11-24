-- Add public social proof columns (views & likes) to public.remix_templates
ALTER TABLE public.remix_templates
  ADD COLUMN IF NOT EXISTS views_count bigint,
  ADD COLUMN IF NOT EXISTS likes_count bigint,
  ADD COLUMN IF NOT EXISTS views_label text,
  ADD COLUMN IF NOT EXISTS likes_label text;

