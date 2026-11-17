-- Add credit validity & 7-day unlimited Nano Banana Lite tracking columns
-- Safe and idempotent to run in Supabase SQL Editor or via `supabase db push`.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS credits_expires_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS unlimited_lite_until timestamp with time zone;

ALTER TABLE public.billing_history
  ADD COLUMN IF NOT EXISTS plan_id text,
  ADD COLUMN IF NOT EXISTS credits_added integer,
  ADD COLUMN IF NOT EXISTS validity_days integer,
  ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone;

