-- Cx / CallElite Academy — referrals + credits + admin roles (migration 2)
-- Run this in the Supabase SQL Editor AFTER supabase.sql.
-- It adds: roles + referral codes on profiles, a referrals table, a
-- credit ledger + balance view, and the server-side credit award.
-- No prices, no payment data, no secrets in this schema.
--
-- CREDIT RULES (cumulative totals, site credit toward the bundle only):
--   1st counted referral  = 25 credits  (badge: سفير Cx)
--   3rd counted referral  = +75 credits (total 100)
--   5th counted referral  = +100 credits (total 200, badge: سفير مميز)
-- A referral counts only when the invited friend registers AND finishes
-- Lesson 1. Credits are NOT cash and cannot be withdrawn.

-- ------------------------------------------------- profiles: role + codes
alter table public.profiles
  add column if not exists role text not null default 'learner'
    check (role in ('learner','admin'));
alter table public.profiles
  add column if not exists referral_code text unique;
alter table public.profiles
  add column if not exists referred_by_code text;

-- ---------------------------------------------------------------- referrals
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null references auth.users(id) on delete cascade,
  referred_name text,
  code_used text not null,
  status text not null default 'registered'
    check (status in ('registered','lesson1_done','credited')),
  credits_earned int not null default 0 check (credits_earned >= 0),
  created_at timestamptz not null default now(),
  unique (referrer_id, referred_id)
);

-- ------------------------------------------------------------- credit_ledger
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null check (amount > 0),
  reason text not null,
  referral_id uuid references public.referrals(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------- credit_balances
create or replace view public.credit_balances as
  select user_id, coalesce(sum(amount), 0)::bigint as balance
  from public.credit_ledger
  group by user_id;
alter view public.credit_balances set (security_invoker = true);

-- ------------------------------------------------------------ admin helper
-- Security definer so policies can ask "is this user an admin" without
-- tripping over RLS on profiles itself.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ----------------------------------------------------------- claim_referral
-- Called by the newly registered learner (anon key + their own JWT).
-- Looks the referrer up by code, records the referral, and stores the
-- code on the new learner's profile. Returns the referral id or null.
create or replace function public.claim_referral(p_code text, p_friend_name text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_referrer uuid;
  v_id uuid;
begin
  select id into v_referrer
  from public.profiles where referral_code = p_code;
  if v_referrer is null then return null; end if;
  if v_referrer = auth.uid() then return null; end if;
  insert into public.referrals (referrer_id, referred_id, referred_name, code_used)
  values (v_referrer, auth.uid(), p_friend_name, p_code)
  on conflict (referrer_id, referred_id) do nothing
  returning id into v_id;
  update public.profiles set referred_by_code = p_code where id = auth.uid();
  return v_id;
end;
$$;

-- ------------------------------------------- credit award (Lesson 1 trigger)
-- When a learner finishes Lesson 1, the referral that brought them flips
-- to credited and the referrer earns the milestone award (if any).
create or replace function public.award_referral_credit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_ref public.referrals%rowtype;
  v_count int;
  v_award int;
begin
  if new.lesson_no <> 1 then return new; end if;
  select * into v_ref from public.referrals
  where referred_id = new.user_id and status = 'registered'
  order by created_at asc limit 1;
  if not found then return new; end if;
  update public.referrals set status = 'lesson1_done' where id = v_ref.id;
  select count(*) into v_count from public.referrals
  where referrer_id = v_ref.referrer_id
    and status in ('lesson1_done','credited');
  v_award := case v_count when 1 then 25 when 3 then 75 when 5 then 100 else 0 end;
  if v_award > 0 then
    insert into public.credit_ledger (user_id, amount, reason, referral_id)
    values (v_ref.referrer_id, v_award, 'دعوة محسوبة — الدرس الأول', v_ref.id);
    update public.referrals set credits_earned = v_award where id = v_ref.id;
  end if;
  update public.referrals set status = 'credited' where id = v_ref.id;
  return new;
end;
$$;
drop trigger if exists trg_award_referral_credit on public.lesson_progress;
create trigger trg_award_referral_credit
  after insert on public.lesson_progress
  for each row execute function public.award_referral_credit();

-- ------------------------------------------------- Row Level Security (RLS)
alter table public.referrals    enable row level security;
alter table public.credit_ledger enable row level security;

-- Referrals: the referrer sees their own; admins see all.
create policy "own referrals" on public.referrals
  for select using (auth.uid() = referrer_id);
create policy "admin referrals" on public.referrals
  for select using (public.is_admin());
-- Credits: own rows only; admins see all. (Writes happen only through the
-- server-side trigger function, never from the browser.)
create policy "own credits" on public.credit_ledger
  for select using (auth.uid() = user_id);
create policy "admin credits" on public.credit_ledger
  for select using (public.is_admin());
-- Profiles: admins can read all profiles (learners table on the dashboard).
create policy "admin profiles" on public.profiles
  for select using (public.is_admin());
-- Progress tables: admins can read all rows (dashboard totals).
create policy "admin lesson_progress" on public.lesson_progress
  for select using (public.is_admin());
create policy "admin kpi_records" on public.kpi_records
  for select using (public.is_admin());
create policy "admin simulation_attempts" on public.simulation_attempts
  for select using (public.is_admin());

-- ------------------------------------------------------- make a real admin
-- After signing up with your own account, run this once (replace the email):
--   update public.profiles set role = 'admin'
--   where email = 'YOUR-EMAIL';
-- The admin dashboard (admin.html) then reads the real tables.
