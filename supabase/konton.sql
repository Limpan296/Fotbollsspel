-- Konton: en profil per inloggad användare (Google-inloggning via Supabase Auth). Kör en gång i Supabase > SQL Editor. Går bra att köra igen.
-- Användaren kan läsa sin egen profil men aldrig ändra den (plan sätts bara av dig eller en betalfunktion med service role).

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text,
  plan       text not null default 'free' check (plan in ('free', 'paid')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select (id, name, plan) on public.profiles to authenticated;

drop policy if exists "egen profil" on public.profiles;
create policy "egen profil" on public.profiles for select to authenticated using (id = auth.uid());

-- En profil skapas automatiskt när någon loggar in första gången.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)), 60))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Profiler för dem som redan finns (om några).
insert into public.profiles (id, name)
select id, left(coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', split_part(coalesce(email, ''), '@', 1)), 60) from auth.users
on conflict (id) do nothing;

-- Så här gör du någon till betalande manuellt (tills betalning finns):
--   update public.profiles set plan = 'paid' where id = '<användarens id från Authentication > Users>';
