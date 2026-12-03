-- Etapa 7 (issue #12): guardar, editar y eliminar gastos (guardar_gasto, eliminar_gasto), rangos
-- del filtro de período (rango_filtro) y búsqueda con filtros y totales (buscar_gastos). Fechas fijas.
begin;
select plan(54);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select 'fp ' || f.nombre, f.id from public.formas_pago f where f.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select c.nombre, c.id from public.categorias c
 where c.user_id = '00000000-0000-0000-0000-0000000000a1'
   and c.nombre in ('Alimentación', 'Transporte', 'Salario', 'Préstamo realizado');
insert into public.categorias (id, user_id, nombre, tipo, padre_id) values
  ('00000000-0000-0000-0001-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Mercado', 'gasto',
   (select id from ids where nombre = 'Alimentación'));
insert into ids values ('Mercado', '00000000-0000-0000-0001-000000000001');
insert into public.categorias (id, user_id, nombre, tipo, padre_id) values
  ('00000000-0000-0000-0001-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Gasolina', 'gasto',
   (select id from ids where nombre = 'Transporte'));
insert into public.lugares (id, user_id, nombre, archivado) values
  ('00000000-0000-0000-0002-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Éxito Calle 80', false),
  ('00000000-0000-0000-0002-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Tienda Vieja', true);
insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000009', '00000000-0000-0000-0000-0000000000a1', '2026-09-01', '2026-09-30'),
  ('00000000-0000-0000-0009-000000000010', '00000000-0000-0000-0000-0000000000a1', '2026-10-01', '2026-10-31'),
  ('00000000-0000-0000-0009-000000000011', '00000000-0000-0000-0000-0000000000a1', '2026-11-01', '2026-11-30');
update public.perfiles set dia_inicio = 15 where user_id = '00000000-0000-0000-0000-0000000000b2';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- Presupuesto de noviembre: 1.000.000; de octubre: 500.000. Efectivo arranca con 35.000.
insert into public.ingresos (titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto) values
  ('Salario', '2026-11-01', 1000000, (select id from ids where nombre = 'Salario'), true, 1000000),
  ('Salario', '2026-10-01', 1000000, (select id from ids where nombre = 'Salario'), true, 500000);
insert into public.movimientos_bolsa (bolsa_id, tipo, sentido, fecha, valor)
values ((select id from ids where nombre = 'Efectivo'), 'saldo_inicial', 'entrada', '2026-09-01', 35000);

create temp view saldo as
select (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Efectivo')) as efectivo,
       (select disponible from public.disponible_periodo where periodo_id = '00000000-0000-0000-0009-000000000011') as nov,
       (select disponible from public.disponible_periodo where periodo_id = '00000000-0000-0000-0009-000000000010') as oct;
grant select on saldo to authenticated;

-- ---------------------------------------------------------------- guardar (3.3, 3.4)
select lives_ok($$
  insert into ids select 'g almuerzo', public.guardar_gasto(
    p_titulo => 'Almuerzo', p_fecha => '2026-11-20', p_valor => 20000,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'),
    p_bolsa_id => (select id from ids where nombre = 'Efectivo')) $$,
  'guardar un gasto desde una bolsa');
select results_eq($$ select efectivo, nov from saldo $$, $$ values (15000::bigint, 980000::bigint) $$,
  'el gasto desde Efectivo descuenta de la bolsa y del disponible');

select lives_ok($$
  insert into ids select 'g mercado', public.guardar_gasto(
    p_titulo => 'Mercado quincenal', p_fecha => '2026-11-14', p_valor => 50000,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'),
    p_subcategoria_id => (select id from ids where nombre = 'Mercado'),
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_descripcion => 'Quincena de noviembre',
    p_lugar_nombre => '  éxito   CALLE 80 ') $$,
  'guardar con Débito, subcategoría y un lugar escrito de otra forma');
select results_eq($$ select efectivo, nov from saldo $$, $$ values (15000::bigint, 930000::bigint) $$,
  'el gasto con un medio directo solo baja el disponible');
select is((select lugar_id from public.gastos where id = (select id from ids where nombre = 'g mercado')),
  '00000000-0000-0000-0002-000000000001'::uuid, 'el lugar escrito sin tildes ni mayúsculas usa el existente');
select is((select count(*)::int from public.lugares), 2, 'no se crea un lugar duplicado');

select lives_ok($$
  insert into ids select 'g cafe', public.guardar_gasto(
    p_titulo => 'Café de la mañana', p_fecha => '2026-11-21', p_valor => 8000,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'),
    p_bolsa_id => (select id from ids where nombre = 'Nequi'),
    p_canal_id => (select id from ids where nombre = 'fp Bre-B'),
    p_lugar_nombre => 'Juan Valdez') $$,
  'guardar desde Nequi con el canal Bre-B y un lugar nuevo');
select is((select l.nombre from public.gastos g join public.lugares l on l.id = g.lugar_id
            where g.id = (select id from ids where nombre = 'g cafe')),
  'Juan Valdez', 'el lugar nuevo se crea al guardar');

select lives_ok($$
  insert into ids select 'g tienda', public.guardar_gasto(
    p_titulo => 'Pan', p_fecha => '2026-11-22', p_valor => 5000,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'),
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_lugar_nombre => 'tienda vieja') $$,
  'guardar con el nombre de un lugar archivado');
select is((select archivado from public.lugares where id = '00000000-0000-0000-0002-000000000002'), false,
  'el lugar archivado se reactiva');

select lives_ok($$
  insert into ids select 'g gasolina', public.guardar_gasto(
    p_titulo => 'Gasolina', p_fecha => '2026-11-10', p_valor => 80000,
    p_categoria_id => (select id from ids where nombre = 'Transporte'),
    p_subcategoria_id => '00000000-0000-0000-0001-000000000002',
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_canal_id => (select id from ids where nombre = 'fp Bre-B')) $$,
  'guardar con Débito y Bre-B, sin lugar');

select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'),
  p_bolsa_id => (select id from ids where nombre = 'Efectivo'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.origen_invalido', 'bolsa y medio a la vez se rechaza');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación')) $$,
  'P0001', 'gasto.origen_invalido', 'sin origen se rechaza');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Bre-B')) $$,
  'P0001', 'gasto.origen_invalido', 'un canal no sirve como medio');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Salario'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.categoria_invalida', 'una categoría de ingreso se rechaza');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Préstamo realizado'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.categoria_invalida', 'una categoría de préstamo se rechaza (3.3)');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'),
  p_subcategoria_id => '00000000-0000-0000-0001-000000000002', p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  '23514', null, 'una subcategoría de otra categoría se rechaza');
select throws_ok($$ select public.guardar_gasto(p_titulo => 'x', p_fecha => '2026-11-20', p_valor => 0,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.valor_invalido', 'un valor de 0 se rechaza');
select throws_ok($$ select public.guardar_gasto(p_titulo => '  ', p_fecha => '2026-11-20', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.titulo_vacio', 'un título vacío se rechaza');

-- ---------------------------------------------------------------- editar
select lives_ok($$ select public.guardar_gasto(
    p_id => (select id from ids where nombre = 'g almuerzo'),
    p_titulo => 'Almuerzo', p_fecha => '2026-10-20', p_valor => 30000,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'),
    p_bolsa_id => (select id from ids where nombre = 'Efectivo')) $$,
  'editar valor y fecha (pasa de noviembre a octubre)');
select results_eq($$ select efectivo, nov, oct from saldo $$, $$ values (5000::bigint, 857000::bigint, 470000::bigint) $$,
  'al cambiar de período sube el disponible de noviembre, baja el de octubre y la bolsa se corrige');
select is((select count(*)::int from public.gastos where id = (select id from ids where nombre = 'g almuerzo')), 1,
  'editar no crea otro gasto');

-- Ajuste de saldo (Etapa 3): se ve y se elimina, pero no se edita (S11).
reset role;
insert into public.gastos (id, user_id, titulo, fecha, valor, categoria_id, bolsa_id, es_ajuste, saldo_real) values
  ('00000000-0000-0000-0004-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Ajuste', '2026-11-25', 1000,
   (select id from ids where nombre = 'Alimentación'), (select id from ids where nombre = 'Daviplata'), true, 0);
insert into ids values ('g ajuste', '00000000-0000-0000-0004-000000000002');
insert into public.personas (id, user_id, nombre, tipo) values
  ('00000000-0000-0000-0005-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Pedro', 'persona');
insert into public.prestamos (id, user_id, persona_id, monto, fecha)
values ('00000000-0000-0000-0006-000000000001', '00000000-0000-0000-0000-0000000000a1',
        '00000000-0000-0000-0005-000000000001', 1000, '2026-11-05');
insert into public.gastos (id, user_id, titulo, fecha, valor, categoria_id, medio_id, prestamo_id) values
  ('00000000-0000-0000-0004-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Préstamo', '2026-11-05', 1000,
   (select id from ids where nombre = 'Préstamo realizado'), (select id from ids where nombre = 'fp Débito'),
   '00000000-0000-0000-0006-000000000001');
set local role authenticated;

select throws_ok($$ select public.guardar_gasto(
    p_id => (select id from ids where nombre = 'g ajuste'), p_titulo => 'x', p_fecha => '2026-11-25', p_valor => 1,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_bolsa_id => (select id from ids where nombre = 'Daviplata')) $$,
  'P0001', 'gasto.es_ajuste', 'un ajuste de saldo no se edita');
select throws_ok($$ select public.guardar_gasto(
    p_id => '00000000-0000-0000-0004-000000000001', p_titulo => 'x', p_fecha => '2026-11-05', p_valor => 1,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0001', 'gasto.de_otro_modulo', 'un gasto de un préstamo se edita desde su módulo');
select throws_ok($$ select public.eliminar_gasto('00000000-0000-0000-0004-000000000001') $$,
  'P0001', 'gasto.de_otro_modulo', 'ni se elimina desde Gastos');
select throws_ok($$ select public.guardar_gasto(
    p_id => '00000000-0000-0000-0004-0000000000ff', p_titulo => 'x', p_fecha => '2026-11-05', p_valor => 1,
    p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Débito')) $$,
  'P0002', 'gasto.no_existe', 'editar un gasto que no existe');

-- ---------------------------------------------------------------- eliminar
select lives_ok($$ select public.eliminar_gasto((select id from ids where nombre = 'g almuerzo')) $$, 'eliminar un gasto');
select results_eq($$ select efectivo, oct from saldo $$, $$ values (35000::bigint, 500000::bigint) $$,
  'al eliminar suben la bolsa y el disponible');
select lives_ok($$ select public.eliminar_gasto((select id from ids where nombre = 'g ajuste')) $$,
  'un ajuste de saldo sí se elimina');

-- ---------------------------------------------------------------- gasto atrasado (3.1, Etapa 6A)
reset role;
select public.cerrar_periodo('00000000-0000-0000-0009-000000000010');
set local role authenticated;
select public.destinar_sobrante('00000000-0000-0000-0009-000000000010', 'presupuesto', 500000,
  (select id from ids where nombre = 'Efectivo'), null, '2026-11-02');
select public.guardar_gasto(p_titulo => 'Atrasado', p_fecha => '2026-10-30', p_valor => 50000,
  p_categoria_id => (select id from ids where nombre = 'Alimentación'), p_medio_id => (select id from ids where nombre = 'fp Débito'));
select is(public.advertencia_sobrante('2026-10-30'), true,
  'un gasto atrasado que deja el sobrante negativo se guarda y deja la advertencia');

-- ---------------------------------------------------------------- rango_filtro (S3)
select results_eq($$ select * from public.rango_filtro('este', '2026-11-30') $$,
  $$ values ('2026-11-01'::date, '2026-11-30'::date) $$, 'este período');
select results_eq($$ select * from public.rango_filtro('anterior', '2026-11-30') $$,
  $$ values ('2026-10-01'::date, '2026-10-31'::date) $$, 'el período anterior');
select results_eq($$ select * from public.rango_filtro('ultimos3', '2026-11-30') $$,
  $$ values ('2026-09-01'::date, '2026-11-30'::date) $$, 'los últimos 3 períodos');
select results_eq($$ select * from public.rango_filtro('anio', '2026-11-30') $$,
  $$ values ('2026-01-01'::date, '2026-12-31'::date) $$, 'este año calendario');
select throws_ok($$ select * from public.rango_filtro('otro', '2026-11-30') $$,
  'P0001', 'filtro.periodo_invalido', 'una opción desconocida se rechaza');

-- ---------------------------------------------------------------- buscar_gastos (3.13, S2, S4, S5, S8)
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30') $$,
  $$ values ('Pan'::text), ('Café de la mañana'), ('Mercado quincenal'), ('Gasolina'), ('Préstamo') $$,
  'por defecto: los gastos del rango, de la fecha más reciente a la más antigua');
select results_eq($$ select distinct total_filas, total_valor from public.buscar_gastos('2026-11-01', '2026-11-30', p_limite => 2) $$,
  $$ values (5::bigint, 144000::bigint) $$, 'el conteo y la suma cubren todo lo filtrado, no solo la página');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_limite => 2, p_desplazamiento => 2) $$,
  $$ values ('Mercado quincenal'::text), ('Gasolina') $$, 'la segunda página');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_texto => 'CAFE') $$,
  $$ values ('Café de la mañana'::text) $$, 'buscar sin tildes ni mayúsculas en el título');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_texto => 'exito') $$,
  $$ values ('Mercado quincenal'::text) $$, 'buscar en el nombre del lugar');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_texto => 'quincena de') $$,
  $$ values ('Mercado quincenal'::text) $$, 'buscar en la descripción');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_texto => '50%') $$,
  $$ select null::text where false $$, 'los comodines del texto no se interpretan');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30',
    p_categorias => array[(select id from ids where nombre = 'Alimentación')]) $$,
  $$ values ('Pan'::text), ('Café de la mañana'), ('Mercado quincenal') $$,
  'una categoría trae también sus subcategorías');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30',
    p_categorias => array[(select id from ids where nombre = 'Mercado')]) $$,
  $$ values ('Mercado quincenal'::text) $$, 'una subcategoría trae solo los suyos');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30',
    p_formas => array[(select id from ids where nombre = 'fp Bre-B')]) $$,
  $$ values ('Café de la mañana'::text), ('Gasolina') $$, 'el canal trae los gastos de bolsa y de medio con ese canal');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30',
    p_formas => array[(select id from ids where nombre = 'fp Nequi')]) $$,
  $$ values ('Café de la mañana'::text) $$, 'una bolsa trae los gastos que salieron de ella');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_monto_min => 8000, p_monto_max => 50000) $$,
  $$ values ('Café de la mañana'::text), ('Mercado quincenal') $$, 'el rango de monto incluye los extremos');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30',
    p_categorias => array[(select id from ids where nombre = 'Alimentación')],
    p_lugar => '00000000-0000-0000-0002-000000000001', p_texto => 'mercado') $$,
  $$ values ('Mercado quincenal'::text) $$, 'los filtros combinados se cruzan');
select results_eq($$ select titulo from public.buscar_gastos('2026-11-01', '2026-11-30', p_orden => 'valor') $$,
  $$ values ('Gasolina'::text), ('Mercado quincenal'), ('Café de la mañana'), ('Pan'), ('Préstamo') $$,
  'ordenar por valor, el mayor primero');
select results_eq($$ select lugar_nombre, origen_nombre, canal_nombre, de_otro_modulo
                      from public.buscar_gastos('2026-11-01', '2026-11-30', p_texto => 'cafe') $$,
  $$ values ('Juan Valdez'::text, 'Nequi'::text, 'Bre-B'::text, false) $$,
  'cada fila trae lugar, origen y canal para «lugar · origen · canal»');

-- Pendientes: desde la Etapa 8 (issue #13, S10) aparecen con su estado; los omitidos no.
reset role;
update public.gastos set estado = 'pendiente' where titulo = 'Pan';
set local role authenticated;
select is((select estado from public.buscar_gastos('2026-11-01', '2026-11-30') where titulo = 'Pan'), 'pendiente',
  'un gasto pendiente aparece con su estado (Etapa 8)');

-- ---------------------------------------------------------------- otro usuario (RLS)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is_empty($$ select * from public.buscar_gastos('2026-01-01', '2026-12-31') $$, 'B no ve los gastos de A');
select throws_ok($$ select public.eliminar_gasto((select id from ids where nombre = 'g cafe')) $$,
  'P0002', 'gasto.no_existe', 'B no elimina gastos de A');
select results_eq($$ select * from public.rango_filtro('este', '2026-11-30') $$,
  $$ values ('2026-11-15'::date, '2026-12-14'::date) $$, 'sin períodos guardados usa el día de inicio (15)');

select * from finish();
rollback;
