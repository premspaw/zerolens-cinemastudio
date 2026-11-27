-- ZeroLens AI Studio — Production Security Hardening Migration (2026-11-27)
-- 1. Enforces database-level idempotency on Razorpay / billing_history.transaction_id
-- 2. Locks template catalog tables so public/authenticated clients can SELECT only (writes require service_role)
-- 3. Expands guard_profile_privileges() to protect credit_ops and free-tier counters inside brand_voice

BEGIN;

-- 1. Unique index on billing_history(transaction_id) to prevent concurrent duplicate webhook credits
DO $$
BEGIN
  IF to_regclass('public.billing_history') IS NOT NULL THEN
    -- Keep the earliest row if any legacy duplicate transaction_id rows exist
    DELETE FROM public.billing_history a
    USING public.billing_history b
    WHERE a.ctid > b.ctid
      AND a.transaction_id IS NOT NULL
      AND a.transaction_id <> 'N/A'
      AND a.transaction_id = b.transaction_id;

    CREATE UNIQUE INDEX IF NOT EXISTS billing_history_transaction_id_uidx
      ON public.billing_history (transaction_id)
      WHERE transaction_id IS NOT NULL AND transaction_id <> 'N/A';
  END IF;
END;
$$;

-- 2. Harden guard_profile_privileges() to also protect server-managed keys inside brand_voice
CREATE OR REPLACE FUNCTION public.guard_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  before_row jsonb;
  after_row jsonb;
  allowed text[] := array[
    'full_name','display_name','avatar_url','website','bio',
    'marketing_emails','security_alerts','updated_at','brand_voice'
  ];
  key text;
BEGIN
  IF current_user IN ('anon','authenticated') THEN
    IF TG_OP <> 'UPDATE' THEN
      RAISE EXCEPTION 'Profile provisioning and deletion require the server' USING errcode = '42501';
    END IF;
    IF auth.uid() IS NULL OR NEW.id <> auth.uid() OR OLD.id <> auth.uid() THEN
      RAISE EXCEPTION 'Profile owner mismatch' USING errcode = '42501';
    END IF;
    before_row := to_jsonb(OLD);
    after_row := to_jsonb(NEW);
    IF (before_row - allowed) IS DISTINCT FROM (after_row - allowed) THEN
      RAISE EXCEPTION 'Account privileges and billing fields are server-managed' USING errcode = '42501';
    END IF;
    -- Preserve server-managed credit subkeys inside brand_voice from OLD row so client BrandVoicePage
    -- saves never fail due to stale background credit_ops / fractional_shorts while remaining 100% tamper-proof.
    IF NEW.brand_voice IS NOT NULL THEN
      FOREACH key IN ARRAY ARRAY[
        'fractional_shorts','free_image_credits','free_video_credits',
        'credit_ops','free_tier','free_gpt_images_used','max_free_gpt_images'
      ] LOOP
        IF OLD.brand_voice IS NOT NULL AND OLD.brand_voice ? key THEN
          NEW.brand_voice := jsonb_set(NEW.brand_voice, ARRAY[key], OLD.brand_voice->key, true);
        ELSE
          NEW.brand_voice := NEW.brand_voice - key;
        END IF;
      END LOOP;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

-- 3. Lock template / catalog tables so browser anon/authenticated clients can SELECT only (server uses service_role)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'marketing_templates',
    'remix_templates',
    'ugc_scene_templates',
    'landing_video_assets',
    'camera_angles'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated', tbl);
      EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', tbl);
    END IF;
  END LOOP;
END;
$$;

COMMIT;

