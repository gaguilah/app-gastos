-- Permisos de las funciones de la Etapa 7 (issue #12): para authenticated y nunca para anon.
begin;
select plan(1);

select is_empty($$
  select f from unnest(array[
    'public.periodo_en(date)', 'public.rango_filtro(text, date)',
    'public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)',
    'public.gasto_editable(uuid, boolean)',
    'public.guardar_gasto(text, date, bigint, uuid, uuid, uuid, uuid, uuid, text, uuid, text, uuid)',
    'public.eliminar_gasto(uuid)']) f
   where not has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute') $$,
  'las funciones de la Etapa 7 son para authenticated y no para anon');

select * from finish();
rollback;
