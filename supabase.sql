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
