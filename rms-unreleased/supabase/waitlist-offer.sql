-- RMS December sale: personal 25% codes for the first 25 NEW waitlist members (the test code was deleted after testing).
-- 28 places since 3 Dec 2026 (applied live): 3 extra people the CEO is letting in.
-- The member-facing wording still says "first 25" on purpose.
--   update public.offer_campaigns set seats = 28 where id = 'waitlist-25';
-- Additive only: two new tables and one function. public.waitlist is not altered.
-- Run in the RIVERMINDSTYLE project (dlxtdthicumafphnduwe): Dashboard → SQL Editor → Run.
--
-- Codes are handed out only while offer_campaigns.opens_at is set and in the past,
-- so nobody gets a code until you open the campaign:
--   update public.offer_campaigns set opens_at = now() where id = 'waitlist-25';
-- Registrations made before that moment (everyone already on the list) never count.

create table if not exists public.offer_campaigns (
  id text primary key,
  opens_at timestamptz,               -- null = closed; signups from this moment count
  seats integer not null check (seats > 0),
  percent integer not null check (percent between 1 and 99),
  valid_from timestamptz not null,    -- first moment a code can be redeemed
  valid_until timestamptz not null,   -- last moment a code can be redeemed
  created_at timestamptz not null default now()
);

create table if not exists public.offer_codes (
  code text primary key,
  campaign_id text not null references public.offer_campaigns (id),
  waitlist_id uuid not null unique references public.waitlist (id) on delete cascade,
  email text not null,
  seat integer not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_order text,
  constraint offer_codes_seat_unique unique (campaign_id, seat),
  constraint offer_codes_code_shape check (code ~ '^RMS25-[A-Z0-9]{10}$')
);

-- Nothing here is readable or writable with the public key; only join_waitlist and the
-- server-side secret key touch these tables.
alter table public.offer_campaigns enable row level security;
alter table public.offer_codes enable row level security;
revoke all on table public.offer_campaigns from anon, authenticated;
revoke all on table public.offer_codes from anon, authenticated;

-- 10–13 December 2026, whole days, Africa/Accra (= UTC).
insert into public.offer_campaigns (id, opens_at, seats, percent, valid_from, valid_until)
values ('waitlist-25', null, 28, 25, '2026-12-10T00:00:00Z', '2026-12-13T23:59:59.999Z')
on conflict (id) do nothing;

-- Joins the waitlist and, if a seat is left, issues that member's personal code.
-- The campaign row lock makes concurrent signups take seats one at a time.
create or replace function public.join_waitlist(
  p_name text,
  p_email text,
  p_reference text,
  p_finish text,
  p_consent text,
  p_consent_version text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_campaign public.offer_campaigns;
  v_taken integer;
  v_seat integer;
  v_code text;
begin
  insert into public.waitlist (name, email, reference, finish, consent, consent_version)
  values (p_name, p_email, p_reference, p_finish, p_consent, p_consent_version)
  on conflict (email) do nothing
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('status', 'already_registered');
  end if;

  select * into v_campaign
  from public.offer_campaigns
  where id = 'waitlist-25'
  for update;

  if found
     and v_campaign.opens_at is not null
     and now() >= v_campaign.opens_at
     and now() <= v_campaign.valid_until then
    -- Count decides whether a place is left; max+1 numbers it, so deleting a test code
    -- frees its place without colliding with later seat numbers.
    select count(*), coalesce(max(seat), 0) into v_taken, v_seat
    from public.offer_codes where campaign_id = v_campaign.id;
    if v_taken < v_campaign.seats then
      v_code := 'RMS25-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
      insert into public.offer_codes (code, campaign_id, waitlist_id, email, seat)
      values (v_code, v_campaign.id, v_id, p_email, v_seat + 1);
    end if;
  end if;

  return jsonb_build_object(
    'status', 'reserved',
    'offer', case when v_code is null then null else jsonb_build_object(
      'code', v_code,
      'percent', v_campaign.percent,
      'validFrom', v_campaign.valid_from,
      'validUntil', v_campaign.valid_until
    ) end
  );
end;
$$;

revoke all on function public.join_waitlist(text, text, text, text, text, text) from public;
grant execute on function public.join_waitlist(text, text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
