-- ZeroLens Coins Restructuring Migration (1 Coin = ₹2, exact 0.5x of legacy Shorts)
-- Safe and idempotent: guarded by brand_voice->>'coins_migrated_v1' so running twice never double-halves balances.

-- 1. Update default shorts_balance for new signups to 30 Coins (25 video + 5 image)
ALTER TABLE public.profiles ALTER COLUMN shorts_balance SET DEFAULT 30;

-- 2. Update auth signup trigger to grant 30 Coins (25 video + 5 image)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    shorts_balance,
    tier,
    brand_voice,
    updated_at
  )
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    30,
    'FREE',
    jsonb_build_object(
      'free_tier', true,
      'free_video_credits', 25,
      'free_image_credits', 5,
      'free_gpt_images_used', 0,
      'max_free_gpt_images', 2,
      'coins_migrated_v1', true
    ),
    now()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Convert existing users' balances from Shorts (₹1) -> Coins (₹2) exactly once (÷ 2)
UPDATE public.profiles
SET
  shorts_balance = floor(
    (coalesce(shorts_balance, 0)::numeric + coalesce((brand_voice->>'fractional_shorts')::numeric, 0)) / 2.0
  )::integer,
  brand_voice = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          coalesce(brand_voice, '{}'::jsonb),
          '{fractional_shorts}',
          to_jsonb(
            round(
              (
                (coalesce(shorts_balance, 0)::numeric + coalesce((brand_voice->>'fractional_shorts')::numeric, 0)) / 2.0
                - floor((coalesce(shorts_balance, 0)::numeric + coalesce((brand_voice->>'fractional_shorts')::numeric, 0)) / 2.0)
              )::numeric,
              4
            )
          ),
          true
        ),
        '{free_video_credits}',
        CASE
          WHEN brand_voice ? 'free_video_credits' THEN to_jsonb(round(((brand_voice->>'free_video_credits')::numeric / 2.0), 2))
          ELSE '25'::jsonb
        END,
        true
      ),
      '{free_image_credits}',
      CASE
        WHEN brand_voice ? 'free_image_credits' THEN to_jsonb(round(((brand_voice->>'free_image_credits')::numeric / 2.0), 2))
        ELSE '5'::jsonb
      END,
      true
    ),
    '{coins_migrated_v1}',
    'true'::jsonb,
    true
  ),
  updated_at = now()
WHERE coalesce((brand_voice->>'coins_migrated_v1')::boolean, false) = false;

-- 4. Update persisted HappyWan pricing setting (if present in app_settings) so 1 Coin = ₹2 (creditRealizedValueInr = 1.7392)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'app_settings'
  ) THEN
    UPDATE public.app_settings
    SET value = jsonb_set(
      value,
      '{creditRealizedValueInr}',
      to_jsonb(round(((value->>'creditRealizedValueInr')::numeric * 2.0), 4)),
      true
    )
    WHERE key = 'happywan_pricing'
      AND (value->>'creditRealizedValueInr') IS NOT NULL
      AND (value->>'creditRealizedValueInr')::numeric < 1.2;
  END IF;
END $$;
