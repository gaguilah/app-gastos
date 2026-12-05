-- 3.15 Ahorros: elegir si un aporte pendiente afecta el presupuesto al confirmarlo y corregir un
-- aporte ya confirmado (valor, fecha, nota y casilla). Etapa 9A, issue #35 (S5 a S11). Fechas fijas.
begin;
select plan(37);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');
insert into public.periodos (user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0000-0000000000a1', '2026-11-01', '2026-11-30'),
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-01', '2026-12-31');
insert into public.ingresos (user_id, titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto)
select '00000000-0000-0000-0000-0000000000a1', 'Salario', f.d, 1000000, c.id, true, 1000000
  from (select id from public.categorias where user_id = '00000000-0000-0000-0000-0000000000a1' and tipo = 'ingreso'
           and padre_id is null order by created_at limit 1) c,
       (values ('2026-11-01'::date), ('2026-12-01'::date)) f (d);

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select f.nombre, f.id from public.formas_pago f
 where f.user_id = '00000000-0000-0000-0000-0000000000a1' and f.clase = 'medio';
-- Aportes generados por las reglas, por meta y fecha programada.
create temp view pend with (security_invoker = true) as
select m.nombre, mb.fecha_programada as fecha, mb.id
  from public.movimientos_bolsa mb join ids m on m.id = mb.meta_id
 where mb.regla_aporte_id is not null and mb.sentido = 'entrada';
grant select on pend to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- Viaje: Débito que afecta; Moto: Débito que no afecta; Bici: desde Nequi (nunca afecta).
insert into ids select 'Viaje', public.crear_meta('Viaje', 'plane', 3000000, '2027-11-30', 0,
  100000, 'mensual', 1, null, (select id from ids where nombre = 'Débito'), true, '2026-11-26');
insert into ids select 'Moto', public.crear_meta('Moto', 'bike', 3000000, '2027-11-30', 0,
  30000, 'mensual', 1, null, (select id from ids where nombre = 'Débito'), false, '2026-11-26');
insert into ids select 'Bici', public.crear_meta('Bici', 'bike', 3000000, '2027-11-30', 0,
  50000, 'mensual', 1, (select id from ids where nombre = 'Nequi'), null, false, '2026-11-26');

reset role;
select is(public.generar_aportes_de('00000000-0000-0000-0000-0000000000a1', '2027-03-01'), 12,
  'cuatro pendientes por meta, de diciembre a marzo');
set local role authenticated;

-- ---------------------------------------------------------------- confirmar con la casilla (S5, S6)
select results_eq(
  $$ select estado, afecta_presupuesto from public.confirmar_aporte(
       p_movimiento_id => (select id from pend where nombre = 'Viaje' and fecha = '2026-12-01'),
       p_afecta_presupuesto => false) $$,
  $$ values ('confirmado', false) $$,
  'confirmar desmarcando la casilla deja el aporte sin afectar el presupuesto');
select is((select disponible from public.disponible_periodo where fecha_inicio = '2026-12-01'), 1000000::bigint,
  'el aporte que no afecta no baja el disponible');
select is((select afecta_presupuesto from public.reglas_aporte where meta_id = (select id from ids where nombre = 'Viaje')),
  true, 'sin "en adelante" la regla conserva su casilla');

select is((select afecta_presupuesto from public.confirmar_aporte(
             (select id from pend where nombre = 'Viaje' and fecha = '2027-01-01'))),
  true, 'sin la casilla se usa la de la regla');

select results_eq(
  $$ select valor, afecta_presupuesto from public.confirmar_aporte(
       (select id from pend where nombre = 'Viaje' and fecha = '2027-02-01'), 200000, true, false) $$,
  $$ values (200000::bigint, false) $$,
  'confirmar con otro valor y sin afectar, en adelante');
select results_eq(
  $$ select valor, afecta_presupuesto from public.reglas_aporte where meta_id = (select id from ids where nombre = 'Viaje') $$,
  $$ values (200000::bigint, false) $$,
  '"en adelante" guarda en la regla el valor y la casilla');

select is((select afecta_presupuesto from public.confirmar_aporte(
             (select id from pend where nombre = 'Moto' and fecha = '2026-12-01'), null, false, true)),
  true, 'una regla que no afecta puede afectar esta vez');
select is((select disponible from public.disponible_periodo where fecha_inicio = '2026-12-01'), 970000::bigint,
  'marcar la casilla al confirmar baja el disponible');
select is((select afecta_presupuesto from public.reglas_aporte where meta_id = (select id from ids where nombre = 'Moto')),
  false, 'la regla de Moto no cambia');

select is((select valor from public.confirmar_aporte(
             (select id from pend where nombre = 'Moto' and fecha = '2027-01-01'), null, true, true)),
  30000::bigint, '"en adelante" sin valor nuevo conserva el valor');
select results_eq(
  $$ select valor, afecta_presupuesto from public.reglas_aporte where meta_id = (select id from ids where nombre = 'Moto') $$,
  $$ values (30000::bigint, true) $$,
  '"en adelante" sin valor nuevo solo cambia la casilla de la regla');

select throws_ok(
  $$ select public.confirmar_aporte((select id from pend where nombre = 'Bici' and fecha = '2026-12-01'), null, false, true) $$,
  'P0001', 'aporte.afecta_desde_bolsa', 'un aporte desde una bolsa no puede afectar el presupuesto');
select is((select afecta_presupuesto from public.confirmar_aporte(
             (select id from pend where nombre = 'Bici' and fecha = '2026-12-01'), null, false, false)),
  false, 'desde una bolsa se confirma sin afectar');

-- ---------------------------------------------------------------- editar un aporte confirmado (S7 a S11)
select results_eq(
  $$ select valor, fecha, afecta_presupuesto, nota from public.editar_aporte(
       (select id from pend where nombre = 'Viaje' and fecha = '2026-12-01'), 150000, '2026-12-01', true, '  corrección ') $$,
  $$ values (150000::bigint, '2026-12-01'::date, true, 'corrección') $$,
  'editar valor, casilla y nota de un aporte desde Débito');
select results_eq(
  $$ select gastado, aportes_presupuesto, disponible from public.disponible_periodo where fecha_inicio = '2026-12-01' $$,
  $$ values (0::bigint, 180000::bigint, 820000::bigint) $$,
  'marcar la casilla al editar baja el disponible por el valor nuevo');
select is((select saldo from public.saldos_bolsa
            where bolsa_id = (select bolsa_id from public.metas_ahorro where id = (select id from ids where nombre = 'Viaje'))),
  450000::bigint, 'la meta suma el valor nuevo (150.000 + 100.000 de enero + 200.000 de febrero)');

select lives_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Viaje' and fecha = '2026-12-01'),
       150000, '2026-11-30', true, 'corrección') $$,
  'mover el aporte a otro período');
select results_eq(
  $$ select fecha_inicio, aportes_presupuesto from public.disponible_periodo order by fecha_inicio $$,
  $$ values ('2026-11-01'::date, 150000::bigint), ('2026-12-01'::date, 30000::bigint) $$,
  'el aporte cuenta en el período de su fecha nueva');

select lives_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Viaje' and fecha = '2026-12-01'),
       150000, '2026-11-30', false, null) $$,
  'desmarcar la casilla');
select results_eq(
  $$ select afecta_presupuesto, nota from public.movimientos_bolsa where id = (select id from pend where nombre = 'Viaje' and fecha = '2026-12-01') $$,
  $$ values (false, null::text) $$,
  'sin casilla ni nota');
select is((select aportes_presupuesto from public.disponible_periodo where fecha_inicio = '2026-11-01'), 0::bigint,
  'desmarcar la casilla devuelve el disponible');

-- Desde una bolsa: la salida enlazada cambia igual; nunca afecta.
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Bici' and fecha = '2026-12-01'),
       50000, '2026-12-01', true, null) $$,
  'P0001', 'aporte.afecta_desde_bolsa', 'un aporte desde una bolsa no puede marcar la casilla al editarlo');
select lives_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Bici' and fecha = '2026-12-01'),
       80000, '2026-12-02', false, 'ajuste') $$,
  'editar un aporte desde Nequi');
select results_eq(
  $$ select valor, fecha, nota from public.movimientos_bolsa
      where enlace_id = (select id from pend where nombre = 'Bici' and fecha = '2026-12-01') $$,
  $$ values (80000::bigint, '2026-12-02'::date, 'ajuste') $$,
  'la salida de Nequi sigue al aporte');
select results_eq(
  $$ select (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Nequi')),
            (select saldo from public.saldos_bolsa
              where bolsa_id = (select bolsa_id from public.metas_ahorro where id = (select id from ids where nombre = 'Bici'))) $$,
  $$ values (-80000::bigint, 80000::bigint) $$,
  'los saldos de Nequi y de la meta cambian igual');

-- La meta no queda en negativo.
select lives_ok(
  $$ select public.retirar_meta((select id from ids where nombre = 'Bici'), 70000,
       (select id from ids where nombre = 'Efectivo'), 'llantas', '2026-12-03') $$,
  'retirar parte de la meta');
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Bici' and fecha = '2026-12-01'),
       50000, '2026-12-02', false, null) $$,
  'P0001', 'meta.saldo_insuficiente', 'bajar el aporte por debajo de lo retirado no se permite');

-- Lo que no se edita.
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Viaje' and fecha = '2027-03-01'),
       100000, '2027-03-01', true, null) $$,
  'P0002', 'aporte.no_existe', 'un aporte pendiente no se edita (se confirma)');
select throws_ok(
  $$ select public.editar_aporte((select id from public.movimientos_bolsa where tipo = 'retiro' and sentido = 'salida'),
       70000, '2026-12-03', false, null) $$,
  'P0002', 'aporte.no_existe', 'un retiro no se edita como aporte');
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Moto' and fecha = '2026-12-01'),
       0, '2026-12-01', true, null) $$,
  'P0001', 'movimiento.valor_invalido', 'el valor debe ser mayor que 0');
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Moto' and fecha = '2026-12-01'),
       30000, null, true, null) $$,
  'P0001', 'aporte.fecha_invalida', 'la fecha es obligatoria');

select lives_ok(
  $$ select public.eliminar_meta((select id from ids where nombre = 'Moto'), (select id from ids where nombre = 'Efectivo'), '2026-12-04') $$,
  'eliminar Moto pasando lo ahorrado a Efectivo');
select throws_ok(
  $$ select public.editar_aporte((select id from pend where nombre = 'Moto' and fecha = '2026-12-01'),
       40000, '2026-12-01', true, null) $$,
  'P0002', 'meta.no_existe', 'los aportes de una meta eliminada no se editan');

-- La vista de movimientos trae el medio y la casilla para el diálogo.
select results_eq(
  $$ select medio_id, afecta_presupuesto from public.movimientos_de_bolsa
      where id = (select id from pend where nombre = 'Viaje' and fecha = '2027-01-01') $$,
  $$ values ((select id from ids where nombre = 'Débito'), true) $$,
  'movimientos_de_bolsa trae el medio y la casilla del aporte');

-- Otro usuario no ve el aporte.
insert into ids select 'Aporte Viaje', id from pend where nombre = 'Viaje' and fecha = '2026-12-01';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok(
  $$ select public.editar_aporte((select id from ids where nombre = 'Aporte Viaje'), 1000, '2026-12-01', false, null) $$,
  'P0002', 'aporte.no_existe', 'el aporte de otro usuario no existe para quien llama');

-- Permisos.
reset role;
select ok(has_function_privilege('authenticated', 'public.editar_aporte(uuid, bigint, date, boolean, text)', 'execute')
          and not has_function_privilege('anon', 'public.editar_aporte(uuid, bigint, date, boolean, text)', 'execute')
          and has_function_privilege('authenticated', 'public.confirmar_aporte(uuid, bigint, boolean, boolean)', 'execute')
          and not has_function_privilege('anon', 'public.confirmar_aporte(uuid, bigint, boolean, boolean)', 'execute'),
  'confirmar_aporte y editar_aporte son para authenticated y no para anon');

select * from finish();
rollback;
