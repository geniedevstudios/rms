-- Gift cards for RIVERMINDSTYLE.
-- Additive only: two new tables and one function. No existing table is altered.
-- The shop cannot read these tables; only the studio server (service role) can.

create table if not exists public.gift_cards (
  code text primary key,
  -- The Paystack reference of the purchase. One card per payment.
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'active')),
  amount numeric not null check (amount > 0),
  balance numeric not null check (balance >= 0),
  purchaser_email text not null,
  recipient_email text not null,
  -- The day the card is emailed (08:00 Ghana time). Null means right after payment.
  deliver_on date,
  -- When to next ask Paystack about an unfinished purchase.
  check_after timestamptz,
  -- Names, message and the rest of the card as the studio stores it.
  record jsonb not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists gift_cards_status_idx on public.gift_cards (status, created_at desc);

create table if not exists public.gift_card_redemptions (
  code text not null references public.gift_cards (code),
  order_id text not null,
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now(),
  primary key (code, order_id)
);

-- Takes an amount off a card for one order, once. Returns false when the balance is too low.
create or replace function public.redeem_gift_card(p_code text, p_order text, p_amount numeric)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from gift_card_redemptions where code = p_code and order_id = p_order) then
    return true;
  end if;
  update gift_cards
     set balance = balance - p_amount
   where code = p_code and status = 'active' and balance >= p_amount;
  if not found then
    return false;
  end if;
  insert into gift_card_redemptions (code, order_id, amount) values (p_code, p_order, p_amount);
  return true;
end;
$$;

alter table public.gift_cards enable row level security;
alter table public.gift_card_redemptions enable row level security;
revoke all on table public.gift_cards from anon, authenticated;
revoke all on table public.gift_card_redemptions from anon, authenticated;
revoke all on function public.redeem_gift_card(text, text, numeric) from public, anon, authenticated;
grant execute on function public.redeem_gift_card(text, text, numeric) to service_role;

notify pgrst, 'reload schema';
