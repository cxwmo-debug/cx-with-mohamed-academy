-- Cx / CallElite Academy — Supabase data model (v1 prototype)
-- Run this in the Supabase SQL Editor AFTER creating the project.
-- It creates the tables + Row Level Security (RLS) so every learner sees
-- ONLY their own rows. The `levels` table is readable by any signed-in
-- learner (it is reference data, not personal data).
-- No prices, no payment data, no secrets in this schema.

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------- lesson_progress
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_no int not null check (lesson_no between 1 and 4),
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_no)
);

-- -------------------------------------------------------------- kpi_records
-- One row per learner per week. Targets are NOT stored as fixed values:
-- every account has its own targets — the learner (or their TL) sets them.
create table if not exists public.kpi_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  aht_seconds int,          -- average handle time, in seconds (e.g. 380 = 6:20)
  csat int check (csat between 0 and 100),
  qa_score int check (qa_score between 0 and 100),
  fcr int check (fcr between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ------------------------------------------------------- simulation_attempts
create table if not exists public.simulation_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario_id text not null,          -- s1 | s2 | s3 (see assets/data.js)
  self_review_score int check (self_review_score between 0 and 6),
  notes text,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------------- levels
-- Main line: 9 rungs from Agent to Country Leader. Side tracks (QA, Trainer)
-- are parallel paths, not rungs on the main line — kind='side'.
create table if not exists public.levels (
  id int primary key,
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  kind text not null default 'main' check (kind in ('main','side')),
  branch_from text,               -- for side tracks: where they branch off
  min_lessons int not null default 0,
  min_sims int not null default 0,
  description text
);

insert into public.levels (id, slug, name_ar, name_en, kind, branch_from, min_lessons, min_sims, description) values
  (1,  'agent',            'وكيل خدمة عملاء',      'Customer Service Agent',    'main', null, 4, 3, 'أول وظيفة: مكالمات وشات وإيميلات'),
  (2,  'senior-agent',     'وكيل أول',             'Senior Agent',              'main', null, 4, 3, 'حالات أصعب + إرشاد الوكلاء الجدد'),
  (3,  'sme',              'خبير موضوع',           'Subject Matter Expert',     'main', null, 4, 3, 'مرجع عميق في منتج أو عملية'),
  (4,  'team-leader',      'قائد فريق',            'Team Leader',               'main', null, 4, 3, 'يقود فريق وكلاء: Coaching + KPIs'),
  (5,  'ops-supervisor',   'مشرف عمليات',          'Operations Supervisor',     'main', null, 4, 3, 'يشرف على كذا قائد فريق'),
  (6,  'assistant-om',     'مساعد مدير عمليات',    'Assistant Operations Manager','main', null, 4, 3, 'الدراع اليمين لمدير العمليات'),
  (7,  'operations-manager','مدير عمليات',          'Operations Manager',        'main', null, 4, 3, 'صاحب أداء الحساب أو الموقع'),
  (8,  'site-manager',     'مدير موقع / مركز',     'Site / Center Manager',     'main', null, 4, 3, 'صاحب الموقع كله'),
  (9,  'country-leader',   'قائد الدولة',          'Country Leader',            'main', null, 4, 3, 'قمة السلم: صاحب عملية الدولة كلها'),
  (11, 'quality-analyst',  'محلل جودة',           'Quality Analyst',           'side', 'وكيل أول', 4, 3, 'مراجعة وتقييم + Calibration — مسار موازي'),
  (12, 'trainer',          'مدرب',                 'Trainer',                   'side', 'وكيل أول / قائد فريق', 4, 3, 'تصميم وتدريب الوكلاء الجدد — مسار موازي')
on conflict (id) do nothing;

-- ------------------------------------------------- Row Level Security (RLS)
alter table public.profiles           enable row level security;
alter table public.lesson_progress    enable row level security;
alter table public.kpi_records        enable row level security;
alter table public.simulation_attempts enable row level security;
alter table public.levels             enable row level security;

-- Learners: own rows only (read / insert / update their own).
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own lesson_progress" on public.lesson_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own kpi_records" on public.kpi_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own simulation_attempts" on public.simulation_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Levels: any signed-in learner can read; nobody writes from the browser.
create policy "levels readable" on public.levels
  for select using (auth.role() = 'authenticated');

-- NOTE: never expose the service_role key in the browser. All browser access
-- goes through the anon key + these RLS policies + Supabase Auth (email).

-- ============================ migration 2: referrals + credits + admin ====
-- Same content as supabase-referrals.sql, kept here so a fresh setup gets
-- everything from this one file. Run supabase-referrals.sql instead if this
-- file was already run once (both are idempotent).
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
