-- Ejecutar después de 001_christmas_link.sql. La API expone únicamente public.
begin;

create schema nexo_private;
revoke all on schema nexo_private from public, anonymous, authenticated;
create extension pgcrypto with schema nexo_private;

-- La clave se genera dentro de Postgres y nunca se envía al cliente.
create table nexo_private.abeto_key (
  singleton boolean primary key check (singleton),
  secret text not null
);
insert into nexo_private.abeto_key values (true, encode(nexo_private.gen_random_bytes(32), 'hex'));

-- Un cambio de árbol no reasigna la clave anterior al nuevo enlace.
create table nexo_private.abeto_access (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tree_code text not null check (tree_code collate "C" ~ '^[a-zA-Z0-9]{6}$'),
  encrypted_code bytea not null,
  primary key (profile_id, tree_code)
);
alter table nexo_private.abeto_key enable row level security;
alter table nexo_private.abeto_access enable row level security;
revoke all on all tables in schema nexo_private from public, anonymous, authenticated;

-- Las tres operaciones toman la identidad de Clerk. Nunca se acepta un id del cliente.
create function public.save_my_christmas_tree(
  p_tree_code text, p_access_code text, p_remove_access boolean, p_hide_prompt boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $fn$
declare
  v_id uuid;
begin
  if p_tree_code is null or p_tree_code collate "C" !~ '^[a-zA-Z0-9]{6}$'
    or (p_access_code is not null and
      (p_remove_access or p_access_code collate "C" !~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$')) then
    raise exception 'Invalid Abeto codes' using errcode = '22023';
  end if;

  update public.profiles set christmas_url = 'https://abeto.app/a/' || p_tree_code
    where clerk_user_id = auth.user_id() returning id into v_id;
  if v_id is null then
    raise exception 'Profile required' using errcode = '42501';
  end if;

  if p_remove_access then
    delete from nexo_private.abeto_access where profile_id = v_id and tree_code = p_tree_code;
  elsif p_access_code is not null then
    insert into nexo_private.abeto_access(profile_id, tree_code, encrypted_code)
    values (v_id, p_tree_code, nexo_private.pgp_sym_encrypt(
      p_access_code, (select secret from nexo_private.abeto_key), 'cipher-algo=aes256'))
    on conflict (profile_id, tree_code) do update set encrypted_code = excluded.encrypted_code;
  end if;

  if p_hide_prompt then
    insert into public.profile_preferences(profile_id, hide_christmas_prompt)
    values (v_id, true) on conflict (profile_id) do update set hide_christmas_prompt = true;
  end if;
  return true;
end;
$fn$;

-- Al abrir el editor solo se pide el estado, no el código de acceso.
create function public.my_christmas_access_status(p_tree_code text) returns boolean
language sql stable security definer set search_path = ''
as $fn$
  select exists (
    select 1 from nexo_private.abeto_access a
    join public.profiles p on p.id = a.profile_id
    where p.clerk_user_id = auth.user_id() and a.tree_code = p_tree_code
      and p.christmas_url = 'https://abeto.app/a/' || a.tree_code
  )
$fn$;

create function public.read_my_christmas_access(p_tree_code text) returns text
language sql volatile security definer set search_path = ''
as $fn$
  select nexo_private.pgp_sym_decrypt(a.encrypted_code, (select secret from nexo_private.abeto_key))
  from nexo_private.abeto_access a join public.profiles p on p.id = a.profile_id
  where p.clerk_user_id = auth.user_id() and a.tree_code = p_tree_code
    and p.christmas_url = 'https://abeto.app/a/' || a.tree_code
$fn$;

revoke all on function public.save_my_christmas_tree(text,text,boolean,boolean),
  public.my_christmas_access_status(text), public.read_my_christmas_access(text)
  from public, anonymous, authenticated;
grant execute on function public.save_my_christmas_tree(text,text,boolean,boolean),
  public.my_christmas_access_status(text), public.read_my_christmas_access(text)
  to authenticated;

notify pgrst, 'reload schema';
commit;
