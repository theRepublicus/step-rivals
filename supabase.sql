-- Step Rivals: run once in Supabase → SQL Editor → New query → Run.
-- Tables are locked (RLS on, no policies). The page only talks to the four
-- functions below, and every call needs the family key from the page link.

create table if not exists sr_league (
  key text primary key,
  a text, b text,
  ga int, gb int, rem int,
  updated_at timestamptz not null default now()
);

create table if not exists sr_steps (
  key text not null,
  who text not null check (who in ('a','b')),
  date date not null,
  steps int not null check (steps between 0 and 150000),
  src text,
  at timestamptz not null default now(),
  primary key (key, who, date)
);

alter table sr_league enable row level security;
alter table sr_steps enable row level security;

create or replace function sr_get(k text) returns json
language sql stable security definer set search_path = public as $$
  select case when length(k) < 16 then null else json_build_object(
    'league', (select row_to_json(l) from (select a, b, ga, gb, rem from sr_league where key = k) l),
    'steps', coalesce((select json_agg(json_build_object(
        'who', who, 'date', date, 'steps', steps,
        'at', floor(extract(epoch from at) * 1000)))
      from sr_steps where key = k), '[]'::json)
  ) end
$$;

create or replace function sr_put_steps(k text, w text, d date, n int, s text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(k) < 16 then raise exception 'bad key'; end if;
  if d > current_date + 1 then raise exception 'future date'; end if;
  insert into sr_steps(key, who, date, steps, src, at)
  values (k, w, d, n, left(s, 20), now())
  on conflict (key, who, date) do update
    set steps = excluded.steps, src = excluded.src, at = now();
end
$$;

create or replace function sr_del_steps(k text, w text, d date) returns void
language sql security definer set search_path = public as $$
  delete from sr_steps where key = k and who = w and date = d
$$;

create or replace function sr_put_league(k text, na text, nb text, g1 int, g2 int, r int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(k) < 16 then raise exception 'bad key'; end if;
  insert into sr_league(key, a, b, ga, gb, rem)
  values (k, left(na, 20), left(nb, 20), g1, g2, r)
  on conflict (key) do update
    set a = excluded.a, b = excluded.b, ga = excluded.ga, gb = excluded.gb,
        rem = excluded.rem, updated_at = now();
end
$$;

grant execute on function sr_get(text), sr_put_steps(text, text, date, int, text),
  sr_del_steps(text, text, date), sr_put_league(text, text, text, int, int, int)
  to anon, authenticated;
