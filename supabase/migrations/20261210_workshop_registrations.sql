create table if not exists public.workshop_registrations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254),
  phone text not null check (char_length(phone) between 7 and 20),
  pack_credits integer not null check (pack_credits in (300, 1000)),
  pack_price integer not null check (pack_price in (299, 999)),
  workshop_date text not null,
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint workshop_pack_price_matches_credits check (
    (pack_credits = 300 and pack_price = 299) or
    (pack_credits = 1000 and pack_price = 999)
  )
);

alter table public.workshop_registrations enable row level security;
revoke all on table public.workshop_registrations from anon, authenticated;
grant all on table public.workshop_registrations to service_role;
