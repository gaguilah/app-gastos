-- Etapa 9 (issue #14): préstamos que hago y deudas desde la app, sin intereses.
-- Préstamo con su gasto (S1), cobros fuera de las estadísticas (S3), no recuperado (S5), editar (S6)
-- y eliminar (S7); deudas con tarjeta y su categoría (S9, S10), cuotas ya pagadas (S12), dinero
-- recibido (S13), confirmar con otro valor u origen (S15), abonos (S16), replanificar (S17),
-- editar (S18), eliminar (S20), Crédito fuera de los orígenes (S22), cierre (S23) y aislamiento.
-- Hoy = 2026-12-03 salvo donde se indica.
begin;
select plan(98);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select 'fp ' || f.nombre, f.id from public.formas_pago f where f.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select c.nombre, c.id from public.categorias c
 where c.user_id = '00000000-0000-0000-0000-0000000000a1' and c.nombre in ('Hogar', 'Salario');
insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000012', '00000000-0000-0000-0000-0000000000a1', '2026-12-01', '2026-12-31');

create temp view saldo as
select (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Efectivo')) as efectivo,
       (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Nequi')) as nequi,
       (select disponible from public.disponible_periodo where periodo_id = '00000000-0000-0000-0009-000000000012') as dic;
grant select on saldo to authenticated;

-- Cuotas de una deuda por nombre en ids: número, fecha, valor y si está pagada.
create temp view cuotas as
select i.nombre as deuda, c.numero, c.fecha, c.valor, c.pagada_at is not null as pagada
  from public.cuotas_deuda c join ids i on i.id = c.deuda_id;
grant select on cuotas to authenticated;

-- B recibe «Crédito» con su clave al crearse (S22).
select is((select count(*)::int from public.formas_pago
            where user_id = '00000000-0000-0000-0000-0000000000b2' and clave_sistema = 'credito'), 1,
  'un usuario nuevo recibe la forma de pago Crédito con su clave');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into public.ingresos (titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto) values
  ('Salario', '2026-12-01', 1000000, (select id from ids where nombre = 'Salario'), true, 1000000);
insert into public.movimientos_bolsa (bolsa_id, tipo, sentido, fecha, valor)
values ((select id from ids where nombre = 'Efectivo'), 'saldo_inicial', 'entrada', '2026-12-01', 100000);

-- ---------------------------------------------------------------- préstamos (S1)
select lives_ok($$
  insert into ids select 'p andres', public.guardar_prestamo(p_valor => 80000, p_fecha => '2026-12-02',
    p_persona_nombre => 'Andrés', p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
    p_fecha_acordada => '2026-12-20', p_nota => 'Para el bus', p_hoy => '2026-12-03') $$,
  'registrar un préstamo a una persona nueva');
select results_eq($$ select g.categoria_nombre, g.valor, g.estado, g.afecta_presupuesto from public.gastos g
                      where g.prestamo_id = (select id from ids where nombre = 'p andres') $$,
  $$ values ('Préstamo realizado', 80000::bigint, 'confirmado', true) $$,
  'el préstamo crea su gasto confirmado de categoría Préstamo realizado');
select results_eq($$ select efectivo, dic from saldo $$, $$ values (20000::bigint, 920000::bigint) $$,
  'prestar descuenta del origen y del presupuesto');
select results_eq($$ select persona_nombre, estado, saldo, origen_nombre, fecha_acordada from public.prestamos_lista $$,
  $$ values ('Andrés', 'pendiente', 80000::bigint, 'Efectivo', '2026-12-20'::date) $$,
  'la lista muestra persona, estado, saldo, origen y fecha acordada');
select is((select tipo from public.personas where nombre = 'Andrés'), 'persona', 'la persona escrita se crea de tipo persona');

select throws_ok($$ select public.guardar_prestamo(p_valor => 1000, p_fecha => '2026-12-04',
  p_persona_nombre => 'Andrés', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.fecha_invalida', 'la fecha del préstamo no puede ser futura');
select throws_ok($$ select public.guardar_prestamo(p_valor => 1000, p_fecha => '2026-12-02',
  p_persona_nombre => 'Andrés', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_fecha_acordada => '2026-12-01', p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.fecha_acordada_invalida', 'la fecha acordada no puede ser anterior al préstamo');
select throws_ok($$ select public.guardar_prestamo(p_valor => 0, p_fecha => '2026-12-02',
  p_persona_nombre => 'Andrés', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.valor_invalido', 'el valor debe ser mayor que cero');
select throws_ok($$ select public.guardar_prestamo(p_valor => 1000, p_fecha => '2026-12-02',
  p_persona_nombre => 'Andrés', p_medio_id => (select id from ids where nombre = 'fp Crédito'), p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.origen_invalido', 'Crédito no es origen de un préstamo');
select throws_ok($$ select public.guardar_prestamo(p_valor => 1000, p_fecha => '2026-12-02',
  p_persona_nombre => '  ', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.persona_vacia', 'la persona es obligatoria');

-- ---------------------------------------------------------------- cobros (S3)
select lives_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 30000, '2026-12-03',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03') $$, 'registrar un pago parcial a Nequi que suma');
select results_eq($$ select estado, cobrado, saldo from public.prestamos_lista $$,
  $$ values ('parcial', 30000::bigint, 50000::bigint) $$, 'el préstamo queda parcial con saldo 50.000');
select results_eq($$ select nequi, dic from saldo $$, $$ values (30000::bigint, 950000::bigint) $$,
  'el pago entra a Nequi y suma al presupuesto');
select results_eq($$ select categoria_nombre, cuenta_estadisticas from public.ingresos where prestamo_id is not null $$,
  $$ values ('Cobro de préstamo', false) $$, 'el cobro es Cobro de préstamo y no cuenta en las estadísticas');
select throws_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 60000, '2026-12-03',
  null, true, '2026-12-03') $$, 'P0001', 'prestamo.pago_excede_saldo', 'un pago mayor que el saldo se rechaza');
select throws_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 1000, '2026-12-01',
  null, true, '2026-12-03') $$, 'P0001', 'prestamo.fecha_pago_invalida', 'un pago anterior al préstamo se rechaza');
select lives_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 10000, '2026-12-03',
  null, false, '2026-12-03') $$, 'registrar un pago sin bolsa que no suma');
select results_eq($$ select nequi, dic from saldo $$, $$ values (30000::bigint, 950000::bigint) $$,
  'un pago que no suma no cambia el disponible');

-- ---------------------------------------------------------------- editar (S6)
select throws_ok($$ select public.guardar_prestamo(p_valor => 30000, p_fecha => '2026-12-02',
  p_persona_id => (select persona_id from public.prestamos_lista), p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
  p_id => (select id from ids where nombre = 'p andres'), p_hoy => '2026-12-03') $$,
  'P0001', 'prestamo.monto_menor_cobrado', 'el valor no puede quedar por debajo de lo cobrado');
select lives_ok($$ select public.guardar_prestamo(p_valor => 100000, p_fecha => '2026-12-02',
  p_persona_id => (select persona_id from public.prestamos_lista), p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
  p_id => (select id from ids where nombre = 'p andres'), p_hoy => '2026-12-03') $$, 'editar el valor del préstamo');
select results_eq($$ select efectivo, (select saldo from public.prestamos_lista), (select nota from public.prestamos_lista) from saldo $$,
  $$ values (0::bigint, 60000::bigint, null::text) $$, 'editar corrige el gasto, la bolsa y el saldo');

-- ---------------------------------------------------------------- no recuperado (S5)
select lives_ok($$ select public.marcar_no_recuperado((select id from ids where nombre = 'p andres')) $$, 'marcar como no recuperado');
select results_eq($$ select l.estado, s.efectivo, s.dic from public.prestamos_lista l, saldo s $$,
  $$ values ('no_recuperado', 0::bigint, 930000::bigint) $$, 'no recuperado solo cambia el estado');
select throws_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 1000, '2026-12-03',
  null, true, '2026-12-03') $$, 'P0001', 'prestamo.no_recuperado', 'un préstamo no recuperado no admite pagos');
select lives_ok($$ select public.marcar_no_recuperado((select id from ids where nombre = 'p andres'), false) $$, 'deshacer no recuperado');
select is((select estado from public.prestamos_lista), 'parcial', 'al deshacerlo vuelve a parcial');
select lives_ok($$ select public.registrar_cobro((select id from ids where nombre = 'p andres'), 60000, '2026-12-03',
  (select id from ids where nombre = 'Nequi'), true, '2026-12-03') $$, 'pagar el saldo completo');
select is((select estado from public.prestamos_lista), 'pagado', 'con el saldo cobrado queda pagado');
select throws_ok($$ select public.marcar_no_recuperado((select id from ids where nombre = 'p andres')) $$,
  'P0001', 'prestamo.ya_pagado', 'un préstamo pagado no se marca como no recuperado');

-- ---------------------------------------------------------------- eliminar (S7)
select lives_ok($$ select public.eliminar_prestamo((select id from ids where nombre = 'p andres')) $$, 'eliminar el préstamo');
select results_eq(
  $$ select (select count(*)::int from public.gastos where titulo = 'Andrés'), (select count(*)::int from public.ingresos where titulo = 'Andrés'),
            s.efectivo, s.nequi, s.dic from saldo s $$,
  $$ values (0, 0, 100000::bigint, 0::bigint, 1000000::bigint) $$,
  'se borran el préstamo, su gasto y sus cobros; bolsas y disponible vuelven a como estaban');
select is((select count(*)::int from public.personas where nombre = 'Andrés'), 1, 'la persona se conserva');

-- ---------------------------------------------------------------- tarjetas y deudas (S9, S10)
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Portátil', '2026-11-25', 1200000, 12, 100000, 18,
  p_persona_nombre => 'Visa 4321', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'persona.digitos_tarjeta', 'el nombre de una tarjeta no admite 4 dígitos seguidos');
select throws_ok($$ insert into public.personas (nombre, tipo) values ('Master 1234', 'tarjeta') $$,
  '23514', null, 'ni siquiera directo en la tabla');
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Portátil 2026', '2026-11-25', 1200000, 12, 100000, 18,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.digitos', 'el título de una deuda no admite 4 dígitos seguidos');
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Portátil', '2026-11-25', 1200000, 12, 100000, 18,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Crédito'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.origen_invalido', 'las cuotas no se pagan con Crédito');
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Portátil', '2026-11-25', 1200000, 12, 200000, 18,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.cuotas_exceden_total', 'las cuotas no pueden pasar del total');
select throws_ok($$ select public.guardar_deuda('tarjeta', 'Portátil', '2026-11-25', 1200000, 12, 100000, 18,
  p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_recibido_valor => 1200000, p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.recibido_tarjeta', 'una compra con tarjeta no registra dinero recibido');

select lives_ok($$
  insert into ids select 'd visa', public.guardar_deuda('tarjeta', 'Portátil', '2026-11-25', 1200000, 12, 100000, 18,
    p_persona_nombre => 'Visa', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'registrar una compra con tarjeta a 12 cuotas');
select results_eq($$ select c.nombre, c.tipo, c.icono from public.deudas d join public.categorias c on c.id = d.categoria_id
                      where d.id = (select id from ids where nombre = 'd visa') $$,
  $$ values ('Compra Tarjeta de Crédito Visa', 'deuda', 'credit-card') $$,
  'la tarjeta tiene su propia categoría de deuda y la deuda la usa');
select results_eq($$ select count(*)::int, min(fecha), max(fecha), sum(valor)::bigint from cuotas where deuda = 'd visa' $$,
  $$ values (12, '2026-12-18'::date, '2027-11-18'::date, 1200000::bigint) $$,
  'el plan: 12 cuotas desde el primer día 18 después de la compra');
select results_eq($$ select tipo, persona_nombre, titulo, saldo, estado, por_confirmar from public.deudas_lista
                      where id = (select id from ids where nombre = 'd visa') $$,
  $$ values ('tarjeta', 'Visa', 'Portátil', 1200000::bigint, 'activa', 0) $$,
  'la lista muestra tipo, entidad, título, saldo y estado');
select is((select count(*)::int from public.gastos where cuota_id is not null), 0, 'sin cuotas que ya hayan llegado no hay pendientes');

-- ---------------------------------------------------------------- confirmar cuota (S14, S15)
select is(public.generar_cuotas_deuda((select id from ids where nombre = 'd visa'), '2026-12-18'), 1, 'llega la cuota del 18');
select results_eq($$ select dic, (select por_confirmar from public.deudas_lista where id = (select id from ids where nombre = 'd visa')) from saldo $$,
  $$ values (1000000::bigint, 1) $$, 'la cuota pendiente no descuenta y la deuda tiene una por confirmar');
select results_eq($$ select titulo, numero, num_cuotas, persona_nombre, origen_nombre from public.cuotas_por_confirmar() $$,
  $$ values ('Portátil', 1, 12, 'Visa', 'Débito') $$, 'cuotas_por_confirmar lista la cuota con su deuda');
select throws_ok($$ select public.omitir_gasto_pendiente((select id from public.cuotas_por_confirmar())) $$,
  'P0001', 'pendiente.no_omitible', 'una cuota no se omite');
select throws_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar()), 2000000) $$,
  'P0001', 'deuda.pago_excede_saldo', 'no se paga más que el saldo');
select lives_ok($$ select public.confirmar_cuota((select id from public.cuotas_por_confirmar()), 150000,
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-18') $$,
  'confirmar la cuota con 150.000 desde Efectivo');
select results_eq($$ select efectivo, dic from saldo $$, $$ values (-50000::bigint, 850000::bigint) $$,
  'la cuota confirmada descuenta de la bolsa elegida y del presupuesto');
select is((select medio_id from public.deudas where id = (select id from ids where nombre = 'd visa')),
  (select id from ids where nombre = 'fp Débito'), 'la deuda sigue con su origen');
select results_eq($$ select count(*)::int, min(fecha), sum(valor)::bigint,
                            (select valor from cuotas where deuda = 'd visa' and not pagada order by numero desc limit 1)
                       from cuotas where deuda = 'd visa' and not pagada $$,
  $$ values (11, '2027-01-18'::date, 1050000::bigint, 50000::bigint) $$,
  'al pagar más, quedan 11 cuotas (10 de 100.000 y la última de 50.000) y el total cuadra');
select results_eq($$ select saldo, cuotas_pagadas, num_cuotas from public.deudas_lista where id = (select id from ids where nombre = 'd visa') $$,
  $$ values (1050000::bigint, 1, 12) $$, 'saldo 1.050.000, una pagada de 12');

-- ---------------------------------------------------------------- crédito en curso y abonos (S12, S16)
select lives_ok($$
  insert into ids select 'd banco', public.guardar_deuda('credito', 'Libre inversión', '2026-09-15', 1200000, 12, 100000, 10,
    p_persona_nombre => 'Banco Uno', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'registrar un crédito que ya va en curso');
select results_eq($$ select numero, fecha from cuotas where deuda = 'd banco' and pagada order by numero $$,
  $$ values (1, '2026-10-10'::date), (2, '2026-11-10'::date) $$,
  'por defecto quedan pagadas las cuotas anteriores al período en curso');
select results_eq($$ select saldo, (select count(*)::int from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
                                      where c.deuda_id = (select id from ids where nombre = 'd banco'))
                       from public.deudas_lista where id = (select id from ids where nombre = 'd banco') $$,
  $$ values (1000000::bigint, 0) $$, 'su saldo las descuenta y no crean gastos ni pendientes');
select is((select tipo from public.personas where nombre = 'Banco Uno'), 'banco', 'la entidad de un crédito es de tipo banco');

select lives_ok($$
  insert into ids select 'd banco2', public.guardar_deuda('credito', 'Vehículo', '2026-09-15', 1200000, 12, 100000, 10,
    p_persona_id => (select id from public.personas where nombre = 'Banco Uno'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_afecta_presupuesto => false, p_hoy => '2026-12-03') $$, 'otro crédito igual con la misma entidad, que no afecta el presupuesto');

select throws_ok($$ select public.registrar_abono((select id from ids where nombre = 'd banco'), 1000001, '2026-12-03', 'plazo',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$,
  'P0001', 'deuda.abono_excede_saldo', 'un abono mayor que el saldo se rechaza');
select throws_ok($$ select public.registrar_abono((select id from ids where nombre = 'd banco'), 1000, '2026-12-03', 'otro',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$,
  'P0001', 'deuda.modo_invalido', 'el abono reduce el plazo o la cuota');
select lives_ok($$ select public.registrar_abono((select id from ids where nombre = 'd banco'), 300000, '2026-12-03', 'plazo',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$, 'abono de 300.000 reduciendo el plazo');
select results_eq($$ select count(*)::int, min(fecha), max(fecha), sum(valor)::bigint from cuotas where deuda = 'd banco' and not pagada $$,
  $$ values (7, '2026-12-10'::date, '2027-06-10'::date, 700000::bigint) $$,
  'reducir el plazo deja 7 cuotas de 100.000');
select results_eq($$ select g.valor, g.estado, g.afecta_presupuesto, g.categoria_nombre from public.gastos g where g.abono_id is not null $$,
  $$ values (300000::bigint, 'confirmado', true, 'Pago de préstamos') $$, 'el abono genera su gasto confirmado con la categoría de la deuda');
select results_eq($$ select efectivo, dic from saldo $$, $$ values (-350000::bigint, 550000::bigint) $$,
  'el abono descuenta de la bolsa y del presupuesto');
select throws_ok($$ select public.gasto_editable((select id from public.gastos where abono_id is not null)) $$,
  'P0001', 'gasto.de_otro_modulo', 'el gasto del abono solo se cambia desde Deudas');

select lives_ok($$ select public.registrar_abono((select id from ids where nombre = 'd banco2'), 300000, '2026-12-03', 'cuota',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$, 'abono de 300.000 reduciendo la cuota');
select results_eq($$ select count(*)::int, min(valor), max(valor), max(fecha) from cuotas where deuda = 'd banco2' and not pagada $$,
  $$ values (10, 70000::bigint, 70000::bigint, '2027-09-10'::date) $$, 'reducir la cuota deja 10 cuotas de 70.000');
select is((select valor_cuota from public.deudas where id = (select id from ids where nombre = 'd banco2')), 70000::bigint,
  'y la deuda pasa a cuota de 70.000');

select lives_ok($$ select public.registrar_abono((select id from ids where nombre = 'd banco2'), 700000, '2026-12-03', 'plazo',
  (select id from ids where nombre = 'Efectivo'), null, null, '2026-12-03') $$, 'abonar todo el saldo');
select results_eq($$ select saldo, estado, (select count(*)::int from cuotas where deuda = 'd banco2' and not pagada)
                       from public.deudas_lista where id = (select id from ids where nombre = 'd banco2') $$,
  $$ values (0::bigint, 'pagada', 0) $$, 'con el saldo abonado la deuda queda pagada y sin cuotas');

-- ---------------------------------------------------------------- persona, no afecta, recibido (S11, S13)
select lives_ok($$
  insert into ids select 'd mama', public.guardar_deuda('persona', 'Préstamo de mamá', '2026-11-15', 300000, 3, 100000, 1,
    p_persona_nombre => 'Mamá', p_bolsa_id => (select id from ids where nombre = 'Nequi'), p_afecta_presupuesto => false,
    p_cuotas_pagadas => 0, p_recibido_valor => 300000, p_recibido_bolsa_id => (select id from ids where nombre = 'Nequi'),
    p_hoy => '2026-12-03') $$, 'registrar un préstamo de una persona con el dinero recibido');
select results_eq($$ select categoria_nombre, cuenta_estadisticas, suma_presupuesto, valor from public.ingresos
                      where deuda_id = (select id from ids where nombre = 'd mama') $$,
  $$ values ('Ingreso por préstamo', false, false, 300000::bigint) $$,
  'el dinero recibido es Ingreso por préstamo, fuera de las estadísticas y sin sumar');
select results_eq($$ select nequi, dic from saldo $$, $$ values (300000::bigint, 550000::bigint) $$,
  'el dinero recibido entra a Nequi sin cambiar el disponible');
select results_eq($$ select g.fecha, g.estado, g.afecta_presupuesto from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
                      where c.deuda_id = (select id from ids where nombre = 'd mama') $$,
  $$ values ('2026-12-01'::date, 'pendiente', false) $$, 'la cuota del 1 de diciembre se crea al guardar');
select lives_ok($$ select public.confirmar_gasto_pendiente(g.id) from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
                    where c.deuda_id = (select id from ids where nombre = 'd mama') $$,
  'confirmar la cuota desde Gastos');
select results_eq($$ select nequi, dic from saldo $$, $$ values (200000::bigint, 550000::bigint) $$,
  'una cuota que no afecta el presupuesto baja la bolsa y no el disponible');

-- ---------------------------------------------------------------- editar (S18)
select throws_ok($$ select public.guardar_deuda('persona', 'Préstamo de mamá', '2026-11-15', 50000, 3, 10000, 1,
  p_persona_nombre => 'Mamá', p_bolsa_id => (select id from ids where nombre = 'Nequi'),
  p_id => (select id from ids where nombre = 'd mama'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.total_menor_pagado', 'el total no puede quedar por debajo de lo pagado');
select throws_ok($$ select public.guardar_deuda('persona', 'Préstamo de mamá', '2026-11-15', 300000, 1, 100000, 1,
  p_persona_nombre => 'Mamá', p_bolsa_id => (select id from ids where nombre = 'Nequi'),
  p_id => (select id from ids where nombre = 'd mama'), p_hoy => '2026-12-03') $$,
  'P0001', 'deuda.cuotas_invalidas', 'las cuotas no pueden ser menos que las pagadas más una');
select lives_ok($$ select public.guardar_deuda('persona', 'Préstamo de mamá', '2026-11-15', 300000, 3, 100000, 5,
  p_persona_nombre => 'Mamá', p_bolsa_id => (select id from ids where nombre = 'Nequi'), p_afecta_presupuesto => false,
  p_id => (select id from ids where nombre = 'd mama'), p_hoy => '2026-12-03') $$, 'cambiar el día de pago del 1 al 5');
select results_eq($$ select numero, fecha, valor, pagada from cuotas where deuda = 'd mama' order by numero $$,
  $$ values (1, '2026-12-01'::date, 100000::bigint, true), (2, '2026-12-05'::date, 100000::bigint, false),
            (3, '2027-01-05'::date, 100000::bigint, false) $$,
  'las cuotas sin pagar pasan al día 5 sin duplicar ninguna');

-- ---------------------------------------------------------------- Gastos (S8, S14)
select is(public.generar_cuotas_deuda((select id from ids where nombre = 'd mama'), '2026-12-05'), 1, 'llega la cuota del 5');
select results_eq($$ select titulo, estado, de_otro_modulo, cuota_numero, num_cuotas, entidad_nombre,
                            deuda_id = (select id from ids where nombre = 'd mama')
                       from public.buscar_gastos('2026-12-05', '2026-12-05') $$,
  $$ values ('Préstamo de mamá', 'pendiente', true, 2, 3, 'Mamá', true) $$,
  'Gastos trae la cuota pendiente con su deuda, número y entidad');

-- ---------------------------------------------------------------- eliminar (S20)
select is(public.generar_cuotas_deuda((select id from ids where nombre = 'd visa'), '2027-01-18'), 1, 'llega la segunda cuota de la tarjeta');
select lives_ok($$ select public.eliminar_deuda((select id from ids where nombre = 'd visa')) $$, 'eliminar la deuda de la tarjeta');
select results_eq($$ select (select count(*)::int from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
                              where c.deuda_id = (select id from ids where nombre = 'd visa')),
                            (select count(*)::int from cuotas where deuda = 'd visa'),
                            (select eliminada_at is not null from public.deudas where id = (select id from ids where nombre = 'd visa')),
                            (select count(*)::int from public.deudas_lista where id = (select id from ids where nombre = 'd visa')) $$,
  $$ values (1, 1, true, 0) $$,
  'la cuota confirmada sigue como gasto, las demás se borran y la deuda queda eliminada fuera de la lista');
select is(public.generar_cuotas_deuda((select id from ids where nombre = 'd visa'), '2027-12-31'), 0, 'una deuda eliminada no genera');
select lives_ok($$
  insert into ids select 'd nueva', public.guardar_deuda('credito', 'Celular', '2026-12-03', 600000, 6, 100000, 20,
    p_persona_nombre => 'Banco Uno', p_medio_id => (select id from ids where nombre = 'fp Débito'), p_hoy => '2026-12-03') $$,
  'una deuda nueva sin pagos');
select lives_ok($$ select public.eliminar_deuda((select id from ids where nombre = 'd nueva')) $$, 'eliminarla');
select is((select count(*)::int from public.deudas where id = (select id from ids where nombre = 'd nueva')), 0,
  'sin historial, la deuda se borra');

-- ---------------------------------------------------------------- Crédito (S22)
update public.formas_pago set nombre = 'Tarjeta' where id = (select id from ids where nombre = 'fp Crédito');
select throws_ok($$ select public.guardar_gasto('Almuerzo', '2026-12-03', 20000, (select id from ids where nombre = 'Hogar'),
  p_medio_id => (select id from ids where nombre = 'fp Crédito')) $$,
  'P0001', 'gasto.origen_invalido', 'Crédito renombrado sigue sin ser origen de un gasto');
select throws_ok($$ select public.guardar_regla(p_titulo => 'Netflix', p_valor => 20000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Crédito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-12-03', p_hoy => '2026-12-03') $$,
  'P0001', 'regla.origen_invalido', 'ni de una regla periódica');

-- ---------------------------------------------------------------- cierre (S23)
insert into public.prestamos (persona_id, monto, fecha)
values ((select id from public.personas where nombre = 'Andrés'), 50000, '2026-12-03');
select results_eq(
  $$ select r->'prestamos_detalle', r->'cuotas_detalle'->0->>'titulo', (r->'cuotas_detalle'->0->>'restantes')::int,
            (r->'cuotas_detalle'->0->>'valor')::bigint
       from public.resumen_completo('00000000-0000-0000-0009-000000000012') r $$,
  $$ values ('[{"persona": "Andrés", "saldo": 50000}]'::jsonb, 'Préstamo de mamá', 2, 100000::bigint) $$,
  'el resumen del cierre detalla los préstamos por cobrar y las deudas con cuotas pendientes');

-- ---------------------------------------------------------------- aislamiento
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select results_eq($$ select (select count(*)::int from public.prestamos_lista), (select count(*)::int from public.deudas_lista),
                            (select count(*)::int from public.cuotas_por_confirmar()) $$,
  $$ values (0, 0, 0) $$, 'B no ve préstamos, deudas ni cuotas de A');
select throws_ok($$ select public.registrar_cobro((select id from public.prestamos limit 1), 1000, '2026-12-03', null, true, '2026-12-03') $$,
  'P0002', 'prestamo.no_existe', 'B no registra pagos en préstamos de A');
select throws_ok($$ select public.eliminar_deuda((select id from ids where nombre = 'd mama')) $$,
  'P0002', 'deuda.no_existe', 'B no elimina deudas de A');
select throws_ok($$ select public.registrar_abono((select id from ids where nombre = 'd mama'), 1000, '2026-12-03', 'plazo',
  null, null, null, '2026-12-03') $$, 'P0002', 'deuda.no_existe', 'B no abona a deudas de A');
select throws_ok($$ select public.confirmar_cuota((select id from ids where nombre = 'd mama')) $$,
  'P0002', 'gasto.no_existe', 'B no confirma cuotas de A');

select * from finish();
rollback;
