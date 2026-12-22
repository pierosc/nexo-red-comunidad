-- El enlace se comparte con la comunidad. La preferencia es privada.
begin;

alter table public.profiles
  add column christmas_url text,
  add constraint profiles_christmas_url_check check (
    christmas_url is null or (
      char_length(christmas_url) <= 2048
      -- URL serializada por el navegador, sin espacios, controles ni barras inversas.
      and christmas_url collate "C" !~ '[^!-~]'
      and strpos(christmas_url, chr(92)) = 0
      -- La autoridad solo admite un host y un puerto opcional, sin credenciales.
      and christmas_url collate "C" ~* '^https?://([a-z0-9_-]+(\.[a-z0-9_-]+)*\.?|\[[a-f0-9:.]+\])(:[0-9]{1,5})?([/?#].*)?$'
    )
  );

create table public.profile_preferences (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  hide_christmas_prompt boolean not null default false
);

alter table public.profile_preferences enable row level security;

create policy "Members can view their own preferences"
on public.profile_preferences for select to authenticated
using (profile_id = (select id from public.profiles where clerk_user_id = (select auth.user_id())));

create policy "Members can create their own preferences"
on public.profile_preferences for insert to authenticated
with check (profile_id = (select id from public.profiles where clerk_user_id = (select auth.user_id())));

create policy "Members can update their own preferences"
on public.profile_preferences for update to authenticated
using (profile_id = (select id from public.profiles where clerk_user_id = (select auth.user_id())))
with check (profile_id = (select id from public.profiles where clerk_user_id = (select auth.user_id())));

revoke all on public.profile_preferences from public, anonymous, authenticated;
grant select, insert, update on public.profile_preferences to authenticated;

notify pgrst, 'reload schema';
commit;
