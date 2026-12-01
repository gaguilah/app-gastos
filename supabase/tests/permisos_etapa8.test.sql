-- Permisos de la Etapa 8 (issue #13): funciones y vista para authenticated y nunca para anon.
begin;
select plan(3);

select is_empty($$
  select f from unnest(array[
    'public.generar_pendientes_regla(uuid, date)',
    'public.guardar_regla(text, bigint, uuid, text, date, uuid, uuid, uuid, uuid, text, uuid, text, integer, integer, integer, uuid, date)',
    'public.pausar_regla(uuid)', 'public.reanudar_regla(uuid, date)', 'public.eliminar_regla(uuid)',
    'public.confirmar_gasto_pendiente(uuid, bigint, boolean)', 'public.omitir_gasto_pendiente(uuid)',
    'public.pendientes_por_confirmar()',
    'public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)']) f
   where not has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute') $$,
  'las funciones de la Etapa 8 son para authenticated y no para anon');
select ok(has_table_privilege('authenticated', 'public.reglas_periodicas_estado', 'select')
          and not has_table_privilege('anon', 'public.reglas_periodicas_estado', 'select'),
  'la vista de reglas es para authenticated y no para anon');
select ok(not has_function_privilege('authenticated', 'public.generar_periodicos_de(uuid, date)', 'execute'),
  'la generación de todas las reglas sigue siendo solo del servidor');

select * from finish();
rollback;
