-- 3.13 Reportes: reporte_periodo para Inicio y Reportes. Etapa 11, issue #16 (S2, S3, S7, S8 y
-- S9). Diciembre es el período en curso (hoy = 15-dic) y noviembre el anterior. Fechas fijas.
begin;
select plan(27);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');

insert into public.categorias (id, user_id, nombre, icono, color, tipo, padre_id) values
  ('00000000-0000-0000-0001-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Cat A', 'utensils', '#047857', 'gasto', null),
  ('00000000-0000-0000-0001-00000000000b', '00000000-0000-0000-0000-0000000000a1', 'Cat B', 'car', '#4343c8', 'gasto', null),
  ('00000000-0000-0000-0001-00000000000c', '00000000-0000-0000-0000-0000000000a1', 'Cat C', 'house', '#b45309', 'gasto', null),
  ('00000000-0000-0000-0001-00000000000d', '00000000-0000-0000-0000-0000000000a1', 'Cat D', 'zap', '#be185d', 'gasto', null),
  ('00000000-0000-0000-0001-00000000000e', '00000000-0000-0000-0000-0000000000a1', 'Cat E', 'shirt', '#0e7490', 'gasto', null),
  ('00000000-0000-0000-0001-00000000000f', '00000000-0000-0000-0000-0000000000a1', 'Cat F', 'repeat', '#047857', 'gasto', null),
  ('00000000-0000-0000-0001-000000000010', '00000000-0000-0000-0000-0000000000a1', 'Cat G', 'ellipsis', '#4343c8', 'gasto', null);
insert into public.categorias (id, user_id, nombre, icono, color, tipo, padre_id) values
  ('00000000-0000-0000-0001-000000000011', '00000000-0000-0000-0000-0000000000a1', 'Sub A', null, null, 'gasto',
   '00000000-0000-0000-0001-00000000000a'),
  ('00000000-0000-0000-0001-000000000012', '00000000-0000-0000-0000-0000000000a1', 'Deuda prueba', 'landmark', '#4343c8', 'deuda', null);
insert into public.formas_pago (id, user_id, nombre, clase) values
  ('00000000-0000-0000-0002-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Débito prueba', 'medio'),
  ('00000000-0000-0000-0002-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Nequi prueba', 'bolsa');
insert into public.bolsas (id, user_id, nombre, forma_pago_id) values
  ('00000000-0000-0000-0003-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Nequi prueba', '00000000-0000-0000-0002-000000000002');
insert into public.lugares (id, user_id, nombre)
select ('00000000-0000-0000-0005-00000000000' || n)::uuid, '00000000-0000-0000-0000-0000000000a1', 'Lugar ' || n
  from generate_series(1, 6) n;
insert into public.personas (id, user_id, nombre, tipo) values
  ('00000000-0000-0000-0004-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Ana Prueba', 'persona'),
  ('00000000-0000-0000-0004-000000000002', '00000000-0000-0000-0000-0000000000a1', 'Banco Prueba', 'banco');
insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000011', '00000000-0000-0000-0000-0000000000a1', '2026-11-01', '2026-11-30'),
  ('00000000-0000-0000-0009-000000000012', '00000000-0000-0000-0000-0000000000a1', '2026-12-01', '2026-12-31');
insert into public.ingresos (user_id, titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto)
select '00000000-0000-0000-0000-0000000000a1', 'Salario', f.d, 1000000, c.id, true, 1000000
  from (select id from public.categorias where user_id = '00000000-0000-0000-0000-0000000000a1' and tipo = 'ingreso'
           and padre_id is null order by created_at limit 1) c,
       (values ('2026-11-01'::date), ('2026-12-01'::date)) f (d);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- Noviembre: 100.000 el día 10 y 200.000 el día 20.
insert into public.gastos (titulo, fecha, valor, categoria_id, medio_id) values
  ('N1', '2026-11-10', 100000, '00000000-0000-0000-0001-00000000000a', '00000000-0000-0000-0002-000000000001'),
  ('N2', '2026-11-20', 200000, '00000000-0000-0000-0001-00000000000b', '00000000-0000-0000-0002-000000000001');

-- Diciembre: siete categorías (una con subcategoría), seis lugares y uno sin lugar.
insert into public.gastos (titulo, fecha, valor, categoria_id, subcategoria_id, lugar_id, bolsa_id, medio_id) values
  ('A', '2026-12-01', 50000, '00000000-0000-0000-0001-00000000000a', null,
   '00000000-0000-0000-0005-000000000001', '00000000-0000-0000-0003-000000000001', null),
  ('A sub', '2026-12-03', 30000, '00000000-0000-0000-0001-00000000000a', '00000000-0000-0000-0001-000000000011',
   '00000000-0000-0000-0005-000000000001', null, '00000000-0000-0000-0002-000000000001'),
  ('B', '2026-12-03', 70000, '00000000-0000-0000-0001-00000000000b', null,
   '00000000-0000-0000-0005-000000000002', null, '00000000-0000-0000-0002-000000000001'),
  ('C', '2026-12-10', 60000, '00000000-0000-0000-0001-00000000000c', null,
   '00000000-0000-0000-0005-000000000003', null, '00000000-0000-0000-0002-000000000001'),
  ('D', '2026-12-10', 40000, '00000000-0000-0000-0001-00000000000d', null,
   '00000000-0000-0000-0005-000000000004', null, '00000000-0000-0000-0002-000000000001'),
  ('E', '2026-12-10', 30000, '00000000-0000-0000-0001-00000000000e', null,
   '00000000-0000-0000-0005-000000000005', null, '00000000-0000-0000-0002-000000000001'),
  ('F', '2026-12-10', 20000, '00000000-0000-0000-0001-00000000000f', null,
   '00000000-0000-0000-0005-000000000006', null, '00000000-0000-0000-0002-000000000001'),
  ('G', '2026-12-10', 10000, '00000000-0000-0000-0001-000000000010', null,
   null, null, '00000000-0000-0000-0002-000000000001');
-- No cuentan (S2): un pendiente y uno que no afecta el presupuesto.
insert into public.gastos (titulo, fecha, valor, categoria_id, medio_id, estado, afecta_presupuesto) values
  ('Pendiente', '2026-12-04', 50000, '00000000-0000-0000-0001-00000000000a', '00000000-0000-0000-0002-000000000001', 'pendiente', true),
  ('No afecta', '2026-12-04', 25000, '00000000-0000-0000-0001-00000000000b', '00000000-0000-0000-0002-000000000001', 'confirmado', false);

-- Aportes (S3): 40.000 que afecta el día 5 y 30.000 que no afecta el día 6.
create temp table meta (id uuid);
insert into meta select public.crear_meta('Viaje', 'plane', 3000000, '2027-06-30', 0, p_hoy => '2026-12-01');
do $$ begin
  perform public.aportar_meta((select id from meta), 40000, null, '00000000-0000-0000-0002-000000000001', true, '2026-12-05');
  perform public.aportar_meta((select id from meta), 30000, null, '00000000-0000-0000-0002-000000000001', false, '2026-12-06');
end $$;

-- Para cerrar (S7): préstamo con cobro parcial y una deuda de 3 cuotas desde el 5-dic.
insert into public.prestamos (id, persona_id, monto, fecha, fecha_acordada) values
  ('00000000-0000-0000-0010-000000000001', '00000000-0000-0000-0004-000000000001', 100000, '2026-12-02', '2026-12-20');
insert into public.ingresos (titulo, fecha, valor, categoria_id, prestamo_id, suma_presupuesto)
select 'Cobro', '2026-12-08', 30000, id, '00000000-0000-0000-0010-000000000001', false
  from public.categorias where clave_sistema = 'cobro_prestamo';
insert into public.deudas (id, titulo, persona_id, categoria_id, fecha, total_pagar, num_cuotas, valor_cuota, dia_pago, medio_id) values
  ('00000000-0000-0000-0006-000000000001', 'Tarjeta prueba', '00000000-0000-0000-0004-000000000002',
   '00000000-0000-0000-0001-000000000012', '2026-11-20', 300000, 3, 100000, 5, '00000000-0000-0000-0002-000000000001');
do $$ begin perform public.generar_plan_cuotas('00000000-0000-0000-0006-000000000001'); end $$;

create temp table r as
select public.reporte_periodo('00000000-0000-0000-0009-000000000012', '2026-12-15') as j;

-- ---------------------------------------------------------------- totales (S2, S3)
select results_eq(
  $$ select (j->>'presupuesto')::bigint, (j->>'gastos')::bigint, (j->>'aportes')::bigint,
            (j->>'usado')::bigint, (j->>'disponible')::bigint from r $$,
  $$ values (1000000::bigint, 310000::bigint, 40000::bigint, 350000::bigint, 650000::bigint) $$,
  'solo cuentan los gastos confirmados que afectan y los aportes que afectan');
select results_eq($$ select (j->>'dias_total')::int, (j->>'dia_actual')::int from r $$,
  $$ values (31, 15) $$, 'el 15-dic es el día 15 de 31');

-- ---------------------------------------------------------------- categorías (S8)
select results_eq(
  $$ select x->>'nombre', (x->>'total')::bigint, (x->>'cantidad')::int
       from r, jsonb_array_elements(j->'categorias') with ordinality t (x, n) order by n $$,
  $$ values ('Cat A', 80000::bigint, 2), ('Cat B', 70000::bigint, 1), ('Cat C', 60000::bigint, 1),
            ('Cat D', 40000::bigint, 1), ('Cat E', 30000::bigint, 1) $$,
  'las cinco mayores; la subcategoría suma en su categoría');
select results_eq($$ select (j->'otras'->>'cantidad')::int, (j->'otras'->>'total')::bigint from r $$,
  $$ values (2, 30000::bigint) $$, '«Otras» junta las categorías después de la quinta');
select is((select ((select sum((x->>'total')::bigint) from jsonb_array_elements(j->'categorias') x)
                   + (j->'otras'->>'total')::bigint)::bigint from r), 310000::bigint,
  'las categorías más «Otras» suman el total de gastos (sin aportes)');
select is((select j->'categorias'->0->>'color' from r), '#047857', 'cada categoría trae su color');

-- ---------------------------------------------------------------- métodos y lugares (S8)
select results_eq(
  $$ select x->>'nombre', (x->>'total')::bigint
       from r, jsonb_array_elements(j->'metodos') with ordinality t (x, n) order by n $$,
  $$ values ('Débito prueba', 260000::bigint), ('Nequi prueba', 50000::bigint) $$,
  'métodos de pago por origen (bolsa o medio), de mayor a menor');
select results_eq(
  $$ select x->>'nombre', (x->>'cantidad')::int, (x->>'total')::bigint, x->>'categoria'
       from r, jsonb_array_elements(j->'lugares') with ordinality t (x, n) order by n $$,
  $$ values ('Lugar 1', 2, 80000::bigint, 'Cat A'), ('Lugar 2', 1, 70000::bigint, 'Cat B'),
            ('Lugar 3', 1, 60000::bigint, 'Cat C'), ('Lugar 4', 1, 40000::bigint, 'Cat D'),
            ('Lugar 5', 1, 30000::bigint, 'Cat E') $$,
  'los cinco lugares con más gasto; los gastos sin lugar no entran');

-- ---------------------------------------------------------------- serie acumulada (S8)
select is((select jsonb_array_length(j->'serie') from r), 15, 'la serie llega hasta hoy');
select results_eq(
  $$ select (x->>'dia')::int, (x->>'usado')::bigint
       from r, jsonb_array_elements(j->'serie') x where (x->>'dia')::int in (1, 2, 3, 5, 15) order by 1 $$,
  $$ values (1, 50000::bigint), (2, 50000::bigint), (3, 150000::bigint), (5, 190000::bigint), (15, 350000::bigint) $$,
  'usado acumulado sin huecos, con el aporte que afecta; el último día es igual a lo usado');

-- ---------------------------------------------------------------- Excel de Reportes (S10)
select is((select count(*)::int from public.gastos_reporte('00000000-0000-0000-0009-000000000012')), 8,
  'el Excel trae solo los gastos que cuentan (sin el pendiente ni el que no afecta)');
select is((select sum(valor)::bigint from public.gastos_reporte('00000000-0000-0000-0009-000000000012')),
  (select (j->>'gastos')::bigint from r), 'el total del Excel es igual al total de gastos del reporte');
-- En la prueba todo se inserta en la misma transacción (mismo created_at): se compara por fecha.
select results_eq(
  $$ select fecha, titulo, subcategoria_nombre, lugar_nombre, origen_nombre
       from public.gastos_reporte('00000000-0000-0000-0009-000000000012')
      where fecha <= '2026-12-03' order by fecha, titulo $$,
  $$ values ('2026-12-01'::date, 'A', null::text, 'Lugar 1', 'Nequi prueba'),
            ('2026-12-03'::date, 'A sub', 'Sub A', 'Lugar 1', 'Débito prueba'),
            ('2026-12-03'::date, 'B', null::text, 'Lugar 2', 'Débito prueba') $$,
  'filas con subcategoría, lugar y origen');
select ok((select bool_and(fecha >= anterior) from (
    select fecha, lag(fecha, 1, fecha) over () as anterior
      from public.gastos_reporte('00000000-0000-0000-0009-000000000012')) f),
  'filas del más antiguo al más nuevo');

-- ---------------------------------------------------------------- comparación (S8)
select results_eq(
  $$ select (j->'anterior'->>'usado')::bigint, (j->'anterior'->>'usado_al_dia')::bigint,
            (j->'anterior'->>'dias_total')::int, (j->'anterior'->>'presupuesto')::bigint,
            jsonb_array_length(j->'anterior'->'serie') from r $$,
  $$ values (300000::bigint, 100000::bigint, 30, 1000000::bigint, 30) $$,
  'el anterior se compara hasta su mismo día 15 y trae su serie completa');
select is((public.reporte_periodo('00000000-0000-0000-0009-000000000012', '2026-12-31')->'anterior'->>'usado_al_dia')::bigint,
  300000::bigint, 'el día 31, contra un anterior de 30 días, se compara con el anterior completo');
select is(public.reporte_periodo('00000000-0000-0000-0009-000000000011', '2026-11-15')->'anterior', 'null'::jsonb,
  'el primer período no tiene con qué comparar');

-- ---------------------------------------------------------------- para cerrar (S7)
select results_eq(
  $$ select x->>'persona', (x->>'cobrado')::bigint, (x->>'saldo')::bigint, x->>'estado', (x->>'fecha_acordada')::date
       from r, jsonb_array_elements(j->'para_cerrar'->'prestamos') x $$,
  $$ values ('Ana Prueba', 30000::bigint, 70000::bigint, 'parcial', '2026-12-20'::date) $$,
  'préstamos por cobrar con lo cobrado y el saldo');
select results_eq(
  $$ select x->>'titulo', (x->>'numero')::int, (x->>'de')::int, (x->>'fecha')::date, (x->>'valor')::bigint
       from r, jsonb_array_elements(j->'para_cerrar'->'cuotas') x $$,
  $$ values ('Tarjeta prueba', 1, 3, '2026-12-05'::date, 100000::bigint) $$,
  'solo las cuotas sin pagar que vencen hasta el fin del período');

-- ---------------------------------------------------------------- período cerrado o futuro (S4, S7)
select results_eq(
  $$ select (j->>'dia_actual')::int, jsonb_array_length(j->'serie'), (j->>'usado')::bigint, j->'para_cerrar'
       from (select public.reporte_periodo('00000000-0000-0000-0009-000000000011', '2026-12-15') j) x $$,
  $$ values (30, 30, 300000::bigint, 'null'::jsonb) $$,
  'un período pasado se cuenta completo y no muestra «Para cerrar»');
select results_eq(
  $$ select (j->>'dia_actual')::int, jsonb_array_length(j->'serie')
       from (select public.reporte_periodo('00000000-0000-0000-0009-000000000012', '2026-11-20') j) x $$,
  $$ values (0, 0) $$,
  'un período que no ha empezado no tiene días transcurridos');
select is((public.reporte_periodo('00000000-0000-0000-0009-000000000012', '2026-11-20')->'para_cerrar'), 'null'::jsonb,
  'tampoco muestra «Para cerrar»');

-- ---------------------------------------------------------------- vacío, RLS y permisos
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is(public.reporte_periodo('00000000-0000-0000-0009-000000000012', '2026-12-15'), null,
  'otro usuario no ve el reporte de A');
select is((select count(*)::int from public.usado_por_dia('00000000-0000-0000-0009-000000000012')), 0,
  'ni su serie diaria');
select is((select count(*)::int from public.gastos_reporte('00000000-0000-0000-0009-000000000012')), 0,
  'ni sus gastos');
reset role;

insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000021', '00000000-0000-0000-0000-0000000000b2', '2026-12-01', '2026-12-31');
select results_eq(
  $$ select (j->>'usado')::bigint, j->'categorias', j->'metodos', j->'lugares', j->'otras'
       from (select public.reporte_periodo('00000000-0000-0000-0009-000000000021', '2026-12-15') j) x $$,
  $$ values (0::bigint, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'null'::jsonb) $$,
  'sin gastos, listas vacías y usado 0');

select is_empty($$
  select f from unnest(array['public.reporte_periodo(uuid, date)', 'public.usado_por_dia(uuid)',
                             'public.gastos_reporte(uuid)']) f
   where not has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute') $$,
  'las funciones de la Etapa 11 son para authenticated y no para anon');

select * from finish();
rollback;
