# Step Rivals

A one-page, mobile-first step tracker for two people (me vs Grandma), each with their own daily goal.

- `index.html` — the whole app. Set `SUPA.url` and `SUPA.key` (Supabase project URL + anon public key) near the top of the script.
- `supabase.sql` — run once in the Supabase SQL Editor. Tables are locked; the page uses four functions that require the family key from the page link (`#k=...`).

Hosted on GitHub Pages. Anyone with the family link can view and log steps, so share it only with the people competing.
