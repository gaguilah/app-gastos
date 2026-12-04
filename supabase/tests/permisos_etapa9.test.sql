-- Permisos de la Etapa 9 (issue #14): funciones y vistas para authenticated y nunca para anon; los
-- triggers internos no se llaman por la API.
begin;
select plan(3);

select is_empty($$
  select f from unnest(array[
    'public.error_origen(uuid, uuid, uuid, uuid, uuid, uuid)', 'public.categoria_sistema(text)',
    'public.persona_para(uuid, text, text, text)',
    'public.guardar_prestamo(bigint, date, uuid, text, uuid, uuid, uuid, date, text, uuid, date)',
    'public.registrar_cobro(uuid, bigint, date, uuid, boolean, date)',
    'public.marcar_no_recuperado(uuid, boolean)', 'public.eliminar_prestamo(uuid)',
    'public.generar_cuotas_deuda(uuid, date)', 'public.replanificar_cuotas(uuid, text, date)',
    'public.guardar_deuda(text, text, date, bigint, integer, bigint, integer, uuid, text, uuid, uuid, uuid, boolean, text, integer, bigint, uuid, boolean, uuid, date)',
    'public.confirmar_cuota(uuid, bigint, uuid, uuid, uuid, date)',
    'public.registrar_abono(uuid, bigint, date, text, uuid, uuid, uuid, date)',
    'public.eliminar_deuda(uuid)', 'public.cuotas_por_confirmar()',
    'public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)',
    'public.editar_cobro(uuid, bigint, date, uuid, boolean, date)', 'public.eliminar_cobro(uuid)',
    'public.deshacer_cuota(uuid, date)', 'public.eliminar_abono(uuid, date)',
    'public.guardar_recibido(uuid, bigint, uuid, boolean)', 'public.eliminar_recibido(uuid)']) f
   where not has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute') $$,
  'las funciones de la Etapa 9 son para authenticated y no para anon');
select ok(has_table_privilege('authenticated', 'public.prestamos_lista', 'select')
          and has_table_privilege('authenticated', 'public.deudas_lista', 'select')
          and not has_table_privilege('anon', 'public.prestamos_lista', 'select')
          and not has_table_privilege('anon', 'public.deudas_lista', 'select'),
  'las vistas de préstamos y deudas son para authenticated y no para anon');
select is_empty($$
  select f from unnest(array['public.formas_pago_clave_credito()', 'public.exigir_medio_no_credito()',
                             'public.personas_categoria_tarjeta()', 'public.deudas_sincronizar_recibido()']) f
   where has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute') $$,
  'las funciones de los triggers no se llaman por la API');

select * from finish();
rollback;
