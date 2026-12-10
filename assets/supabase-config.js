/* Cx Academy — Supabase configuration (v1 prototype)
 *
 * STATUS: Project exists (cx-with-mohamed-academy, eu-central-1, created
 * 10 Dec 2026). The real Project URL is filled in below; the anon key is
 * still a placeholder — the owner pastes the publishable key here.
 * file — the anon key is the only key that belongs in a browser, and even
 * that must come from a real project created by the owner.
 *
 * HOW TO ACTIVATE (owner only):
 *  1. Create a project at https://supabase.com/dashboard (free tier is fine
 *     for the prototype) and note its Project URL + anon public key.
 *  2. In the Supabase SQL Editor, run supabase.sql from this repo to create
 *     the tables + Row Level Security policies.
 *  3. In Supabase Auth settings, enable Email auth.
 *  4. Replace the two placeholder values below and set enabled: true.
 *  5. Reload the site: the header badge switches from "تجريبي" to "Supabase".
 *
 * UNTIL THEN: the site runs 100% on the localStorage demo fallback in
 * assets/app.js, and every page keeps working with no keys at all. */
window.CX_SUPABASE = {
  enabled: false,                       // set to true only after steps 1-4 above
  url: "https://uquathugbmqlqnrxfnrv.supabase.co",   // real Project URL — verified 10 Dec 2026
  anonKey: "YOUR-ANON-PUBLIC-KEY"            // placeholder — anon key only, NEVER the service_role key
};

/* Client is created lazily by assets/app.js (initSupabase) only when
 * enabled === true AND the supabase-js CDN actually loaded. */
