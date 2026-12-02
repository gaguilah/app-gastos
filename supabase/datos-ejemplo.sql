-- Datos de ejemplo para probar App-Gastos en Supabase LOCAL (nunca en el proyecto real).
-- Usuario: usuario-a@prueba.local / prueba-local-123.
--
-- Cómo correrlo (después de `npm run db:reset`, que deja la semilla base de supabase/seed.sql):
--   npm run db:ejemplo
--   (o pegarlo en el SQL Editor de Studio local (http://127.0.0.1:54323) y ejecutar).
-- Para empezar de cero otra vez: `npm run db:reset`. Si se corre dos veces, duplica los datos.
--
-- Fechas relativas a hoy (Bogotá). Todo se crea con las funciones de la app y como el usuario
-- (RLS activo), salvo las reglas «antiguas», que se insertan directo con una fecha de inicio
-- anterior al período en curso para tener pendientes atrasados e historial («2 de 12»).
-- Los gastos de días anteriores al período en curso caen en el período cerrado: ahí verás
-- el aviso de sobrante y la opción de volver a cerrar.

begin;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  hoy date := public.hoy_bogota();
  inicio_mes date := date_trunc('month', public.hoy_bogota())::date;
  -- Catálogos que crea el arranque del usuario.
  efectivo uuid := (select id from public.bolsas where nombre = 'Efectivo');
  nequi uuid := (select id from public.bolsas where nombre = 'Nequi');
  daviplata uuid := (select id from public.bolsas where nombre = 'Daviplata');
  debito uuid := (select id from public.formas_pago where nombre = 'Débito');
  transferencia uuid := (select id from public.formas_pago where nombre = 'Transferencia');
  breb uuid := (select id from public.formas_pago where nombre = 'Bre-B');
  alimentacion uuid := (select id from public.categorias where nombre = 'Alimentación');
  transporte uuid := (select id from public.categorias where nombre = 'Transporte');
  hogar uuid := (select id from public.categorias where nombre = 'Hogar');
  servicios uuid := (select id from public.categorias where nombre = 'Servicios públicos');
  suscripciones uuid := (select id from public.categorias where nombre = 'Suscripciones');
  salud uuid := (select id from public.categorias where nombre = 'Salud');
  educacion uuid := (select id from public.categorias where nombre = 'Educación');
  entretenimiento uuid := (select id from public.categorias where nombre = 'Entretenimiento');
  ropa uuid := (select id from public.categorias where nombre = 'Ropa');
  mascotas uuid := (select id from public.categorias where nombre = 'Mascotas');
  r uuid;
  g uuid;
begin
  -- ------------------------------------------------------------------ Bolsas con saldo
  perform public.recargar_bolsa(efectivo, 400000, hoy, 'Retiro del cajero');
  perform public.recargar_bolsa(nequi, 650000, hoy, 'Recarga desde el banco');
  perform public.recargar_bolsa(daviplata, 180000, hoy, 'Recarga desde el banco');

  -- ------------------------------------------------------------------ Gastos variados
  -- (título, días atrás, valor, categoría, bolsa, medio, canal, lugar)
  perform public.guardar_gasto('Almuerzo ejecutivo', hoy, 18000, alimentacion, null, nequi, null, breb, null, null, 'Corrientazo La 45');
  perform public.guardar_gasto('Taxi a la oficina', hoy, 14500, transporte, null, efectivo, null, null, null, null, null);
  perform public.guardar_gasto('Café y pandebono', hoy, 9500, alimentacion, null, efectivo, null, null, null, null, 'Tienda de la esquina');
  perform public.guardar_gasto('Droguería', hoy, 32800, salud, null, null, debito, null, 'Acetaminofén y vitaminas', null, 'Droguería Colsubsidio');
  perform public.guardar_gasto('Recarga TransMilenio', hoy, 30000, transporte, null, daviplata, null, null, null, null, null);
  perform public.guardar_gasto('Concentrado para Lupe', hoy, 96000, mascotas, null, null, debito, null, null, null, 'Agrocampo');
  perform public.guardar_gasto('Mercado', hoy - 2, 186400, alimentacion, null, null, debito, null, null, null, 'Éxito Calle 80');
  perform public.guardar_gasto('Cine con amigos', hoy - 3, 42000, entretenimiento, null, nequi, null, null, null, null, 'Cine Colombia Unicentro');
  perform public.guardar_gasto('Uber al aeropuerto', hoy - 4, 38900, transporte, null, null, debito, null, null, null, null);
  perform public.guardar_gasto('Camiseta', hoy - 5, 79900, ropa, null, null, debito, null, null, null, 'Arturo Calle');
  perform public.guardar_gasto('Domicilio de pizza', hoy - 6, 54000, alimentacion, null, nequi, null, breb, null, null, 'Jeno''s Pizza');
  perform public.guardar_gasto('Libro de cocina', hoy - 8, 65000, educacion, null, null, transferencia, null, null, null, 'Librería Lerner');
  perform public.guardar_gasto('Almuerzo ejecutivo', hoy - 9, 18000, alimentacion, null, nequi, null, breb, null, null, 'Corrientazo La 45');
  perform public.guardar_gasto('Gasolina', hoy - 10, 120000, transporte, null, null, debito, null, null, null, 'Terpel Av. Boyacá');
  perform public.guardar_gasto('Veterinario', hoy - 12, 85000, mascotas, null, null, debito, null, 'Vacuna anual', null, 'Clínica Veterinaria Dover');
  perform public.guardar_gasto('Mercado', hoy - 14, 152300, alimentacion, null, null, debito, null, null, null, 'Éxito Calle 80');
  perform public.guardar_gasto('Bombillos', hoy - 16, 24000, hogar, null, efectivo, null, null, null, null, 'Homecenter');

  -- ------------------------------------------------------------------ Reglas nuevas (inician hoy o después)
  -- Con inicio hoy: crean su pendiente al guardar.
  perform public.guardar_regla('Netflix', 44900, suscripciones, 'mensual', hoy,
    p_medio_id => debito, p_dia => extract(day from hoy)::int);
  perform public.guardar_regla('Mercado de la semana', 85000, alimentacion, 'semanal', hoy,
    p_bolsa_id => efectivo, p_lugar_nombre => 'Tienda de la esquina');
  perform public.guardar_regla('Almuerzo del trabajo', 18000, alimentacion, 'diaria', hoy,
    p_bolsa_id => nequi, p_canal_id => breb, p_repeticiones => 10, p_lugar_nombre => 'Corrientazo La 45');
  -- Con inicio futuro: sin pendiente todavía.
  perform public.guardar_regla('Arriendo', 1450000, hogar, 'mensual', inicio_mes + 4,
    p_medio_id => transferencia, p_dia => 5, p_descripcion => 'Apartamento Chapinero');
  perform public.guardar_regla('Gimnasio', 120000, salud, 'mensual', inicio_mes + 9,
    p_bolsa_id => nequi, p_dia => 10, p_lugar_nombre => 'Bodytech');
  perform public.guardar_regla('Spotify', 16900, suscripciones, 'mensual', inicio_mes + 14,
    p_medio_id => debito, p_dia => 15);
  perform public.guardar_regla('Aseo de la casa', 90000, hogar, 'quincenal', inicio_mes + 14,
    p_bolsa_id => efectivo, p_dia => 15);
  perform public.guardar_regla('Curso de inglés', 300000, educacion, 'mensual', inicio_mes + 19,
    p_medio_id => debito, p_dia => 20, p_repeticiones => 6, p_lugar_nombre => 'Centro Colombo Americano');
  perform public.guardar_regla('Corte de pelo', 35000, salud, 'cada_n_semanas', hoy + 7,
    p_bolsa_id => efectivo, p_intervalo => 3);
  perform public.guardar_regla('Revisión del carro', 250000, transporte, 'cada_n_meses', inicio_mes + 27,
    p_medio_id => debito, p_intervalo => 4, p_dia => 28);
  -- Pausada.
  r := public.guardar_regla('Seguro del carro', 210000, transporte, 'anual', inicio_mes + 40,
    p_medio_id => debito);
  perform public.pausar_regla(r);

  -- ------------------------------------------------------------------ Reglas antiguas (historial y atrasados)
  -- Internet: mensual desde hace dos meses, 12 repeticiones. Se confirma la primera y quedan
  -- pendientes las siguientes: «N de 12».
  insert into public.reglas_periodicas (titulo, valor, categoria_id, medio_id, frecuencia, dia,
                                        fecha_inicio, proxima_fecha, repeticiones)
  values ('Internet hogar', 95000, servicios, debito, 'mensual', 20,
          (inicio_mes - interval '2 months')::date + 19, (inicio_mes - interval '2 months')::date + 19, 12)
  returning id into r;
  perform public.generar_pendientes_regla(r, hoy);
  select id into g from public.gastos where regla_id = r and estado = 'pendiente' order by fecha limit 1;
  perform public.confirmar_gasto_pendiente(g, null, false);

  -- Parqueadero: semanal desde hace tres semanas. Se confirma uno, se omite otro y el resto queda pendiente.
  insert into public.reglas_periodicas (titulo, valor, categoria_id, bolsa_id, frecuencia,
                                        fecha_inicio, proxima_fecha)
  values ('Parqueadero del edificio', 25000, transporte, efectivo, 'semanal', hoy - 21, hoy - 21)
  returning id into r;
  perform public.generar_pendientes_regla(r, hoy);
  select id into g from public.gastos where regla_id = r and estado = 'pendiente' order by fecha limit 1;
  perform public.confirmar_gasto_pendiente(g, 28000, true);
  select id into g from public.gastos where regla_id = r and estado = 'pendiente' order by fecha limit 1;
  perform public.omitir_gasto_pendiente(g);

  -- Club de lectura: tuvo un gasto confirmado y luego se eliminó la regla. El gasto sigue en Gastos.
  insert into public.reglas_periodicas (titulo, valor, categoria_id, medio_id, frecuencia, dia,
                                        fecha_inicio, proxima_fecha)
  -- Inicia el 25 del mes anterior para que su primera fecha ya haya pasado, sea cual sea hoy.
  values ('Club de lectura', 40000, entretenimiento, debito, 'mensual', 25,
          (inicio_mes - interval '1 month')::date + 24, (inicio_mes - interval '1 month')::date + 24)
  returning id into r;
  perform public.generar_pendientes_regla(r, hoy);
  select id into g from public.gastos where regla_id = r and estado = 'pendiente' order by fecha limit 1;
  perform public.confirmar_gasto_pendiente(g, null, false);
  perform public.eliminar_regla(r);
end;
$$;

commit;

-- Resumen de lo que quedó.
select (select count(*) from public.gastos where estado = 'confirmado') as gastos_confirmados,
       (select count(*) from public.gastos where estado = 'pendiente') as pendientes,
       (select count(*) from public.gastos where estado = 'omitido') as omitidos,
       (select count(*) from public.reglas_periodicas where eliminada_at is null) as reglas_vivas;
