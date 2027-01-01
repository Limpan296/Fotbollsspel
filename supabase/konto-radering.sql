-- Radera konto (GDPR). Kör hela filen en gång i Supabase (SQL Editor, Run). Den går att köra om.
-- Funktionen raderar den inloggade användarens egna konto: kopplingen till inbördes möten, profilen och själva inloggningen (auth.users,
-- där Google-namn och e-post ligger). Den går bara att anropa som inloggad och kan aldrig radera någon annan än den som anropar.
-- Rekord med ett namn är inte knutna till kontot och ligger kvar (de raderas på begäran, se README).

create or replace function public.delete_my_account()
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return 'not_signed_in'; end if;
  delete from public.match_players where pkey = 'u:' || v_uid::text;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
  return 'ok';
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
