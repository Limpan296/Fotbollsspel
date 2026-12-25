-- Inbördes möten ("head to head"): vinster, oavgjorda och förluster mellan två spelare över alla spelade onlinematcher.
-- Kör hela filen en gång i Supabase (SQL Editor, Run). Den går att köra om utan att något går sönder.
--
-- Hur spelare känns igen: ett slumpat id som skapas i webbläsaren (d:...) eller, för inloggade, kontots id (u:...).
-- Det är alltså inte IP-adress eller namn. Namnet sparas bara för att kunna visas.
-- Tabellerna är helt låsta för webbläsaren: den kan bara skicka in en match (submit_match) och fråga om sina egna
-- möten mot spelare i den pågående matchen (head2head). Ingen kan lista andras id eller resultat.

create table if not exists public.matches (
  id        uuid primary key,
  game      text not null,
  qn        int,
  played_at timestamptz not null default now(),
  client    text            -- anslutningsadress, bara för hastighetsgränsen
);
create table if not exists public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  pkey     text not null,
  name     text not null,
  place    int  not null,   -- 1 = vinnare. Lika plats = oavgjort.
  primary key (match_id, pkey)
);
create index if not exists match_players_pkey_idx on public.match_players (pkey);
create index if not exists matches_client_idx on public.matches (client, played_at);

alter table public.matches enable row level security;
alter table public.match_players enable row level security;
revoke all on public.matches from anon, authenticated;
revoke all on public.match_players from anon, authenticated;

create or replace function public.submit_match(p_id uuid, p_game text, p_qn int, p_players jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hdr    text;
  v_client text;
  v_n      int;
  v_keys   int;
  v_ok     boolean;
begin
  if p_id is null or p_game is null or p_game !~ '^[a-z0-9-]{3,30}$' then return 'invalid'; end if;
  if p_game not in ('femmanalaget','tre-klubbar','vem-ar-jag','lagprocenten','bokstavsjakten','spelarkedjan','topp10',
                    'unika-svaret','klubbkoll','fyll-i-luckan','fyra-alternativ','hogre-lagre','maraton') then
    return 'invalid';
  end if;
  if p_players is null or jsonb_typeof(p_players) <> 'array' then return 'invalid'; end if;
  v_n := jsonb_array_length(p_players);
  if v_n < 2 or v_n > 8 then return 'invalid'; end if;

  select bool_and(
           (e ->> 'key') ~ '^[ud]:[A-Za-z0-9_-]{8,64}$'
           and (e ->> 'place') ~ '^[1-8]$'
           and length(btrim(coalesce(e ->> 'name', ''))) between 1 and 40
         ), count(distinct e ->> 'key')
    into v_ok, v_keys
    from jsonb_array_elements(p_players) e;
  if not coalesce(v_ok, false) or v_keys <> v_n then return 'invalid'; end if;

  -- Hastighetsgräns: högst 30 matcher per timme från samma anslutning.
  v_hdr := nullif(current_setting('request.headers', true), '');
  v_client := coalesce(nullif(btrim(split_part(coalesce((v_hdr::json) ->> 'x-forwarded-for', ''), ',', 1)), ''), 'okand');
  if (select count(*) from matches where client = v_client and played_at > now() - interval '1 hour') >= 30 then
    return 'limit';
  end if;

  insert into matches (id, game, qn, client) values (p_id, p_game, p_qn, v_client) on conflict (id) do nothing;
  if not found then return 'dup'; end if;

  insert into match_players (match_id, pkey, name, place)
  select p_id, e ->> 'key',
         left(regexp_replace(btrim(e ->> 'name'), '[[:cntrl:]]', '', 'g'), 20),
         (e ->> 'place')::int
    from jsonb_array_elements(p_players) e;
  return 'ok';
end;
$$;

-- Mina möten mot just de spelare som sitter i matchen (p_opps). Ger ingen lista över andra.
create or replace function public.head2head(p_key text, p_opps text[])
returns table (opp_key text, opp_name text, game text, wins int, draws int, losses int)
language sql
security definer
set search_path = public
stable
as $$
  select o.pkey,
         (array_agg(o.name order by m.played_at desc))[1],
         m.game,
         (count(*) filter (where me.place < o.place))::int,
         (count(*) filter (where me.place = o.place))::int,
         (count(*) filter (where me.place > o.place))::int
    from match_players me
    join match_players o on o.match_id = me.match_id and o.pkey <> me.pkey
    join matches m on m.id = me.match_id
   where me.pkey = p_key
     and o.pkey = any (p_opps)
     and cardinality(p_opps) <= 8
   group by o.pkey, m.game;
$$;

revoke all on function public.submit_match(uuid, text, int, jsonb) from public;
revoke all on function public.head2head(text, text[]) from public;
grant execute on function public.submit_match(uuid, text, int, jsonb) to anon, authenticated;
grant execute on function public.head2head(text, text[]) to anon, authenticated;
