-- Prueba en una rama de Neon. Los dos perfiles sintéticos se revierten al terminar.
do $test$
declare
  a text := 'fixture_a_' || gen_random_uuid();
  b text := 'fixture_b_' || gen_random_uuid();
begin
  -- Inicializa pg_session_jwt antes de simular las sesiones en una conexión nueva.
  perform auth.user_id();
  if has_schema_privilege('authenticated', 'nexo_private', 'USAGE')
    or has_table_privilege('authenticated', 'nexo_private.abeto_key', 'SELECT')
    or has_table_privilege('authenticated', 'nexo_private.abeto_access', 'SELECT')
    or has_function_privilege('anonymous', 'public.read_my_christmas_access(text)', 'EXECUTE')
    or has_function_privilege('anonymous', 'public.my_christmas_access_status(text)', 'EXECUTE')
    or has_function_privilege('anonymous', 'public.save_my_christmas_tree(text,text,boolean,boolean)', 'EXECUTE') then
    raise exception 'Los permisos exponen datos privados';
  end if;
  insert into public.profiles(clerk_user_id, full_name, cohort)
    values (a, 'Prueba A', 'Lima 200'), (b, 'Prueba B', 'Lima 200');
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  perform public.save_my_christmas_tree('abc123', 'TEST-1234', false, true);
  perform public.save_my_christmas_tree('abc123', null, false, false);
  if public.read_my_christmas_access('abc123') is distinct from 'TEST-1234'
    or not public.my_christmas_access_status('abc123')
    or not exists (select 1 from public.profile_preferences where hide_christmas_prompt) then
    raise exception 'El autor no puede recuperar el código o la preferencia';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  if not exists (select 1 from public.profiles where clerk_user_id = a
      and christmas_url = 'https://abeto.app/a/abc123'
      and to_jsonb(profiles)::text not like '%TEST-1234%') then
    raise exception 'Error en la información compartida';
  end if;
  perform public.save_my_christmas_tree('abc123', null, false, false);
  if public.read_my_christmas_access('abc123') is not null or public.my_christmas_access_status('abc123') then
    raise exception 'Otra persona pudo consultar un código ajeno';
  end if;
  perform public.save_my_christmas_tree('abc123', 'OTRO-0000', false, false);
  perform public.save_my_christmas_tree('abc123', null, true, false);
  if public.read_my_christmas_access('abc123') is not null then
    raise exception 'No se pudo quitar el acceso';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  if public.read_my_christmas_access('abc123') is distinct from 'TEST-1234' then
    raise exception 'Otra persona modificó el código del autor';
  end if;
  begin
    perform public.save_my_christmas_tree('TEST-1234', null, false, false);
    raise exception 'Se admitió un código privado en el enlace';
  exception when invalid_parameter_value then null;
  end;
  perform public.save_my_christmas_tree('abc456', null, false, false);
  if public.my_christmas_access_status('abc456') or public.read_my_christmas_access('abc123') is not null then
    raise exception 'El acceso anterior se mostró con otro árbol';
  end if;
  raise sqlstate 'ZX001' using message = 'Revertir datos de prueba';
exception when sqlstate 'ZX001' then null;
end;
$test$;
