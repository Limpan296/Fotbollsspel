-- =====================================================================
-- Rekord för Fotbollsspelen (Supabase)
-- Kör hela filen en gång i Supabase: SQL Editor > New query > klistra in > Run.
-- Det går bra att köra igen (den ändrar inget som redan finns).
--
-- Så fungerar det:
--  * "results" är en logg över rekord och delade rekord (inte alla matcher).
--  * Webbläsaren kan BARA läsa och anropa funktionen submit_result(). Den kan inte skriva direkt i tabellen.
--  * submit_result() kontrollerar spel, antal omgångar, nivå, namn och att poängen är möjlig, begränsar
--    hur ofta samma anslutning får skicka, och sparar bara om poängen slår eller tangerar rekordet.
--  * Vyn "records" visar rekordet per spel/omgångar/nivå (och alla som delar det).
--  * Fuskar någon: ta bort raden (se längst ned), så går rekordet tillbaka till det tidigare bästa.
-- =====================================================================

create table if not exists public.results (
  id         bigint generated always as identity primary key,
  game       text        not null,
  qn         int         not null,
  level      text        not null default '-',
  name       text        not null,
  points     int         not null,
  created_at timestamptz not null default now(),
  client     text
);
create index if not exists results_key_idx on public.results (game, qn, level, points desc);

alter table public.results enable row level security;
revoke all on public.results from anon, authenticated;
-- Läsning tillåts för alla utom kolumnen "client" (anslutningsadressen används bara för hastighetsgränsen).
grant select (id, game, qn, level, name, points, created_at) on public.results to anon, authenticated;
drop policy if exists results_read on public.results;
create policy results_read on public.results for select to anon, authenticated using (true);

-- Rekord per spel + omgångar + nivå. Delar flera spelare rekordet visas alla.
create or replace view public.records with (security_invoker = true) as
select r.game, r.qn, r.level, r.points,
       array_agg(distinct r.name order by r.name) as names,
       min(r.created_at) as set_at
from public.results r
join (select game, qn, level, max(points) as p from public.results group by game, qn, level) b
  on b.game = r.game and b.qn = r.qn and b.level = r.level and b.p = r.points
group by r.game, r.qn, r.level, r.points;
revoke all on public.records from anon, authenticated;
grant select on public.records to anon, authenticated;

-- Svar: 'new' (nytt rekord), 'tie' (delar rekordet), 'same' (redan sparat), 'no' (slog inte rekordet),
--       'limit' (för många försök), 'invalid' (ogiltigt värde).
create or replace function public.submit_result(p_game text, p_qn int, p_level text, p_name text, p_points int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name   text;
  v_level  text;
  v_max    int;
  v_best   int;
  v_client text;
  v_hdr    text;
begin
  -- Namn: ta bort styrtecken, trimma, max 20 tecken.
  v_name := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g')), 20);
  if v_name = '' then return 'invalid'; end if;

  -- Spel och omgångar. Högsta möjliga poäng per spel (Femmanalaget: 5 spelare x högst 40 klubbar,
  -- Tre klubbar 3 per omgång, Vem är jag? 10 per omgång, Högre eller lägre? och Fyra alternativ 1 per omgång,
  -- Femmanalaget Antal mål 5 spelare x högst 1000 mål, Längd 5 x högst 215 cm, Lågprocenten 100 per omgång, Karriärvägen 100 per omgång,
  -- Maraton summan av fyra spel).
  if p_qn is null or p_qn < 1 or p_qn > 5 then return 'invalid'; end if;
  case p_game
    when 'femmanalaget'    then v_max := 40 * p_qn;
    when 'femmanalaget-mal' then v_max := 1000 * p_qn;
    when 'femmanalaget-langd' then v_max := 215 * p_qn;
    when 'tre-klubbar'     then v_max := 3 * p_qn;
    when 'vem-ar-jag'      then v_max := 10 * p_qn;
    when 'hogre-lagre'     then v_max := p_qn;
    when 'fyra-alternativ' then v_max := p_qn;
    when 'lagprocenten'    then v_max := 100 * p_qn;
    when 'bokstavsjakten'  then v_max := 30 * p_qn;
    when 'maraton'         then v_max := 54 * p_qn;
    when 'karriarvagen'    then v_max := 100 * p_qn;
    else return 'invalid';
  end case;

  -- Nivå gäller bara spel som har svårighetsgrad.
  if p_game in ('vem-ar-jag', 'fyra-alternativ', 'maraton') then
    if p_level is null or p_level not in ('latt', 'medel', 'svar', 'blandad') then return 'invalid'; end if;
    v_level := p_level;
  else
    v_level := '-';
  end if;

  if p_points is null or p_points < 1 or p_points > v_max then return 'invalid'; end if;

  -- Hastighetsgräns per anslutning: högst 10 sparade resultat per minut och 60 per timme.
  v_hdr := nullif(current_setting('request.headers', true), '');
  v_client := coalesce(nullif(btrim(split_part(coalesce((v_hdr::json) ->> 'x-forwarded-for', ''), ',', 1)), ''), 'okand');
  if (select count(*) from results where client = v_client and created_at > now() - interval '1 minute') >= 10
     or (select count(*) from results where client = v_client and created_at > now() - interval '1 hour') >= 60 then
    return 'limit';
  end if;

  select max(points) into v_best from results where game = p_game and qn = p_qn and level = v_level;

  if v_best is null or p_points > v_best then
    insert into results (game, qn, level, name, points, client) values (p_game, p_qn, v_level, v_name, p_points, v_client);
    return 'new';
  elsif p_points = v_best then
    if exists (select 1 from results where game = p_game and qn = p_qn and level = v_level and points = p_points and name = v_name) then
      return 'same';
    end if;
    insert into results (game, qn, level, name, points, client) values (p_game, p_qn, v_level, v_name, p_points, v_client);
    return 'tie';
  end if;
  return 'no';
end;
$$;

revoke all on function public.submit_result(text, int, text, text, int) from public;
grant execute on function public.submit_result(text, int, text, text, int) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Admin (kör vid behov i SQL Editor, de ligger utkommenterade)
--
-- Se de senaste sparade rekorden:
--   select id, game, qn, level, name, points, created_at from public.results order by id desc limit 30;
--
-- Ta bort en rad som du inte tror på (rekordet går tillbaka till det tidigare bästa):
--   delete from public.results where id = 123;
--
-- Rensa alla rekord för ett spel:
--   delete from public.results where game = 'tre-klubbar';
-- ---------------------------------------------------------------------
