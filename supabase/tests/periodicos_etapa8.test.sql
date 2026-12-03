-- Etapa 8 (issue #13): reglas de gastos periódicos desde la app. Guardar con validaciones y
-- recálculo de la próxima fecha al editar (S5, S6), pendiente creado al guardar (S4), confirmar
-- ajustando solo esta vez o en adelante (S8), omitir (S9), pendientes fuera de los totales (S10),
-- gasto confirmado editable (S11), pausar (S12), eliminar (S13) y aislamiento. Fechas fijas.
begin;
select plan(81);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@prueba.local');

create temp table ids (nombre text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select b.nombre, b.id from public.bolsas b where b.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select 'fp ' || f.nombre, f.id from public.formas_pago f where f.user_id = '00000000-0000-0000-0000-0000000000a1';
insert into ids select c.nombre, c.id from public.categorias c
 where c.user_id = '00000000-0000-0000-0000-0000000000a1' and c.nombre in ('Hogar', 'Salud', 'Salario');
insert into public.periodos (id, user_id, fecha_inicio, fecha_fin) values
  ('00000000-0000-0000-0009-000000000011', '00000000-0000-0000-0000-0000000000a1', '2026-11-01', '2026-11-30');

create temp view saldo as
select (select saldo from public.saldos_bolsa where bolsa_id = (select id from ids where nombre = 'Efectivo')) as efectivo,
       (select disponible from public.disponible_periodo where periodo_id = '00000000-0000-0000-0009-000000000011') as nov;
grant select on saldo to authenticated;

-- Gastos de una regla, por nombre en ids.
create temp view de_regla as
select i.nombre as regla, g.fecha, g.estado, g.valor
  from public.gastos g join ids i on i.id = g.regla_id;
grant select on de_regla to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into public.ingresos (titulo, fecha, valor, categoria_id, es_salario, monto_presupuesto) values
  ('Salario', '2026-11-01', 1000000, (select id from ids where nombre = 'Salario'), true, 1000000);
insert into public.movimientos_bolsa (bolsa_id, tipo, sentido, fecha, valor)
values ((select id from ids where nombre = 'Efectivo'), 'saldo_inicial', 'entrada', '2026-11-01', 100000);

-- ---------------------------------------------------------------- crear (S4, S5)
select throws_ok($$ select public.guardar_regla(p_titulo => 'Viejo', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-10-15', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.inicio_invalido', 'la fecha de inicio no puede ser anterior al período en curso');

select lives_ok($$
  insert into ids select 'r gym', public.guardar_regla(p_titulo => 'Gimnasio', p_valor => 20000,
    p_categoria_id => (select id from ids where nombre = 'Salud'), p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
    p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_lugar_nombre => 'Bodytech', p_hoy => '2026-11-10') $$,
  'crear una regla mensual que empieza hoy');
select results_eq($$ select fecha, estado, valor from de_regla where regla = 'r gym' $$,
  $$ values ('2026-11-10'::date, 'pendiente', 20000::bigint) $$, 'si la primera fecha es hoy, el pendiente se crea al guardar');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  '2026-12-10'::date, 'y la próxima fecha pasa al mes siguiente');
select is((select dia from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  10::smallint, 'sin día, la mensual usa el día de la fecha de inicio');
select is((select l.nombre from public.reglas_periodicas r join public.lugares l on l.id = r.lugar_id
            where r.id = (select id from ids where nombre = 'r gym')), 'Bodytech', 'el lugar escrito se crea al guardar');
select results_eq($$ select efectivo, nov from saldo $$, $$ values (100000::bigint, 1000000::bigint) $$,
  'el pendiente no descuenta de la bolsa ni del disponible');
select results_eq($$ select titulo, fecha, valor, frecuencia, origen_nombre from public.pendientes_por_confirmar() $$,
  $$ values ('Gimnasio', '2026-11-10'::date, 20000::bigint, 'mensual', 'Efectivo') $$,
  'pendientes_por_confirmar lista el pendiente con su regla y su origen');

select lives_ok($$
  insert into ids select 'r clase', public.guardar_regla(p_titulo => 'Clase', p_valor => 40000,
    p_categoria_id => (select id from ids where nombre = 'Salud'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_frecuencia => 'semanal', p_fecha_inicio => '2026-11-16', p_hoy => '2026-11-10') $$,
  'crear una regla semanal que empieza en el futuro');
select is((select count(*)::int from de_regla where regla = 'r clase'), 0, 'una regla futura no crea pendiente');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r clase')),
  '2026-11-16'::date, 'su próxima fecha es la de inicio');
select is((select dia from public.reglas_periodicas where id = (select id from ids where nombre = 'r clase')),
  null::smallint, 'la semanal no guarda día del mes');

select throws_ok($$ select public.guardar_regla(p_titulo => '  ', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.titulo_vacio', 'título vacío se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 0,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.valor_invalido', 'valor cero se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'cada_luna', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.frecuencia_invalida', 'una frecuencia desconocida se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.origen_invalido', 'bolsa y medio a la vez se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Bre-B'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.origen_invalido', 'un canal no sirve como medio');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Salario'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.categoria_invalida', 'una categoría de ingreso se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_fecha_inicio => '2026-11-10', p_repeticiones => 0, p_hoy => '2026-11-10') $$,
  'P0001', 'regla.repeticiones_invalidas', 'cero repeticiones se rechaza');
select throws_ok($$ select public.guardar_regla(p_titulo => 'x', p_valor => 1000,
  p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
  p_frecuencia => 'mensual', p_dia => 32, p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-10') $$,
  'P0001', 'regla.dia_invalido', 'un día fuera de 1 a 31 se rechaza');

-- ---------------------------------------------------------------- confirmar (S8)
select results_eq($$ select estado, valor from public.confirmar_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r gym') and g.fecha = '2026-11-10'), 25000) $$,
  $$ values ('confirmado', 25000::bigint) $$, 'ajustar el valor solo esta vez');
select is((select valor from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  20000::bigint, 'la regla conserva su valor');
select results_eq($$ select efectivo, nov from saldo $$, $$ values (75000::bigint, 975000::bigint) $$,
  'al confirmar descuenta de la bolsa y del disponible');
select is_empty($$ select 1 from public.pendientes_por_confirmar() $$, 'el confirmado sale de los pendientes');
select throws_ok($$ select public.confirmar_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r gym') and g.fecha = '2026-11-10')) $$,
  'P0001', 'pendiente.ya_confirmado', 'no se confirma dos veces');

-- Editar el valor: aplica a lo que se genere después (S6).
select lives_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r gym'), p_titulo => 'Gimnasio',
    p_valor => 30000, p_categoria_id => (select id from ids where nombre = 'Salud'),
    p_bolsa_id => (select id from ids where nombre = 'Efectivo'), p_lugar_id => (select lugar_id from public.reglas_periodicas
      where id = (select id from ids where nombre = 'r gym')),
    p_frecuencia => 'mensual', p_dia => 10, p_fecha_inicio => '2026-11-10', p_hoy => '2026-11-20') $$,
  'editar el valor de la regla');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  '2026-12-10'::date, 'editar sin cambiar la serie no mueve la próxima fecha');

reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2026-12-10') >= 1, true, 'genera diciembre');
set local role authenticated;

select results_eq($$ select fecha, valor from de_regla where regla = 'r gym' order by fecha $$,
  $$ values ('2026-11-10'::date, 25000::bigint), ('2026-12-10', 30000) $$,
  'el confirmado conserva su valor; el nuevo pendiente usa el valor editado');

select results_eq($$ select valor from public.confirmar_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r gym') and g.fecha = '2026-12-10'),
    32000, true) $$,
  $$ values (32000::bigint) $$, 'confirmar con «Usar este valor en adelante»');
select is((select valor from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  32000::bigint, 'la regla toma el valor nuevo');

-- ---------------------------------------------------------------- editar la serie (S6)
select lives_ok($$
  insert into ids select 'r arriendo', public.guardar_regla(p_titulo => 'Arriendo', p_valor => 900000,
    p_categoria_id => (select id from ids where nombre = 'Hogar'), p_medio_id => (select id from ids where nombre = 'fp Transferencia'),
    p_frecuencia => 'mensual', p_dia => 1, p_fecha_inicio => '2026-11-01', p_hoy => '2026-11-01') $$,
  'crear el arriendo el día 1');
reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2026-12-01') >= 1, true, 'genera el 1 de diciembre');
set local role authenticated;

select lives_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r arriendo'), p_titulo => 'Arriendo',
    p_valor => 900000, p_categoria_id => (select id from ids where nombre = 'Hogar'),
    p_medio_id => (select id from ids where nombre = 'fp Transferencia'),
    p_frecuencia => 'mensual', p_dia => 15, p_fecha_inicio => '2026-11-01', p_hoy => '2026-12-10') $$,
  'cambiar el día del arriendo al 15');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r arriendo')),
  '2026-12-15'::date, 'la próxima fecha se recalcula al 15 de diciembre');
select is((select count(*)::int from de_regla where regla = 'r arriendo'), 2, 'cambiar la serie no genera ni borra nada');

select lives_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r arriendo'), p_titulo => 'Arriendo',
    p_valor => 900000, p_categoria_id => (select id from ids where nombre = 'Hogar'),
    p_medio_id => (select id from ids where nombre = 'fp Transferencia'),
    p_frecuencia => 'mensual', p_dia => 1, p_fecha_inicio => '2026-12-01', p_hoy => '2026-12-10') $$,
  'volver al día 1 con inicio el 1 de diciembre');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r arriendo')),
  '2027-01-01'::date, 'el 1 de diciembre ya generado no se repite: la próxima es el 1 de enero');

select throws_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r arriendo'), p_titulo => 'Arriendo',
    p_valor => 900000, p_categoria_id => (select id from ids where nombre = 'Hogar'),
    p_medio_id => (select id from ids where nombre = 'fp Transferencia'),
    p_frecuencia => 'mensual', p_dia => 1, p_fecha_inicio => '2026-11-20', p_hoy => '2026-12-10') $$,
  'P0001', 'regla.inicio_invalido', 'al editar, el inicio nuevo tampoco puede ser anterior al período en curso');

-- Repeticiones hechas se conservan al cambiar la frecuencia.
select lives_ok($$
  insert into ids select 'r pastilla', public.guardar_regla(p_titulo => 'Pastilla', p_valor => 2000,
    p_categoria_id => (select id from ids where nombre = 'Salud'), p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_frecuencia => 'diaria', p_fecha_inicio => '2026-11-10', p_repeticiones => 5, p_hoy => '2026-11-10') $$,
  'crear una diaria de 5 repeticiones');
reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2026-11-12') >= 2, true, 'genera hasta el 12');
set local role authenticated;
select throws_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r pastilla'), p_titulo => 'Pastilla',
    p_valor => 2000, p_categoria_id => (select id from ids where nombre = 'Salud'),
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_frecuencia => 'diaria', p_fecha_inicio => '2026-11-10', p_repeticiones => 2, p_hoy => '2026-11-12') $$,
  'P0001', 'regla.repeticiones_invalidas', 'no se pueden pedir menos repeticiones que las ya hechas');
select lives_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r pastilla'), p_titulo => 'Pastilla',
    p_valor => 2000, p_categoria_id => (select id from ids where nombre = 'Salud'),
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_frecuencia => 'cada_n_dias', p_intervalo => 2, p_fecha_inicio => '2026-11-10', p_repeticiones => 5, p_hoy => '2026-11-12') $$,
  'pasar a cada 2 días');
select is((select proxima_fecha from public.reglas_periodicas where id = (select id from ids where nombre = 'r pastilla')),
  '2026-11-14'::date, 'la serie nueva sigue después del último generado');
reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2026-11-30') >= 2, true, 'genera hasta fin de mes');
set local role authenticated;
select results_eq($$ select fecha from de_regla where regla = 'r pastilla' order by fecha $$,
  $$ values ('2026-11-10'::date), ('2026-11-11'), ('2026-11-12'), ('2026-11-14'), ('2026-11-16') $$,
  'las 3 hechas cuentan: solo se generan 2 más');
select is((select terminada from public.reglas_periodicas_estado where id = (select id from ids where nombre = 'r pastilla')),
  true, 'al completar las repeticiones la regla queda terminada');
select throws_ok($$ select public.guardar_regla(p_id => (select id from ids where nombre = 'r pastilla'), p_titulo => 'Pastilla',
    p_valor => 3000, p_categoria_id => (select id from ids where nombre = 'Salud'),
    p_medio_id => (select id from ids where nombre = 'fp Débito'),
    p_frecuencia => 'cada_n_dias', p_intervalo => 2, p_fecha_inicio => '2026-11-10', p_repeticiones => 5, p_hoy => '2026-11-30') $$,
  'P0001', 'regla.terminada', 'una regla terminada no se edita');

-- ---------------------------------------------------------------- omitir (S9)
select lives_ok($$
  insert into ids select 'r curso', public.guardar_regla(p_titulo => 'Curso', p_valor => 15000,
    p_categoria_id => (select id from ids where nombre = 'Hogar'), p_bolsa_id => (select id from ids where nombre = 'Efectivo'),
    p_frecuencia => 'diaria', p_fecha_inicio => '2026-11-20', p_repeticiones => 3, p_hoy => '2026-11-20') $$,
  'crear una diaria de 3 repeticiones');
select results_eq($$ select estado from public.omitir_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r curso'))) $$,
  $$ values ('omitido') $$, 'omitir un pendiente');
-- Efectivo: 100.000 − 25.000 (noviembre) − 32.000 (diciembre).
select results_eq($$ select efectivo, nov from saldo $$, $$ values (43000::bigint, 975000::bigint) $$,
  'omitir no cambia saldos');
select throws_ok($$ select public.omitir_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r curso'))) $$,
  'P0001', 'pendiente.no_pendiente', 'un omitido no se vuelve a omitir');
select throws_ok($$ select public.confirmar_gasto_pendiente(
    (select g.id from public.gastos g where g.regla_id = (select id from ids where nombre = 'r curso'))) $$,
  'P0001', 'pendiente.ya_confirmado', 'ni se confirma');
reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2026-11-25') >= 2, true, 'genera hasta el 25');
set local role authenticated;
select results_eq($$ select fecha, estado from de_regla where regla = 'r curso' order by fecha $$,
  $$ values ('2026-11-20'::date, 'omitido'), ('2026-11-21', 'pendiente'), ('2026-11-22', 'pendiente') $$,
  'el omitido no se regenera y cuenta como repetición');

-- ---------------------------------------------------------------- pendientes en Gastos (S10, S11)
select is((select count(*)::int from public.buscar_gastos('2026-11-01', '2026-11-30', p_limite => 200) where estado = 'pendiente'),
  (select count(*)::int from public.gastos where estado = 'pendiente' and fecha between '2026-11-01' and '2026-11-30'),
  'buscar_gastos trae los pendientes');
select is((select count(*)::int from public.buscar_gastos('2026-11-01', '2026-11-30', p_limite => 200) where estado = 'omitido'),
  0, 'pero no los omitidos');
select results_eq($$ select distinct total_gastos, total_valor from public.buscar_gastos('2026-11-01', '2026-11-30') $$,
  $$ select count(*), sum(valor)::bigint from public.gastos where estado = 'confirmado' and fecha between '2026-11-01' and '2026-11-30' $$,
  'el conteo y la suma solo incluyen los confirmados');
select results_eq($$ select distinct total_filas from public.buscar_gastos('2026-11-01', '2026-11-30') $$,
  $$ select count(*) from public.gastos where estado <> 'omitido' and fecha between '2026-11-01' and '2026-11-30' $$,
  'total_filas cuenta todas las filas para paginar');

select lives_ok($$ select public.guardar_gasto(p_id => (select g.id from public.gastos g
      where g.regla_id = (select id from ids where nombre = 'r gym') and g.fecha = '2026-11-10'),
    p_titulo => 'Gimnasio noviembre', p_fecha => '2026-11-10', p_valor => 26000,
    p_categoria_id => (select id from ids where nombre = 'Salud'), p_bolsa_id => (select id from ids where nombre = 'Efectivo')) $$,
  'un gasto confirmado de una regla se edita desde Gastos');
select is((select valor from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  32000::bigint, 'editarlo no cambia la regla');
select throws_ok($$ select public.guardar_gasto(p_id => (select g.id from public.gastos g
      where g.regla_id = (select id from ids where nombre = 'r curso') and g.fecha = '2026-11-21'),
    p_titulo => 'x', p_fecha => '2026-11-21', p_valor => 1,
    p_categoria_id => (select id from ids where nombre = 'Hogar'), p_bolsa_id => (select id from ids where nombre = 'Efectivo')) $$,
  'P0001', 'gasto.pendiente', 'un pendiente no se edita desde Gastos');
select throws_ok($$ select public.eliminar_gasto((select g.id from public.gastos g
      where g.regla_id = (select id from ids where nombre = 'r curso') and g.fecha = '2026-11-21')) $$,
  'P0001', 'gasto.pendiente', 'ni se elimina: se omite');

-- ---------------------------------------------------------------- pausar (S12)
select is((public.pausar_regla((select id from ids where nombre = 'r gym'))).pausada, true, 'pausar una regla');
reset role;
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2027-01-15') >= 0, true, 'corre la tarea al 15 de enero');
select is((select count(*)::int from public.gastos where regla_id = (select id from ids where nombre = 'r gym')
            and fecha = '2027-01-10'), 0, 'pausada no genera el 10 de enero');
set local role authenticated;
select is((public.reanudar_regla((select id from ids where nombre = 'r gym'), '2027-01-15')).proxima_fecha,
  '2027-02-10'::date, 'al reanudar no recupera lo del tiempo pausado');

-- ---------------------------------------------------------------- eliminar (S13)
select lives_ok($$ select public.eliminar_regla((select id from ids where nombre = 'r gym')) $$,
  'eliminar una regla con historial y un pendiente');
select is((select count(*)::int from de_regla where regla = 'r gym' and estado = 'confirmado'), 2,
  'los confirmados se conservan');
select is((select count(*)::int from de_regla where regla = 'r gym' and estado <> 'confirmado'), 0,
  'pendientes y omitidos se borran');
select is_empty($$ select 1 from public.reglas_periodicas_estado where id = (select id from ids where nombre = 'r gym') $$,
  'la regla eliminada deja de salir');
reset role;
select is((select eliminada_at is not null from public.reglas_periodicas where id = (select id from ids where nombre = 'r gym')),
  true, 'queda marcada como eliminada');
select is(public.generar_periodicos_de('00000000-0000-0000-0000-0000000000a1', '2027-03-15') >= 0, true, 'corre la tarea al 15 de marzo');
select is((select count(*)::int from public.gastos where regla_id = (select id from ids where nombre = 'r gym')), 2,
  'una regla eliminada no genera');
set local role authenticated;

select lives_ok($$ select public.eliminar_regla((select id from ids where nombre = 'r clase')) $$,
  'eliminar una regla con solo pendientes');
select is((select count(*)::int from public.reglas_periodicas where id = (select id from ids where nombre = 'r clase')), 0,
  'sin gastos confirmados se borra de verdad');

-- ---------------------------------------------------------------- aislamiento
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is_empty($$ select 1 from public.reglas_periodicas_estado $$, 'B no ve las reglas de A');
select is_empty($$ select 1 from public.pendientes_por_confirmar() $$, 'ni sus pendientes');
select throws_ok($$ select public.pausar_regla((select id from ids where nombre = 'r arriendo')) $$,
  'P0002', 'regla.no_existe', 'B no pausa reglas de A');
select throws_ok($$ select public.eliminar_regla((select id from ids where nombre = 'r arriendo')) $$,
  'P0002', 'regla.no_existe', 'B no elimina reglas de A');
select throws_ok($$ select public.omitir_gasto_pendiente((select g.id from public.gastos g limit 1)) $$,
  'P0002', 'gasto.no_existe', 'B no omite pendientes de A');

select * from finish();
rollback;
