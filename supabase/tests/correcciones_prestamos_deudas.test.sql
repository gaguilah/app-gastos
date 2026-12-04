-- Etapa 9 · T5b (issue #14): corregir lo registrado en préstamos y deudas.
-- Editar y eliminar un pago recibido (S26), deshacer la última cuota confirmada (S27), eliminar un
-- abono (S28), agregar, editar y eliminar el dinero recibido de una deuda (S29) y aislamiento.
-- Hoy = 2026-12-03 salvo donde se indica.
begin;
select plan(59);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select 'fp ' || f.nombre, f.id from public.formas_pago f where f.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select c.nombre, c.id from public.categorias c
 where c.user_id = '00000000-0000-0000-0000-0000000000a1' and c.nombre = 'Salario';
insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000012', '00000000-0000-0000-0000-0000000000a1', '2026-12-01', '2026-12-31');

create temp view saldo as
select (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Efectivo')) as efectivo,
       (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Nequi')) as nequi,
       (select disponible from public.disponible_periodo where periodo_id = '00000000-0000-0000-0009-000000000012') as dic;
grant select on saldo to authenticated;

create temp view cuotas as
select i.nombre as deuda, c.numero, c.fecha, c.valor, c.pagada_at is not null as pagada
  from public.cuotas_deuda c join ids i on i.id = c.deuda_id;
grant select on cuotas to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into public.ingresos (titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto) values
  ('Salario', '2026-12-01', 1000000, (select id from ids where nombre = 'Salario'), true, 1000000);
insert into public.movimientos_bolsa (bolsa_id, tipo, sentido, fecha, valor)
values ((select id from ids where nombre = 'Efectivo'), 'saldo_inicial', 'entrada', '2026-12-01', 1000000);

-- ---------------------------------------------------------------- pagos de un préstamo (S26)
insert into ids select 'p andres', public.guardar_prestamo(p_valor => 100000, p_fecha => '2026-12-01',
  p_persona_nombre => 'Andrés', p_bolsa_id => (select id from ids where nombre = 'Efectivo'), p_hoy => '2026-12-03');
insert into ids select 'cobro 1', public.registrar_cobro((select id from ids where nombre = 'p andres'), 30000, '2026-12-02',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03');
insert into ids select 'cobro 2', public.registrar_cobro((select id from ids where nombre = 'p andres'), 50000, '2026-12-03',
  null, false, '2026-12-03');
select results_eq($$ select l.saldo, s.nequi, s.dic from public.prestamos_lista l, saldo s $$,
  $$ values (20000::bigint, 30000::bigint, 930000::bigint) $$, 'punto de partida: saldo 20.000, Nequi 30.000');

select throws_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 1'), 50001, '2026-12-02',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03') $$,
  'P0001', 'prestamo.pago_excede_saldo', 'el pago editado no pasa del saldo más lo que ya era');
select throws_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 1'), 30000, '2026-11-30',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03') $$,
  'P0001', 'prestamo.fecha_pago_invalida', 'ni queda antes del préstamo');
select throws_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 1'), 30000, '2026-12-04',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03') $$,
  'P0001', 'prestamo.fecha_pago_invalida', 'ni después de hoy');
select throws_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 1'), 0, '2026-12-02',
  null, true, '2026-12-03') $$, 'P0001', 'prestamo.valor_invalido', 'el valor debe ser mayor que cero');
select throws_ok($$ select public.editar_cobro((select id from public.ingresos where titulo = 'Salario'), 1000, '2026-12-02',
  null, true, '2026-12-03') $$, 'P0002', 'prestamo.pago_no_existe', 'solo se editan pagos de préstamos');

select lives_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 1'), 50000, '2026-12-03',
  (select id from ids where nombre = 'Efectivo'), false, '2026-12-03') $$,
  'editar el pago: 50.000 a Efectivo, que no suma');
select results_eq($$ select l.saldo, l.estado, s.nequi, s.efectivo, s.dic from public.prestamos_lista l, saldo s $$,
  $$ values (0::bigint, 'pagado', 0::bigint, 950000::bigint, 900000::bigint) $$,
  'saldo, estado, bolsas y disponible se recalculan');
select results_eq($$ select valor, fecha, cuenta_estadisticas, categoria_nombre from public.ingresos
                      where id = (select id from ids where nombre = 'cobro 1') $$,
  $$ values (50000::bigint, '2026-12-03'::date, false, 'Cobro de préstamo') $$,
  'sigue siendo un Cobro de préstamo fuera de las estadísticas');

select lives_ok($$ select public.eliminar_cobro((select id from ids where nombre = 'cobro 1')) $$, 'eliminar un pago');
select results_eq($$ select l.saldo, l.estado, l.cobros, s.efectivo from public.prestamos_lista l, saldo s $$,
  $$ values (50000::bigint, 'parcial', 1, 900000::bigint) $$, 'el saldo vuelve a subir y la bolsa baja');
select throws_ok($$ select public.eliminar_cobro((select id from ids where nombre = 'cobro 1')) $$,
  'P0002', 'prestamo.pago_no_existe', 'un pago que ya no existe no se elimina');
select throws_ok($$ select public.eliminar_cobro((select id from public.ingresos where titulo = 'Salario')) $$,
  'P0002', 'prestamo.pago_no_existe', 'eliminar_cobro no borra otros ingresos');

select lives_ok($$ select public.marcar_no_recuperado((select id from ids where nombre = 'p andres')) $$,
  'marcar el préstamo como no recuperado');
select throws_ok($$ select public.editar_cobro((select id from ids where nombre = 'cobro 2'), 50001, '2026-12-03',
  null, false, '2026-12-03') $$, 'P0001', 'prestamo.no_recuperado', 'en un no recuperado un pago no puede subir');
select lives_ok($$ select public.marcar_no_recuperado((select id from ids where nombre = 'p andres'), false) $$,
  'volver a por cobrar');

-- ---------------------------------------------------------------- deshacer una cuota (S27)
insert into ids select 'd visa', public.guardar_deuda('tarjeta', 'Portátil', '2026-10-25', 600000, 6, 100000, 1,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_cuotas_pagadas => 0, p_hoy => '2026-12-03');
select is((select count(*)::int from public.cuotas_por_confirmar()), 2, 'llegan las cuotas del 1 de noviembre y del 1 de diciembre');
select lives_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar() where numero = 1)) $$,
  'confirmar la cuota 1');
insert into ids select 'g cuota 1', g.id from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
 where c.deuda_id = (select id from ids where nombre = 'd visa') and c.numero = 1;
select lives_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar() where numero = 2), 150000,
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$, 'confirmar la cuota 2 con 150.000 desde Efectivo');
insert into ids select 'g cuota 2', g.id from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
 where c.deuda_id = (select id from ids where nombre = 'd visa') and c.numero = 2;
select results_eq($$ select saldo, cuotas_pagadas, num_cuotas from public.deudas_lista where id = (select id from ids where nombre = 'd visa') $$,
  $$ values (350000::bigint, 2, 6) $$, 'punto de partida: dos pagadas y saldo 350.000');
select results_eq($$ select efectivo, dic from saldo $$, $$ values (750000::bigint, 750000::bigint) $$,
  'la cuota 2 salió de Efectivo');

select throws_ok($$ select public.deshacer_cuota((select id from ids where nombre = 'g cuota 1'), '2026-12-03') $$,
  'P0001', 'deuda.no_ultima_cuota', 'solo se deshace la última cuota pagada');
select lives_ok($$ select public.deshacer_cuota((select id from ids where nombre = 'g cuota 2'), '2026-12-03') $$,
  'deshacer la confirmación de la cuota 2');
select results_eq($$ select saldo, cuotas_pagadas, por_confirmar, num_cuotas from public.deudas_lista
                      where id = (select id from ids where nombre = 'd visa') $$,
  $$ values (500000::bigint, 1, 1, 6) $$, 'el saldo vuelve a 500.000 y la cuota queda por confirmar');
select results_eq($$ select numero, fecha, valor from public.cuotas_por_confirmar() $$,
  $$ values (2, '2026-12-01'::date, 100000::bigint) $$, 'con su valor y su fecha del plan');
select results_eq($$ select g.bolsa_id is null, g.medio_id = (select id from ids where nombre = 'fp Débito')
                       from public.gastos g where g.id = (select id from public.cuotas_por_confirmar()) $$,
  $$ values (true, true) $$, 'y con el origen de la deuda, no el que se usó esa vez');
select results_eq($$ select count(*)::int, sum(valor)::bigint, max(fecha) from cuotas where deuda = 'd visa' and not pagada $$,
  $$ values (5, 500000::bigint, '2027-04-01'::date) $$, 'el plan vuelve a 5 cuotas de 100.000');
select results_eq($$ select efectivo, dic from saldo $$, $$ values (900000::bigint, 900000::bigint) $$,
  'Efectivo y el disponible recuperan los 150.000');
select throws_ok($$ select public.deshacer_cuota((select id from public.cuotas_por_confirmar()), '2026-12-03') $$,
  'P0001', 'deuda.cuota_no_confirmada', 'una cuota por confirmar no se deshace');
select lives_ok($$ select public.deshacer_cuota((select id from ids where nombre = 'g cuota 1'), '2026-12-03') $$,
  'ahora la cuota 1 es la última pagada y se puede deshacer');
select results_eq($$ select count(*)::int, sum(valor)::bigint from public.cuotas_por_confirmar() $$,
  $$ values (2, 200000::bigint) $$, 'las dos cuotas vuelven a estar por confirmar');

-- ---------------------------------------------------------------- eliminar un abono (S28)
insert into ids select 'd banco', public.guardar_deuda('credito', 'Libre inversión', '2026-09-15', 1200000, 12, 100000, 10,
  p_persona_nombre => 'Banco Uno', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03');
insert into ids select 'a plazo', public.registrar_abono((select id from ids where nombre = 'd banco'), 300000, '2026-12-03', 'plazo',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03');
select is((select modo from public.abonos_deuda where id = (select id from ids where nombre = 'a plazo')), 'plazo',
  'el abono guarda su modo');
select is((select count(*)::int from cuotas where deuda = 'd banco' and not pagada), 7, 'punto de partida: 7 cuotas tras el abono');
select lives_ok($$ select public.eliminar_abono((select id from ids where nombre = 'a plazo'), '2026-12-03') $$, 'eliminar el abono');
select results_eq($$ select (select saldo from public.deudas_lista where id = (select id from ids where nombre = 'd banco')),
                            (select count(*)::int from cuotas where deuda = 'd banco' and not pagada),
                            (select count(*)::int from public.gastos where abono_id is not null), s.efectivo
                       from saldo s $$,
  $$ values (1000000::bigint, 10, 0, 900000::bigint) $$,
  'se borra su gasto, el saldo vuelve y el plan recupera las 10 cuotas');

insert into ids select 'd banco2', public.guardar_deuda('credito', 'Vehículo', '2026-09-15', 1200000, 12, 100000, 10,
  p_persona_nombre => 'Banco Uno', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03');
insert into ids select 'a cuota', public.registrar_abono((select id from ids where nombre = 'd banco2'), 300000, '2026-12-03', 'cuota',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03');
select lives_ok($$ select public.eliminar_abono((select id from ids where nombre = 'a cuota'), '2026-12-03') $$,
  'eliminar un abono que redujo la cuota');
select results_eq($$ select count(*)::int, min(valor), max(valor) from cuotas where deuda = 'd banco2' and not pagada $$,
  $$ values (10, 100000::bigint, 100000::bigint) $$, 'las 10 cuotas vuelven a 100.000');
select throws_ok($$ select public.eliminar_abono((select id from ids where nombre = 'a cuota'), '2026-12-03') $$,
  'P0002', 'deuda.abono_no_existe', 'un abono que ya no existe no se elimina');

-- ---------------------------------------------------------------- dinero recibido (S29)
select throws_ok($$ select public.guardar_recibido((select id from ids where nombre = 'd visa'), 100000) $$,
  'P0001', 'deuda.recibido_tarjeta', 'una tarjeta no tiene dinero recibido');
select throws_ok($$ select public.guardar_recibido((select id from ids where nombre = 'd banco'), 0) $$,
  'P0001', 'deuda.recibido_invalido', 'el valor recibido debe ser mayor que cero');
select lives_ok($$ insert into ids select 'recibido', public.guardar_recibido((select id from ids where nombre = 'd banco'), 1200000,
  (select id from ids where nombre = 'Nequi'), false) $$, 'agregar el dinero recibido a una deuda que no lo tenía');
select results_eq($$ select titulo, fecha, valor, categoria_nombre, cuenta_estadisticas, suma_presupuesto from public.ingresos
                      where deuda_id = (select id from ids where nombre = 'd banco') $$,
  $$ values ('Libre inversión', '2026-09-15'::date, 1200000::bigint, 'Ingreso por préstamo', false, false) $$,
  'es un Ingreso por préstamo en la fecha de la deuda, fuera de las estadísticas');
select lives_ok($$ select public.guardar_recibido((select id from ids where nombre = 'd banco'), 1000000, null, false) $$,
  'editar el valor y quitar la bolsa');
select results_eq($$ select (select count(*)::int from public.ingresos where deuda_id = (select id from ids where nombre = 'd banco')),
                            (select valor from public.ingresos where id = (select id from ids where nombre = 'recibido')), s.nequi
                       from saldo s $$,
  $$ values (1, 1000000::bigint, 0::bigint) $$, 'se corrige el mismo ingreso, sin duplicarlo');
select lives_ok($$ select public.eliminar_recibido((select id from ids where nombre = 'd banco')) $$, 'eliminar el dinero recibido');
select is((select recibidos from public.deudas_lista where id = (select id from ids where nombre = 'd banco')), 0,
  'la deuda queda sin dinero recibido');
select throws_ok($$ select public.eliminar_recibido((select id from ids where nombre = 'd banco')) $$,
  'P0002', 'deuda.recibido_no_existe', 'sin dinero recibido no hay qué eliminar');

-- ---------------------------------------------------------------- revisión: redondeo, orden y fecha
insert into ids select 'd redondeo', public.guardar_deuda('credito', 'Moto', '2026-10-25', 1000000, 3, 333333, 1,
  p_persona_nombre => 'Banco Dos', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_cuotas_pagadas => 0, p_hoy => '2026-12-03');
select throws_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar()
                    where deuda_id = (select id from ids where nombre = 'd redondeo') and numero = 2)) $$,
  'P0001', 'deuda.cuota_anterior_pendiente', 'las cuotas se confirman en orden');
select lives_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar()
                    where deuda_id = (select id from ids where nombre = 'd redondeo') and numero = 1)) $$,
  'confirmar la cuota 1 de 1.000.000 en 3');
select lives_ok($$ select public.deshacer_cuota(g.id, '2026-12-03') from public.gastos g
                    join public.cuotas_deuda c on c.id = g.cuota_id
                   where c.deuda_id = (select id from ids where nombre = 'd redondeo') and c.numero = 1 $$,
  'deshacerla');
select results_eq($$ select numero, valor from cuotas where deuda = 'd redondeo' order by numero $$,
  $$ values (1, 333333::bigint), (2, 333333::bigint), (3, 333334::bigint) $$,
  'el plan vuelve a 333.333, 333.333 y 333.334, sin una cuota de $1');
select is((select num_cuotas from public.deudas where id = (select id from ids where nombre = 'd redondeo')), 3,
  'y la deuda sigue en 3 cuotas');

select lives_ok($$ select public.guardar_recibido((select id from ids where nombre = 'd banco'), 500000, null, false) $$,
  'volver a registrar el dinero recibido');
select lives_ok($$ select public.guardar_deuda('credito', 'Libre inversión', '2026-09-20', 1200000, 12, 100000, 10,
  p_persona_nombre => 'Banco Uno', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_id => (select id from ids where nombre = 'd banco'), p_hoy => '2026-12-03') $$, 'cambiar la fecha de la deuda');
select is((select fecha from public.ingresos where deuda_id = (select id from ids where nombre = 'd banco')),
  '2026-09-20'::date, 'el dinero recibido sigue la fecha de la deuda');
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Libre inversión', '2026-09-20', 1200000, 12, 100000, 10,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_id => (select id from ids where nombre = 'd banco'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.recibido_tarjeta', 'una deuda con dinero recibido no pasa a ser de tarjeta');

-- ---------------------------------------------------------------- aislamiento
insert into ids select 'g pendiente', id from public.cuotas_por_confirmar() order by numero limit 1;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok($$ select public.eliminar_cobro((select id from ids where nombre = 'cobro 2')) $$,
  'P0002', 'prestamo.pago_no_existe', 'B no elimina pagos de A');
select throws_ok($$ select public.deshacer_cuota((select id from ids where nombre = 'g pendiente'), '2026-12-03') $$,
  'P0002', 'gasto.no_existe', 'B no deshace cuotas de A');
select throws_ok($$ select public.guardar_recibido((select id from ids where nombre = 'd banco'), 1000) $$,
  'P0002', 'deuda.no_existe', 'B no cambia el dinero recibido de A');

select * from finish();
rollback;
