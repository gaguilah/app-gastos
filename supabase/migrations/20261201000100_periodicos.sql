-- Etapa 8 · Gastos periódicos desde la app (plan 3.6; issue #13, S1 a S16).
-- Guardar reglas con recálculo de la próxima fecha al editar (S5, S6), pendiente creado al guardar
-- (S4), confirmar en adelante (S8), omitir (S9), pendientes en Gastos fuera de los totales (S10),
-- gasto confirmado editable (S11), pausar (S12) y eliminar conservando el historial (S13).

-- ---------------------------------------------------------------- columnas (S9, S13)
alter table public.gastos drop constraint gastos_estado_check;
alter table public.gastos add constraint gastos_estado_check
  check (estado in ('confirmado', 'pendiente', 'omitido'));

-- Nula = viva. Una regla con gastos confirmados no se borra (gastos.regla_id): se marca.
alter table public.reglas_periodicas add column eliminada_at timestamptz;

-- ---------------------------------------------------------------- generación
-- Genera los pendientes de una regla hasta p_hoy (incluido) y devuelve cuántos creó. Respeta pausa,
-- eliminación y repeticiones (los omitidos cuentan, S3) y no duplica gracias a
-- unique (regla_id, fecha_programada). Corre con los permisos de quien llama: RLS limita la regla.
create function public.generar_pendientes_regla(p_regla_id uuid, p_hoy date default public.hoy_bogota())
returns integer
language plpgsql
set search_path = ''
as $$
declare
  r public.reglas_periodicas;
  v_generados integer;
  v_total integer := 0;
  v_filas integer;
begin
  select * into r from public.reglas_periodicas
   where id = p_regla_id and not pausada and eliminada_at is null
   for update;
  if not found then
    return 0;
  end if;
  select count(*) into v_generados from public.gastos where regla_id = r.id;
  while r.proxima_fecha <= p_hoy
        and (r.repeticiones is null or v_generados < r.repeticiones) loop
    insert into public.gastos (user_id, titulo, fecha, valor, descripcion, estado, afecta_presupuesto,
                               categoria_id, subcategoria_id, categoria_nombre, lugar_id, bolsa_id,
                               medio_id, canal_id, regla_id, fecha_programada)
    values (r.user_id, r.titulo, r.proxima_fecha, r.valor, r.descripcion, 'pendiente', r.afecta_presupuesto,
            r.categoria_id, r.subcategoria_id, '', r.lugar_id, r.bolsa_id,
            r.medio_id, r.canal_id, r.id, r.proxima_fecha)
    on conflict (regla_id, fecha_programada) do nothing;
    get diagnostics v_filas = row_count;
    v_total := v_total + v_filas;
    v_generados := v_generados + v_filas;
    r.proxima_fecha := public.primera_fecha_serie_desde(r.frecuencia, r.intervalo, r.dia, r.fecha_inicio,
                                                        r.proxima_fecha + 1);
  end loop;
  update public.reglas_periodicas set proxima_fecha = r.proxima_fecha where id = r.id;
  return v_total;
end;
$$;

-- La tarea diaria recorre las reglas vivas de p_user_id (Etapa 3) con la misma generación.
create or replace function public.generar_periodicos_de(p_user_id uuid, p_hoy date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in
    select id from public.reglas_periodicas
     where user_id = p_user_id and not pausada and eliminada_at is null and proxima_fecha <= p_hoy
  loop
    v_total := v_total + public.generar_pendientes_regla(v_id, p_hoy);
  end loop;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------- guardar (S4, S5, S6)
-- Crea (p_id nulo) o edita una regla y genera lo que ya toque. Si cambia la serie (frecuencia,
-- intervalo, día o inicio), la próxima fecha es la primera de la serie nueva desde el mayor entre el
-- inicio, el día siguiente al último generado y hoy: nunca se repite una fecha. Lo ya generado no
-- cambia (historial inmutable). Devuelve el id de la regla.
create function public.guardar_regla(
  p_titulo text,
  p_valor bigint,
  p_categoria_id uuid,
  p_frecuencia text,
  p_fecha_inicio date,
  p_subcategoria_id uuid default null,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_descripcion text default null,
  p_lugar_id uuid default null,
  p_lugar_nombre text default null,
  p_intervalo integer default 1,
  p_dia integer default null,
  p_repeticiones integer default null,
  p_id uuid default null,
  p_hoy date default public.hoy_bogota()
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_old public.reglas_periodicas;
  v_hechas integer := 0;
  v_ultima date;
  v_intervalo integer;
  v_dia integer;
  v_lugar uuid := p_lugar_id;
  v_id uuid;
begin
  if p_id is not null then
    select * into v_old from public.reglas_periodicas where id = p_id and eliminada_at is null for update;
    if not found then
      raise exception 'regla.no_existe' using errcode = 'P0002';
    end if;
    select count(*), max(fecha_programada) into v_hechas, v_ultima from public.gastos where regla_id = p_id;
    if v_old.repeticiones is not null and v_hechas >= v_old.repeticiones then
      raise exception 'regla.terminada' using errcode = 'P0001';
    end if;
  end if;

  if coalesce(btrim(p_titulo), '') = '' then
    raise exception 'regla.titulo_vacio' using errcode = 'P0001';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'regla.valor_invalido' using errcode = 'P0001';
  end if;
  if p_frecuencia is null or p_frecuencia not in ('diaria', 'semanal', 'quincenal', 'mensual', 'bimestral',
       'trimestral', 'anual', 'cada_n_dias', 'cada_n_semanas', 'cada_n_meses') then
    raise exception 'regla.frecuencia_invalida' using errcode = 'P0001';
  end if;
  v_intervalo := case when p_frecuencia like 'cada_n_%' then coalesce(p_intervalo, 1) else 1 end;
  if v_intervalo < 1 then
    raise exception 'regla.intervalo_invalido' using errcode = 'P0001';
  end if;
  if p_dia is not null and p_dia not between 1 and 31 then
    raise exception 'regla.dia_invalido' using errcode = 'P0001';
  end if;
  if p_repeticiones is not null and (p_repeticiones < 1 or p_repeticiones < v_hechas) then
    raise exception 'regla.repeticiones_invalidas' using errcode = 'P0001';
  end if;
  -- S4: el inicio nuevo no puede ser anterior al período en curso.
  if p_fecha_inicio is null
     or ((p_id is null or p_fecha_inicio <> v_old.fecha_inicio)
         and p_fecha_inicio < (select desde from public.periodo_en(p_hoy))) then
    raise exception 'regla.inicio_invalido' using errcode = 'P0001';
  end if;
  -- El día del mes solo aplica a las frecuencias de meses y a la quincenal; por defecto, el del inicio.
  v_dia := case when p_frecuencia in ('mensual', 'bimestral', 'trimestral', 'cada_n_meses', 'quincenal')
                then coalesce(p_dia, extract(day from p_fecha_inicio)::integer) end;

  if (p_bolsa_id is null) = (p_medio_id is null)
     or (p_bolsa_id is not null and p_bolsa_id is distinct from v_old.bolsa_id and not exists (
           select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada))
     or (p_medio_id is not null and not exists (
           select 1 from public.formas_pago where id = p_medio_id and clase = 'medio'
              and (not archivada or id = v_old.medio_id))) then
    raise exception 'regla.origen_invalido' using errcode = 'P0001';
  end if;
  if p_canal_id is not null and not exists (
       select 1 from public.formas_pago where id = p_canal_id and clase = 'canal'
          and (not archivada or id = v_old.canal_id)) then
    raise exception 'regla.canal_invalido' using errcode = 'P0001';
  end if;
  if not exists (
       select 1 from public.categorias where id = p_categoria_id and tipo = 'gasto' and padre_id is null
          and (not archivada or id = v_old.categoria_id)) then
    raise exception 'regla.categoria_invalida' using errcode = 'P0001';
  end if;

  if v_lugar is null and coalesce(btrim(p_lugar_nombre), '') <> '' then
    select l.id into v_lugar from public.crear_lugar(p_lugar_nombre) l;
  end if;

  if p_id is null then
    -- La próxima fecha la pone el trigger de la Etapa 3 (primera de la serie).
    insert into public.reglas_periodicas (titulo, valor, descripcion, categoria_id, subcategoria_id, lugar_id,
                                          bolsa_id, medio_id, canal_id, frecuencia, intervalo, dia,
                                          fecha_inicio, repeticiones, proxima_fecha)
    values (btrim(p_titulo), p_valor, nullif(btrim(p_descripcion), ''), p_categoria_id, p_subcategoria_id,
            v_lugar, p_bolsa_id, p_medio_id, p_canal_id, p_frecuencia, v_intervalo, v_dia,
            p_fecha_inicio, p_repeticiones, p_fecha_inicio)
    returning id into v_id;
  else
    update public.reglas_periodicas
       set titulo = btrim(p_titulo), valor = p_valor, descripcion = nullif(btrim(p_descripcion), ''),
           categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id, lugar_id = v_lugar,
           bolsa_id = p_bolsa_id, medio_id = p_medio_id, canal_id = p_canal_id,
           frecuencia = p_frecuencia, intervalo = v_intervalo, dia = v_dia, fecha_inicio = p_fecha_inicio,
           repeticiones = p_repeticiones,
           proxima_fecha = case
             when (p_frecuencia, v_intervalo, v_dia, p_fecha_inicio)
                  is distinct from (v_old.frecuencia, v_old.intervalo::integer, v_old.dia::integer, v_old.fecha_inicio)
             then public.primera_fecha_serie_desde(p_frecuencia, v_intervalo, v_dia, p_fecha_inicio,
                                                   greatest(p_fecha_inicio, v_ultima + 1, p_hoy))
             else proxima_fecha
           end
     where id = p_id
    returning id into v_id;
  end if;

  perform public.generar_pendientes_regla(v_id, p_hoy);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- pausar, reanudar, eliminar (S12, S13)
create function public.pausar_regla(p_regla_id uuid)
returns public.reglas_periodicas
language plpgsql
set search_path = ''
as $$
declare
  r public.reglas_periodicas;
begin
  update public.reglas_periodicas set pausada = true
   where id = p_regla_id and eliminada_at is null
  returning * into r;
  if not found then
    raise exception 'regla.no_existe' using errcode = 'P0002';
  end if;
  return r;
end;
$$;

-- Igual que en la Etapa 3, pero una regla eliminada no se reanuda.
create or replace function public.reanudar_regla(p_regla_id uuid, p_hoy date default public.hoy_bogota())
returns public.reglas_periodicas
language plpgsql
set search_path = ''
as $$
declare
  r public.reglas_periodicas;
begin
  select * into r from public.reglas_periodicas where id = p_regla_id and eliminada_at is null for update;
  if not found then
    raise exception 'regla.no_existe' using errcode = 'P0002';
  end if;
  update public.reglas_periodicas
     set pausada = false,
         proxima_fecha = public.primera_fecha_serie_desde(frecuencia, intervalo, dia, fecha_inicio,
                                                          greatest(proxima_fecha, p_hoy))
   where id = p_regla_id
  returning * into r;
  return r;
end;
$$;

-- Borra los pendientes y omitidos de la regla. Si le quedan gastos confirmados, la marca como
-- eliminada para conservar el historial; si no, la borra.
create function public.eliminar_regla(p_regla_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.reglas_periodicas where id = p_regla_id and eliminada_at is null for update;
  if not found then
    raise exception 'regla.no_existe' using errcode = 'P0002';
  end if;
  delete from public.gastos where regla_id = p_regla_id and estado <> 'confirmado';
  if exists (select 1 from public.gastos where regla_id = p_regla_id) then
    update public.reglas_periodicas set eliminada_at = now() where id = p_regla_id;
  else
    delete from public.reglas_periodicas where id = p_regla_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------- confirmar y omitir (S8, S9)
-- Reemplaza la de la Etapa 3: con p_en_adelante, el valor ajustado pasa también a la regla.
drop function public.confirmar_gasto_pendiente(uuid, bigint);
create function public.confirmar_gasto_pendiente(
  p_gasto_id uuid,
  p_valor bigint default null,
  p_en_adelante boolean default false
)
returns public.gastos
language plpgsql
set search_path = ''
as $$
declare
  g public.gastos;
begin
  select * into g from public.gastos where id = p_gasto_id for update;
  if not found then
    raise exception 'gasto.no_existe' using errcode = 'P0002';
  end if;
  if g.estado <> 'pendiente' then
    raise exception 'pendiente.ya_confirmado' using errcode = 'P0001';
  end if;
  if p_valor is not null and p_valor <= 0 then
    raise exception 'gasto.valor_invalido' using errcode = 'P0001';
  end if;

  update public.gastos
     set estado = 'confirmado', valor = coalesce(p_valor, valor)
   where id = p_gasto_id
  returning * into g;

  if g.cuota_id is not null then
    update public.cuotas_deuda set pagada_at = now() where id = g.cuota_id;
  end if;
  if p_en_adelante and p_valor is not null and g.regla_id is not null then
    update public.reglas_periodicas set valor = p_valor where id = g.regla_id;
  end if;
  return g;
end;
$$;

-- Omitir esta vez: el gasto queda «omitido», no cuenta en nada y ocupa su fecha (no se regenera).
create function public.omitir_gasto_pendiente(p_gasto_id uuid)
returns public.gastos
language plpgsql
set search_path = ''
as $$
declare
  g public.gastos;
begin
  select * into g from public.gastos where id = p_gasto_id for update;
  if not found then
    raise exception 'gasto.no_existe' using errcode = 'P0002';
  end if;
  if g.estado <> 'pendiente' then
    raise exception 'pendiente.no_pendiente' using errcode = 'P0001';
  end if;
  if g.regla_id is null then
    raise exception 'pendiente.no_omitible' using errcode = 'P0001';
  end if;
  update public.gastos set estado = 'omitido' where id = p_gasto_id returning * into g;
  return g;
end;
$$;

-- ---------------------------------------------------------------- consultas de la pantalla (S14, S15)
-- Reglas vivas con su categoría, origen y avance (hechas incluye omitidos).
create view public.reglas_periodicas_estado
with (security_invoker = true)
as
select r.id, r.created_at, r.titulo, r.valor, r.descripcion, r.categoria_id, r.subcategoria_id, r.lugar_id,
       r.bolsa_id, r.medio_id, r.canal_id, r.frecuencia, r.intervalo, r.dia, r.fecha_inicio, r.repeticiones,
       r.proxima_fecha, r.pausada,
       c.nombre as categoria_nombre, c.icono as categoria_icono, c.color as categoria_color,
       l.nombre as lugar_nombre, coalesce(b.nombre, m.nombre) as origen_nombre, cn.nombre as canal_nombre,
       coalesce(e.hechas, 0)::integer as hechas, coalesce(e.pendientes, 0)::integer as pendientes,
       (r.repeticiones is not null and coalesce(e.hechas, 0) >= r.repeticiones) as terminada
  from public.reglas_periodicas r
  join public.categorias c on c.id = r.categoria_id
  left join public.lugares l on l.id = r.lugar_id
  left join public.bolsas b on b.id = r.bolsa_id
  left join public.formas_pago m on m.id = r.medio_id
  left join public.formas_pago cn on cn.id = r.canal_id
  left join lateral (
    select count(*) as hechas, count(*) filter (where g.estado = 'pendiente') as pendientes
      from public.gastos g where g.regla_id = r.id
  ) e on true
 where r.eliminada_at is null;

-- Pendientes de las reglas de quien llama, del más antiguo al más nuevo, con lo que la tarjeta muestra.
create function public.pendientes_por_confirmar()
returns table (
  id uuid, titulo text, fecha date, valor bigint, regla_id uuid, regla_valor bigint, frecuencia text,
  intervalo smallint, dia smallint, categoria_nombre text, categoria_icono text, categoria_color text,
  lugar_nombre text, bolsa_id uuid, medio_id uuid, origen_nombre text, canal_nombre text
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.titulo, g.fecha, g.valor, g.regla_id, r.valor, r.frecuencia, r.intervalo, r.dia,
         g.categoria_nombre, g.categoria_icono, g.categoria_color, l.nombre, g.bolsa_id, g.medio_id,
         coalesce(b.nombre, m.nombre), cn.nombre
    from public.gastos g
    join public.reglas_periodicas r on r.id = g.regla_id
    left join public.lugares l on l.id = g.lugar_id
    left join public.bolsas b on b.id = g.bolsa_id
    left join public.formas_pago m on m.id = g.medio_id
    left join public.formas_pago cn on cn.id = g.canal_id
   where g.estado = 'pendiente'
   order by g.fecha, g.created_at, g.id;
$$;

-- ---------------------------------------------------------------- Gastos (S10, S11)
-- Como en la Etapa 7, más los pendientes (con su estado y regla). total_filas cuenta todas las filas
-- (para paginar); total_gastos y total_valor, solo los confirmados.
drop function public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer);
create function public.buscar_gastos(
  p_desde date,
  p_hasta date,
  p_categorias uuid[] default null,
  p_formas uuid[] default null,
  p_lugar uuid default null,
  p_monto_min bigint default null,
  p_monto_max bigint default null,
  p_texto text default null,
  p_orden text default 'fecha',
  p_limite integer default 25,
  p_desplazamiento integer default 0
)
returns table (
  id uuid, titulo text, fecha date, valor bigint, descripcion text, created_at timestamptz,
  categoria_id uuid, subcategoria_id uuid, categoria_nombre text, subcategoria_nombre text,
  categoria_icono text, categoria_color text,
  lugar_id uuid, lugar_nombre text, bolsa_id uuid, medio_id uuid, canal_id uuid,
  origen_nombre text, canal_nombre text, es_ajuste boolean, de_otro_modulo boolean,
  estado text, regla_id uuid, regla_frecuencia text,
  total_filas bigint, total_gastos bigint, total_valor bigint
)
language sql
stable
set search_path = ''
as $$
  with t as (select nullif(public.normalizar_nombre(p_texto), '') as txt)
  select g.id, g.titulo, g.fecha, g.valor, g.descripcion, g.created_at,
         g.categoria_id, g.subcategoria_id, g.categoria_nombre, g.subcategoria_nombre,
         g.categoria_icono, g.categoria_color,
         g.lugar_id, l.nombre, g.bolsa_id, g.medio_id, g.canal_id,
         coalesce(b.nombre, m.nombre), c.nombre, g.es_ajuste,
         (g.cuota_id is not null or g.prestamo_id is not null),
         g.estado, g.regla_id, r.frecuencia,
         count(*) over (),
         count(*) filter (where g.estado = 'confirmado') over (),
         coalesce(sum(g.valor) filter (where g.estado = 'confirmado') over (), 0)::bigint
    from public.gastos g
    cross join t
    left join public.reglas_periodicas r on r.id = g.regla_id
    left join public.lugares l on l.id = g.lugar_id
    left join public.bolsas b on b.id = g.bolsa_id
    left join public.formas_pago m on m.id = g.medio_id
    left join public.formas_pago c on c.id = g.canal_id
   where g.estado in ('confirmado', 'pendiente')
     and g.fecha between p_desde and p_hasta
     and (coalesce(cardinality(p_categorias), 0) = 0
          or g.categoria_id = any (p_categorias) or g.subcategoria_id = any (p_categorias))
     and (coalesce(cardinality(p_formas), 0) = 0
          or g.medio_id = any (p_formas) or g.canal_id = any (p_formas) or b.forma_pago_id = any (p_formas))
     and (p_lugar is null or g.lugar_id = p_lugar)
     and (p_monto_min is null or g.valor >= p_monto_min)
     and (p_monto_max is null or g.valor <= p_monto_max)
     -- strpos y no like: el texto del usuario no trae comodines.
     and (t.txt is null
          or strpos(public.normalizar_nombre(g.titulo), t.txt) > 0
          or strpos(coalesce(public.normalizar_nombre(g.descripcion), ''), t.txt) > 0
          or strpos(coalesce(l.nombre_normalizado, ''), t.txt) > 0)
   order by case when p_orden = 'valor' then g.valor end desc nulls last,
            case when p_orden = 'valor_asc' then g.valor end asc nulls last,
            case when p_orden = 'fecha_asc' then g.fecha end asc nulls last,
            case when p_orden = 'fecha_asc' then g.created_at end asc nulls last,
            g.fecha desc, g.created_at desc, g.id
   limit least(greatest(coalesce(p_limite, 25), 1), 200)
  offset greatest(coalesce(p_desplazamiento, 0), 0);
$$;

-- Un gasto confirmado de una regla ya es un gasto normal (S11); los pendientes y omitidos se
-- confirman u omiten, no se editan. Préstamos y cuotas se cambian desde su módulo (Etapa 9).
-- shortcut: si se elimina un gasto confirmado de una regla con repeticiones, la regla puede generar
-- una fecha más al final. Revisar si se vuelve un problema real.
create or replace function public.gasto_editable(p_id uuid, p_ajuste boolean default false)
returns public.gastos
language plpgsql
stable
set search_path = ''
as $$
declare
  g public.gastos;
begin
  select * into g from public.gastos where id = p_id;
  if not found then
    raise exception 'gasto.no_existe' using errcode = 'P0002';
  end if;
  if g.cuota_id is not null or g.prestamo_id is not null then
    raise exception 'gasto.de_otro_modulo' using errcode = 'P0001';
  end if;
  if g.estado <> 'confirmado' then
    raise exception 'gasto.pendiente' using errcode = 'P0001';
  end if;
  if g.es_ajuste and not p_ajuste then
    raise exception 'gasto.es_ajuste' using errcode = 'P0001';
  end if;
  return g;
end;
$$;

-- ---------------------------------------------------------------- permisos
revoke all on public.reglas_periodicas_estado from public, anon, authenticated;
grant select on public.reglas_periodicas_estado to authenticated;

revoke all on function
  public.generar_pendientes_regla(uuid, date),
  public.guardar_regla(text, bigint, uuid, text, date, uuid, uuid, uuid, uuid, text, uuid, text, integer, integer, integer, uuid, date),
  public.pausar_regla(uuid),
  public.eliminar_regla(uuid),
  public.confirmar_gasto_pendiente(uuid, bigint, boolean),
  public.omitir_gasto_pendiente(uuid),
  public.pendientes_por_confirmar(),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)
  from public, anon;
grant execute on function
  public.generar_pendientes_regla(uuid, date),
  public.guardar_regla(text, bigint, uuid, text, date, uuid, uuid, uuid, uuid, text, uuid, text, integer, integer, integer, uuid, date),
  public.pausar_regla(uuid),
  public.eliminar_regla(uuid),
  public.confirmar_gasto_pendiente(uuid, bigint, boolean),
  public.omitir_gasto_pendiente(uuid),
  public.pendientes_por_confirmar(),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)
  to authenticated;
