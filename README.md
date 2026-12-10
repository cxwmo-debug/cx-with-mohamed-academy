# Cx / CallElite Academy — v1 prototype website

**Status: working demo prototype, local only. NOT live, NOT pushed to GitHub yet.**

A static Arabic RTL (Egyptian Arabic) learning platform for new graduates in
Egypt preparing for their first call-centre / outsourcing job. Built from the
real content already written in the project — not invented copy.

## What it is

- **Home** (`index.html`) — what Cx is, who it is for, the 4-stage Readiness
  OS path, and the free → paid path.
- **Register / Login** (`auth.html`) — **DEMO ONLY**. Local demo accounts in
  the browser (localStorage). Passwords are never stored and never sent
  anywhere. When Supabase is connected (see below), this becomes real auth.
- **Learn** (`learn.html`) — 23-term glossary with live search (from the
  Starter Kit), the Readiness OS 4 stages + 4-week map, the 4 lessons of the
  graduate-readiness bundle, and a sample English phrase bank.
- **Work / Simulation** (`simulate.html`) — 3 mock customer scenarios with
  the HEARD method, escalation rules, ready English phrases, and a
  self-review worksheet (6 checkpoints, saved locally in demo mode).
- **Career ladder** (`career.html`) — the full main line, 9 rungs from
  Customer Service Agent to Country Leader, each with Arabic + English title,
  what the person actually does, skills needed, which KPIs matter, and what
  unlocks the next rung. Plus 2 specialist side-tracks (Quality Analyst,
  Trainer) branching off Senior Agent / Team Leader — parallel paths, not
  steps to Country Leader.
- **Progress / KPIs** (`progress.html`) — the learner's own level on the
  ladder + next level's requirements, the 90-day plan (learn → organise →
  prove), and a KPI dashboard (AHT, CSAT, QA, FCR, VOC, attendance) with
  **sample demo data** and a form to enter your own weekly numbers.
  No fixed targets are shown: every account has its own targets — ask your
  TL (per the Starter Kit).
- **Plans** (`plans.html`) — free library first, then the one-time
  graduate-readiness bundle as the recommended first paid offer, membership
  only later. **No prices are shown** (none agreed) and **no checkout**.

## Content sources (where it came from)

- Notion — Starter Kit (`🎧 حقيبة وكيل الكول سنتر`): glossary (23 terms),
  KPI tracker, HEARD escalation guide, 90-day plan, interview prep, phrase
  bank; Dec 8 2026 page: brand palette (navy `#12304A`, teal `#168A87`,
  amber `#E8AC46`, cream `#F5F3EE`), gold = paid only, content packages
  (52, only 2–3 published), no testimonials yet; Muse workspace hub.
- Perplexity backup (239 conversations, export 2026-11-21): Readiness OS
  conversation 2026-08-22 (4 stages + 4-week map), KPI/VOC conversations.
- Cx paid-video proposal, 22 Nov 2026 (`~/workspace/user/files/report-2eccbcf8.md`):
  bundle curriculum (4 lessons), free-first path, hosting/payment research.
- Style reference only: the existing `qr-gbp-website` repo (static
  HTML/CSS/JS) — **not modified, not touched**.

## Honesty rules built into the site

- Every demo element is labelled demo (accounts, KPIs, progress).
- No promise of a job, certificate, or guaranteed acceptance anywhere.
- No company names or client names anywhere on the site — scenarios use
  generic sector descriptions (fictional telecom / retail) with no real
  brand. Payment providers are described generically too; the choice is
  still open and lives in the proposal document, not on the site.
- No prices, no payment keys, no checkout.

## Run it locally

```bash
cd ~/workspace/cx-academy-site
python3 -m http.server 8000
# open http://localhost:8000
```

It also works by opening `index.html` directly from disk (no build step,
no external requests except the optional Supabase CDN, which fails safe).

## Supabase (database + backend) — ready, not yet connected

There is **no Cx Supabase project yet** — a new project
(`cx-with-mohamed-academy`, free tier, region eu-central-1 Frankfurt) is
being created separately. **No real URL or key is in this repo.**

- `assets/supabase-config.js` — placeholder `PROJECT_URL` + `ANON_KEY`,
  `enabled: false`. To activate: create the project, run `supabase.sql`,
  enable Email auth, paste the real URL + **anon key only** (never the
  service_role key), set `enabled: true`.
- `supabase.sql` — tables + Row Level Security: `profiles`,
  `lesson_progress`, `kpi_records`, `simulation_attempts`, `levels`
  (9 main rungs + 2 side-tracks). RLS: every learner sees **only their
  own rows** (`auth.uid() = user_id`); `levels` is readable by any
  signed-in learner.
- The header shows the active mode: `وضع تجريبي — localStorage` or
  `Supabase متصل`. Until keys are added, the site runs 100% on the
  localStorage demo fallback. When connected, sign-up/sign-in go through
  Supabase Auth and progress/KPIs/simulations sync to the tables
  (fire-and-forget; localStorage stays the UI source of truth).

**Keys needed later:** Supabase Project URL + anon public key (from the new
project's Settings → API). Nothing else. No payment keys in this repo.

## Push to GitHub — repo `cx-with-mohamed-academy`

The GitHub App cannot create repositories (creation failed with 403
"Resource not accessible by integration"). **The user must create the repo
first** on GitHub (empty, no README), then:

```bash
cd ~/workspace/cx-academy-site
git init
git add .
git commit -m "Cx Academy v1 prototype (demo, Supabase-ready)"
git branch -M main
git remote add origin https://github.com/cxwmo-debug/cx-with-mohamed-academy.git
git push -u origin main
```

(Or push the folder's contents from Muse once the empty repo exists.)

### Hosting note — read before publishing

- **GitHub Pages is fine for a free demo preview** of this static site
  (educational content only). It is **NOT** suitable for the real paid
  portal or real accounts: Pages is static hosting, not a private app
  backend, and its limits say it is not intended for commercial
  transactions / SaaS. Do not put paid content, real user data, or payment
  keys in the public repo.
- **For real accounts + paid access:** Supabase (Auth + Postgres + RLS)
  plus commercial hosting (e.g. Vercel/Netlify/Cloudflare Pages + a
  server-side layer for signed video URLs) — or a course platform on
  commercial hosting. Decide after the first paid offer (bundle vs book
  companion) and the payment provider are agreed.

## Images still needed

See `IMAGES-NEEDED.md` — all visuals in v1 are CSS/SVG/placeholders.
No external images were used.

## What is NOT in v1 (next steps)

1. Create the empty GitHub repo `cx-with-mohamed-academy` and push (above).
2. Finish creating the Supabase project, run `supabase.sql`, paste keys
   into `assets/supabase-config.js`, set `enabled: true`, test sign-up.
3. Real video lessons + downloadable bundle files (CV template, worksheet,
   interview planner, checklist) — currently described, not yet produced.
4. Decide the first paid offer (bundle vs Late Shift book companion), price,
   access period, payment provider — then add a real checkout (hosted,
   verified webhooks) on commercial hosting.
5. Messaging-app training bot (planned May–Jun 2026, not built) — the web
   scenarios here are its interim version.
6. Replace image placeholders with the real founder photo, book cover, and
   classroom/headset photos (see `IMAGES-NEEDED.md`).
