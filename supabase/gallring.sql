-- Gallring av IP-adresser (GDPR): nollställer kolumnen "client" efter 30 dagar i results och matches.
-- Rekorden och matchresultaten ligger kvar, bara IP-adressen tas bort. Hastighetsgränserna räknar bara senaste minuten/timmen och påverkas inte.
-- Kör hela filen en gång i Supabase (SQL Editor, Run). Den går att köra om.
--
-- Schemaläggningen använder pg_cron. Om den inte finns påslagen (se längst ner i filen) får du ett meddelande och funktionen
-- går ändå att köra för hand: select public.purge_old_ips();

create or replace function public.purge_old_ips()
returns void
language sql
security definer
set search_path = public
as $$
  update public.results set client = null where client is not null and created_at < now() - interval '30 days';
  update public.matches set client = null where client is not null and played_at < now() - interval '30 days';
$$;

revoke all on function public.purge_old_ips() from public, anon, authenticated;

do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron kunde inte aktiveras automatiskt (%). Slå på det under Database > Extensions och kör filen igen.', sqlerrm;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'gallra-ip-adresser';
    perform cron.schedule('gallra-ip-adresser', '17 3 * * *', 'select public.purge_old_ips()');
    raise notice 'Schemalagt: gallra-ip-adresser körs varje natt 03.17.';
  end if;
end;
$$;

-- Rensa det som redan är äldre än 30 dagar direkt.
select public.purge_old_ips();
