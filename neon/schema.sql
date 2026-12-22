-- Nexo · Esquema inicial para una base vacía con Neon Data API habilitada.
-- Clerk emite el identificador de texto en sub. La API lo expone en auth.user_id().
begin;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  photo_url text,
  photo_zoom numeric(3,2) not null default 1 constraint profiles_photo_zoom_range check (photo_zoom between 1 and 2),
  photo_position_x smallint not null default 50 constraint profiles_photo_position_x_range check (photo_position_x between 0 and 100),
  photo_position_y smallint not null default 50 constraint profiles_photo_position_y_range check (photo_position_y between 0 and 100),
  cover_url text,
  cover_zoom numeric(3,2) not null default 1 constraint profiles_cover_zoom_range check (cover_zoom between 1 and 2),
  cover_position_x smallint not null default 50 constraint profiles_cover_position_x_range check (cover_position_x between 0 and 100),
  cover_position_y smallint not null default 50 constraint profiles_cover_position_y_range check (cover_position_y between 0 and 100),
  bio text check (char_length(bio) <= 320),
  cohort text not null check (char_length(cohort) between 2 and 80),
  birth_date date,
  city text,
  country text,
  profession text,
  linkedin_url text,
  instagram_url text,
  hobbies text constraint profiles_hobbies_length check (char_length(hobbies) <= 500),
  address text constraint profiles_address_length check (char_length(address) <= 240),
  enrolled_by_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  phone text constraint profiles_phone_length check (char_length(phone) <= 40),
  facebook_url text constraint profiles_facebook_url_length check (char_length(facebook_url) <= 500),
  stretching text constraint profiles_stretching_value check (stretching in (
    'Mimo', 'Odalisca', 'Novia', 'Puma', 'Bailarina', 'Mariposa',
    'Cupido', 'Gaviota', 'Stripper', 'Modelo', 'Azúcar'
  )),
  hobbies_list text[] not null default '{}' constraint profiles_hobbies_list_limit check (cardinality(hobbies_list) <= 12),
  gallery_urls text[] not null default '{}' constraint profiles_gallery_urls_limit check (cardinality(gallery_urls) <= 8),
  constraint profile_cannot_enroll_itself check (enrolled_by_id <> id)
);

create index profiles_cohort_idx on public.profiles (cohort);
create index profiles_enrolled_by_idx on public.profiles (enrolled_by_id);
create index profiles_full_name_idx on public.profiles (full_name);

create table public.profile_relationships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  related_profile_id uuid not null references public.profiles(id) on delete cascade,
  relationship_type text not null,
  custom_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_relationships_distinct_people check (profile_id <> related_profile_id),
  constraint profile_relationships_type check (relationship_type in (
    'spouse', 'partner', 'parent', 'child', 'sibling', 'grandparent', 'grandchild',
    'uncle_aunt', 'nephew_niece', 'cousin', 'relative', 'friend', 'classmate',
    'colleague', 'mentor', 'mentee', 'neighbor', 'other'
  )),
  constraint profile_relationships_custom_label check (
    (relationship_type = 'other' and custom_label is not null and char_length(btrim(custom_label)) between 2 and 60)
    or (relationship_type <> 'other' and custom_label is null)
  )
);

create unique index profile_relationships_one_pair_idx on public.profile_relationships (
  least(profile_id, related_profile_id), greatest(profile_id, related_profile_id)
);
create index profile_relationships_profile_idx on public.profile_relationships (profile_id);
create index profile_relationships_related_profile_idx on public.profile_relationships (related_profile_id);

create table public.community_messages (
  id uuid primary key default gen_random_uuid(),
  channel_type text not null check (channel_type in ('cohort', 'hobby')),
  channel_key text not null check (char_length(btrim(channel_key)) between 1 and 80),
  author_profile_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index community_messages_channel_created_idx
  on public.community_messages (channel_type, channel_key, created_at desc);
create index community_messages_author_idx on public.community_messages (author_profile_id);
create index community_messages_recent_idx on public.community_messages (created_at desc, id desc);

create table public.community_channel_reads (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  channel_type text not null check (channel_type in ('cohort', 'hobby')),
  channel_key text not null check (char_length(btrim(channel_key)) between 1 and 80),
  last_read_at timestamptz not null default now(),
  primary key (profile_id, channel_type, channel_key)
);

create function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger profile_relationships_set_updated_at before update on public.profile_relationships
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.profile_relationships enable row level security;
alter table public.community_messages enable row level security;
alter table public.community_channel_reads enable row level security;

create policy "Authenticated members can view profiles"
on public.profiles for select to authenticated
using ((select auth.user_id()) is not null);

create policy "Members can create their own profile"
on public.profiles for insert to authenticated
with check ((select auth.user_id()) = clerk_user_id);

create policy "Members can update their own profile"
on public.profiles for update to authenticated
using ((select auth.user_id()) = clerk_user_id)
with check ((select auth.user_id()) = clerk_user_id);

create policy "Members can delete their own profile"
on public.profiles for delete to authenticated
using ((select auth.user_id()) = clerk_user_id);

create policy "Authenticated members can view relationships"
on public.profile_relationships for select to authenticated
using ((select auth.user_id()) is not null);

create policy "Authenticated members can view community messages"
on public.community_messages for select to authenticated
using ((select auth.user_id()) is not null);

create policy "Members can view their community reads"
on public.community_channel_reads for select to authenticated
using (profile_id = (select id from public.profiles where clerk_user_id = (select auth.user_id())));

-- Los clientes solo escriben en profiles de forma directa. Cada RPC comprueba
-- la identidad antes de modificar filas relacionadas con la cuenta activa.
revoke all on public.profiles, public.profile_relationships, public.community_messages,
  public.community_channel_reads from public, anonymous, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.profile_relationships, public.community_messages,
  public.community_channel_reads to authenticated;

create function public.set_enrollment_connection(p_enroller_id uuid, p_enrollee_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_profile_id uuid;
begin
  select id into caller_profile_id from public.profiles where clerk_user_id = auth.user_id();
  if caller_profile_id is null then
    raise exception 'No existe un perfil para la cuenta actual.' using errcode = '42501';
  end if;
  if p_enroller_id is null or p_enrollee_id is null or p_enroller_id = p_enrollee_id then
    raise exception 'La conexión seleccionada no es válida.' using errcode = '22023';
  end if;
  if caller_profile_id <> p_enroller_id and caller_profile_id <> p_enrollee_id then
    raise exception 'Solo puedes registrar conexiones en las que participas.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_enroller_id)
    or not exists (select 1 from public.profiles where id = p_enrollee_id) then
    raise exception 'No encontramos una de las personas seleccionadas.' using errcode = '22023';
  end if;
  if exists (
    with recursive ancestry as (
      select id, enrolled_by_id from public.profiles where id = p_enroller_id
      union
      select parent.id, parent.enrolled_by_id
      from public.profiles parent
      join ancestry child on parent.id = child.enrolled_by_id
    )
    select 1 from ancestry where id = p_enrollee_id
  ) then
    raise exception 'Esta conexión crearía un ciclo en el árbol.' using errcode = '22023';
  end if;

  update public.profiles set enrolled_by_id = p_enroller_id where id = p_enrollee_id;
end;
$$;

create function public.set_profile_relationship(
  p_related_profile_id uuid,
  p_relationship_type text,
  p_custom_label text default null
)
returns public.profile_relationships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
  v_custom_label text;
  v_relationship public.profile_relationships;
begin
  select id into v_profile_id from public.profiles where clerk_user_id = auth.user_id();
  if v_profile_id is null then
    raise exception 'No existe un perfil para la cuenta activa.';
  end if;
  if p_related_profile_id is null or p_related_profile_id = v_profile_id then
    raise exception 'La relación seleccionada no es válida.';
  end if;
  if not exists (select 1 from public.profiles where id = p_related_profile_id) then
    raise exception 'La persona seleccionada no existe.';
  end if;
  if p_relationship_type not in (
    'spouse', 'partner', 'parent', 'child', 'sibling', 'grandparent', 'grandchild',
    'uncle_aunt', 'nephew_niece', 'cousin', 'relative', 'friend', 'classmate',
    'colleague', 'mentor', 'mentee', 'neighbor', 'other'
  ) then
    raise exception 'El tipo de relación no es válido.';
  end if;
  if p_relationship_type = 'other' then
    v_custom_label := nullif(btrim(p_custom_label), '');
    if v_custom_label is null or char_length(v_custom_label) not between 2 and 60 then
      raise exception 'La relación personalizada debe tener entre 2 y 60 caracteres.';
    end if;
  end if;

  insert into public.profile_relationships (profile_id, related_profile_id, relationship_type, custom_label)
  values (v_profile_id, p_related_profile_id, p_relationship_type, v_custom_label)
  on conflict (least(profile_id, related_profile_id), greatest(profile_id, related_profile_id))
  do update set profile_id = excluded.profile_id,
                related_profile_id = excluded.related_profile_id,
                relationship_type = excluded.relationship_type,
                custom_label = excluded.custom_label
  returning * into v_relationship;
  return v_relationship;
end;
$$;

create function public.post_community_message(p_channel_type text, p_channel_key text, p_body text)
returns public.community_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
  v_channel_key text := btrim(coalesce(p_channel_key, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_message public.community_messages;
begin
  select id into v_profile_id from public.profiles where clerk_user_id = auth.user_id();
  if v_profile_id is null then
    raise exception 'No existe un perfil para la cuenta activa.';
  end if;
  if p_channel_type not in ('cohort', 'hobby') then
    raise exception 'El tipo de conversación no es válido.';
  end if;
  if char_length(v_channel_key) not between 1 and 80 then
    raise exception 'La conversación seleccionada no es válida.';
  end if;
  if char_length(v_body) not between 1 and 1000 then
    raise exception 'El mensaje debe tener entre 1 y 1000 caracteres.';
  end if;

  insert into public.community_messages (channel_type, channel_key, author_profile_id, body)
  values (p_channel_type, v_channel_key, v_profile_id, v_body)
  returning * into v_message;
  return v_message;
end;
$$;

create function public.mark_community_channel_read(p_channel_type text, p_channel_key text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
  v_channel_key text := btrim(coalesce(p_channel_key, ''));
  v_read_at timestamptz := now();
begin
  select id into v_profile_id from public.profiles where clerk_user_id = auth.user_id();
  if v_profile_id is null then
    raise exception 'No existe un perfil para la cuenta activa.';
  end if;
  if p_channel_type not in ('cohort', 'hobby') then
    raise exception 'El tipo de conversación no es válido.';
  end if;
  if char_length(v_channel_key) not between 1 and 80 then
    raise exception 'La conversación seleccionada no es válida.';
  end if;

  insert into public.community_channel_reads (profile_id, channel_type, channel_key, last_read_at)
  values (v_profile_id, p_channel_type, v_channel_key, v_read_at)
  on conflict (profile_id, channel_type, channel_key)
  do update set last_read_at = excluded.last_read_at;
  return v_read_at;
end;
$$;

revoke all on function public.set_updated_at(),
  public.set_enrollment_connection(uuid, uuid),
  public.set_profile_relationship(uuid, text, text),
  public.post_community_message(text, text, text),
  public.mark_community_channel_read(text, text) from public, anonymous, authenticated;
grant execute on function public.set_enrollment_connection(uuid, uuid),
  public.set_profile_relationship(uuid, text, text),
  public.post_community_message(text, text, text),
  public.mark_community_channel_read(text, text) to authenticated;

commit;
