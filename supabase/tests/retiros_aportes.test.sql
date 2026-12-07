-- 3.15 Ahorros: editar y eliminar retiros, y eliminar aportes confirmados. Etapa 9A, issue #35
-- (S14 a S17, pedido de Giovanni del 4-dic-2026). Fechas fijas.
begin;
select plan(32);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');
insert into public.periodos (user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-01', '2026-12-31');
insert into public.ingresos (user_id, titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto)
select '00000000-0000-0000-0000-0000000000a1', 'Salario', '2026-12-01', 1000000, c.id, true, 1000000
  from (select id from public.categorias where user_id = '00000000-0000-0000-0000-0000000000a1' and tipo = 'ingreso'
           and padre_id is null order by created_at limit 1) c;

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select f.nombre, f.id from public.formas_pago f
 where f.user_id = '00000000-0000-0000-0000-0000000000a1' and f.clase = 'medio';

-- Saldo por nombre de bolsa o de meta.
create temp view saldo with (security_invoker = true) as
select i.nombre, s.saldo from ids i join public.saldos_bolsa s on s.bolsa_id = i.id
union all
select i.nombre, s.saldo from ids i join public.metas_ahorro m on m.id = i.id join public.saldos_bolsa s on s.bolsa_id = m.bolsa_id;
grant select on saldo to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into ids select 'Viaje', public.crear_meta('Viaje', 'plane', 3000000, '2027-11-30', 0,
  100000, 'mensual', 1, null, (select id from ids where nombre = 'Débito'), true, '2026-11-26');
insert into ids select 'Aporte Débito', public.aportar_meta((select id from ids where nombre = 'Viaje'), 200000,
  null, (select id from ids where nombre = 'Débito'), true, '2026-12-02');
insert into ids select 'Aporte Nequi', public.aportar_meta((select id from ids where nombre = 'Viaje'), 150000,
  (select id from ids where nombre = 'Nequi'), null, false, '2026-12-03');
insert into ids select 'Retiro', public.retirar_meta((select id from ids where nombre = 'Viaje'), 100000,
  (select id from ids where nombre = 'Efectivo'), 'llantas', '2026-12-04');

select is((select saldo from saldo where nombre = 'Viaje'), 250000::bigint, 'la meta arranca con 200.000 + 150.000 − 100.000');

-- ---------------------------------------------------------------- otro usuario
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok(
  $$ select public.editar_retiro((select id from ids where nombre = 'Retiro'), 1000, '2026-12-05', null) $$,
  'P0002', 'retiro.no_existe', 'el retiro de otro usuario no se edita');
select throws_ok(
  $$ select public.eliminar_retiro((select id from ids where nombre = 'Retiro')) $$,
  'P0002', 'retiro.no_existe', 'el retiro de otro usuario no se elimina');
select throws_ok(
  $$ select public.eliminar_aporte((select id from ids where nombre = 'Aporte Nequi')) $$,
  'P0002', 'aporte.no_existe', 'el aporte de otro usuario no se elimina');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- ---------------------------------------------------------------- editar retiro (S14)
select results_eq(
  $$ select valor, fecha, nota from public.editar_retiro((select id from ids where nombre = 'Retiro'),
       120000, '2026-12-05', '  cadena  ') $$,
  $$ values (120000::bigint, '2026-12-05'::date, 'cadena') $$,
  'editar valor, fecha y motivo de un retiro');
select results_eq(
  $$ select valor, fecha, nota from public.movimientos_bolsa where enlace_id = (select id from ids where nombre = 'Retiro') $$,
  $$ values (120000::bigint, '2026-12-05'::date, 'cadena') $$,
  'la entrada en Efectivo sigue al retiro');
select results_eq(
  $$ select (select saldo from saldo where nombre = 'Viaje'), (select saldo from saldo where nombre = 'Efectivo') $$,
  $$ values (230000::bigint, 120000::bigint) $$,
  'la meta y Efectivo cambian igual');
select throws_ok(
  $$ select public.editar_retiro((select id from ids where nombre = 'Retiro'), 400000, '2026-12-05', null) $$,
  'P0001', 'meta.saldo_insuficiente', 'no se retira más de lo que hay en la meta');
select throws_ok(
  $$ select public.editar_retiro((select id from ids where nombre = 'Retiro'), 0, '2026-12-05', null) $$,
  'P0001', 'movimiento.valor_invalido', 'el valor debe ser mayor que 0');
select throws_ok(
  $$ select public.editar_retiro((select id from ids where nombre = 'Retiro'), 1000, null, null) $$,
  'P0001', 'retiro.fecha_invalida', 'la fecha es obligatoria');
select throws_ok(
  $$ select public.editar_retiro((select id from ids where nombre = 'Aporte Nequi'), 1000, '2026-12-05', null) $$,
  'P0002', 'retiro.no_existe', 'un aporte no se edita como retiro');
select throws_ok(
  $$ select public.editar_retiro((select id from public.movimientos_bolsa where enlace_id = (select id from ids where nombre = 'Retiro')),
       1000, '2026-12-05', null) $$,
  'P0002', 'retiro.no_existe', 'la entrada en la bolsa no se edita: se edita el retiro');

-- ---------------------------------------------------------------- eliminar aporte (S16, S17)
select lives_ok(
  $$ select public.eliminar_aporte((select id from ids where nombre = 'Aporte Nequi')) $$,
  'eliminar un aporte desde Nequi');
select is((select count(*)::int from public.movimientos_bolsa
            where id = (select id from ids where nombre = 'Aporte Nequi')
               or enlace_id = (select id from ids where nombre = 'Aporte Nequi')),
  0, 'se borran la entrada en la meta y la salida de Nequi');
select results_eq(
  $$ select (select saldo from saldo where nombre = 'Viaje'), (select saldo from saldo where nombre = 'Nequi') $$,
  $$ values (80000::bigint, 0::bigint) $$,
  'la meta y Nequi vuelven a como estaban');
select throws_ok(
  $$ select public.eliminar_aporte((select id from ids where nombre = 'Aporte Débito')) $$,
  'P0001', 'aporte.meta_negativa', 'no se elimina un aporte si la meta quedaría en negativo');
select throws_ok(
  $$ select public.eliminar_aporte((select id from ids where nombre = 'Retiro')) $$,
  'P0002', 'aporte.no_existe', 'un retiro no se elimina como aporte');

-- ---------------------------------------------------------------- eliminar retiro (S15)
select lives_ok(
  $$ select public.eliminar_retiro((select id from ids where nombre = 'Retiro')) $$,
  'eliminar el retiro');
select is((select count(*)::int from public.movimientos_bolsa where tipo = 'retiro'), 0,
  'se borran la salida de la meta y la entrada en Efectivo');
select results_eq(
  $$ select (select saldo from saldo where nombre = 'Viaje'), (select saldo from saldo where nombre = 'Efectivo') $$,
  $$ values (200000::bigint, 0::bigint) $$,
  'el dinero vuelve a la meta');
select throws_ok(
  $$ select public.eliminar_retiro((select id from ids where nombre = 'Retiro')) $$,
  'P0002', 'retiro.no_existe', 'un retiro eliminado ya no existe');

-- Eliminar un aporte que afecta el presupuesto devuelve el disponible.
select is((select disponible from public.disponible_periodo), 800000::bigint, 'el aporte de Débito baja el disponible');
select lives_ok(
  $$ select public.eliminar_aporte((select id from ids where nombre = 'Aporte Débito')) $$,
  'ahora sí se elimina el aporte de Débito');
select is((select disponible from public.disponible_periodo), 1000000::bigint, 'el disponible vuelve');

-- Un aporte de una regla queda omitido: no vuelve a generarse.
reset role;
select is(public.generar_aportes_de('00000000-0000-0000-0000-0000000000a1', '2026-12-01'), 1, 'pendiente del 1-dic');
set local role authenticated;
select throws_ok(
  $$ select public.eliminar_aporte((select id from public.movimientos_bolsa where regla_aporte_id is not null)) $$,
  'P0002', 'aporte.no_existe', 'un pendiente se omite, no se elimina');
select lives_ok(
  $$ select public.confirmar_aporte((select id from public.movimientos_bolsa where regla_aporte_id is not null)) $$,
  'confirmar el pendiente de la regla');
select lives_ok(
  $$ select public.eliminar_aporte((select id from public.movimientos_bolsa where regla_aporte_id is not null)) $$,
  'eliminar el aporte de la regla');
select results_eq(
  $$ select estado from public.movimientos_bolsa where regla_aporte_id is not null $$,
  $$ values ('omitido') $$,
  'el aporte de una regla queda omitido, como si se hubiera omitido al confirmar');
select is((select disponible from public.disponible_periodo), 1000000::bigint, 'el aporte omitido no cuenta');
reset role;
select is(public.generar_aportes_de('00000000-0000-0000-0000-0000000000a1', '2026-12-01'), 0, 'no se vuelve a generar');

-- Permisos.
select ok(has_function_privilege('authenticated', 'public.editar_retiro(uuid, bigint, date, text)', 'execute')
          and has_function_privilege('authenticated', 'public.eliminar_retiro(uuid)', 'execute')
          and has_function_privilege('authenticated', 'public.eliminar_aporte(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.editar_retiro(uuid, bigint, date, text)', 'execute')
          and not has_function_privilege('anon', 'public.eliminar_retiro(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.eliminar_aporte(uuid)', 'execute'),
  'editar_retiro, eliminar_retiro y eliminar_aporte son para authenticated y no para anon');

select * from finish();
rollback;
