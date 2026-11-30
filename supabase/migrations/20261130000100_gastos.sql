-- Etapa 7 · Gastos y filtros (plan 3.3, 3.13; issue #12).
-- Guardar, editar y eliminar gastos en una transacción (S14), rangos del filtro de período (S3)
-- y búsqueda con filtros y totales (S2, S4, S5, S8). Sin tablas ni columnas nuevas.

-- ---------------------------------------------------------------- rangos del filtro (S3)
-- Período de quien llama que contiene p_fecha: el guardado o, si no existe, el que da su día de inicio.
create function public.periodo_en(p_fecha date)
returns table (desde date, hasta date)
language sql
stable
set search_path = ''
as $$
  select coalesce(p.fecha_inicio, c.fecha_inicio), coalesce(p.fecha_fin, c.fecha_fin)
    from public.calcular_periodo(
           p_fecha,
           coalesce((select f.dia_inicio from public.perfiles f where f.user_id = (select auth.uid())), 1)) c
    left join public.periodos p
      on p.user_id = (select auth.uid()) and p_fecha between p.fecha_inicio and p.fecha_fin;
$$;

-- «este» período, «anterior», «ultimos3» (del inicio del antepenúltimo al fin del actual) y «anio»
-- (año calendario de p_hoy).
create function public.rango_filtro(p_opcion text, p_hoy date default public.hoy_bogota())
returns table (desde date, hasta date)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_este record;
  v_ant record;
begin
  select * into v_este from public.periodo_en(p_hoy);
  case p_opcion
    when 'este' then
      return query select v_este.desde, v_este.hasta;
    when 'anterior' then
      return query select * from public.periodo_en(v_este.desde - 1);
    when 'ultimos3' then
      select * into v_ant from public.periodo_en(v_este.desde - 1);
      return query select (select r.desde from public.periodo_en(v_ant.desde - 1) r), v_este.hasta;
    when 'anio' then
      return query select make_date(extract(year from p_hoy)::integer, 1, 1),
                          make_date(extract(year from p_hoy)::integer, 12, 31);
    else
      raise exception 'filtro.periodo_invalido' using errcode = 'P0001';
  end case;
end;
$$;

-- ---------------------------------------------------------------- búsqueda (3.13, S2, S4, S5, S8)
-- Gastos confirmados (los pendientes llegan en la Etapa 8, S10) entre p_desde y p_hasta, con los
-- filtros que no sean nulos. Cada fila trae el conteo y la suma de TODO lo filtrado, no solo de la
-- página. Orden: 'fecha' (por defecto), 'fecha_asc', 'valor' o 'valor_asc'.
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
  total_filas bigint, total_valor bigint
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
         (g.regla_id is not null or g.cuota_id is not null or g.prestamo_id is not null),
         count(*) over (), (sum(g.valor) over ())::bigint
    from public.gastos g
    cross join t
    left join public.lugares l on l.id = g.lugar_id
    left join public.bolsas b on b.id = g.bolsa_id
    left join public.formas_pago m on m.id = g.medio_id
    left join public.formas_pago c on c.id = g.canal_id
   where g.estado = 'confirmado'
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

-- ---------------------------------------------------------------- guardar y eliminar (S11, S14)
-- Gasto de quien llama que se puede editar o eliminar desde Gastos. Con p_ajuste, un ajuste de
-- saldo también vale (se elimina, pero no se edita).
create function public.gasto_editable(p_id uuid, p_ajuste boolean default false)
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
  if g.regla_id is not null or g.cuota_id is not null or g.prestamo_id is not null then
    raise exception 'gasto.de_otro_modulo' using errcode = 'P0001';
  end if;
  if g.es_ajuste and not p_ajuste then
    raise exception 'gasto.es_ajuste' using errcode = 'P0001';
  end if;
  return g;
end;
$$;

-- Crea (p_id nulo) o edita un gasto. Si se escribió un lugar sin elegirlo, lo crea o reactiva con
-- crear_lugar en la misma transacción. Una bolsa, medio o categoría archivada solo se acepta si el
-- gasto ya la tenía. Devuelve el id del gasto.
create function public.guardar_gasto(
  p_titulo text,
  p_fecha date,
  p_valor bigint,
  p_categoria_id uuid,
  p_subcategoria_id uuid default null,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_descripcion text default null,
  p_lugar_id uuid default null,
  p_lugar_nombre text default null,
  p_id uuid default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_old public.gastos;
  v_lugar uuid := p_lugar_id;
  v_id uuid;
begin
  if p_id is not null then
    v_old := public.gasto_editable(p_id);
  end if;
  if coalesce(btrim(p_titulo), '') = '' then
    raise exception 'gasto.titulo_vacio' using errcode = 'P0001';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'gasto.valor_invalido' using errcode = 'P0001';
  end if;
  if p_fecha is null then
    raise exception 'gasto.fecha_invalida' using errcode = 'P0001';
  end if;

  if (p_bolsa_id is null) = (p_medio_id is null)
     or (p_bolsa_id is not null and p_bolsa_id is distinct from v_old.bolsa_id and not exists (
           select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada))
     or (p_medio_id is not null and not exists (
           select 1 from public.formas_pago where id = p_medio_id and clase = 'medio'
              and (not archivada or id = v_old.medio_id))) then
    raise exception 'gasto.origen_invalido' using errcode = 'P0001';
  end if;
  if p_canal_id is not null and not exists (
       select 1 from public.formas_pago where id = p_canal_id and clase = 'canal'
          and (not archivada or id = v_old.canal_id)) then
    raise exception 'gasto.canal_invalido' using errcode = 'P0001';
  end if;
  if not exists (
       select 1 from public.categorias where id = p_categoria_id and tipo = 'gasto' and padre_id is null
          and (not archivada or id = v_old.categoria_id)) then
    raise exception 'gasto.categoria_invalida' using errcode = 'P0001';
  end if;

  if v_lugar is null and coalesce(btrim(p_lugar_nombre), '') <> '' then
    select l.id into v_lugar from public.crear_lugar(p_lugar_nombre) l;
  end if;

  if p_id is null then
    insert into public.gastos (titulo, fecha, valor, descripcion, categoria_id, subcategoria_id,
                               lugar_id, bolsa_id, medio_id, canal_id)
    values (btrim(p_titulo), p_fecha, p_valor, nullif(btrim(p_descripcion), ''), p_categoria_id,
            p_subcategoria_id, v_lugar, p_bolsa_id, p_medio_id, p_canal_id)
    returning id into v_id;
  else
    update public.gastos
       set titulo = btrim(p_titulo), fecha = p_fecha, valor = p_valor,
           descripcion = nullif(btrim(p_descripcion), ''), categoria_id = p_categoria_id,
           subcategoria_id = p_subcategoria_id, lugar_id = v_lugar, bolsa_id = p_bolsa_id,
           medio_id = p_medio_id, canal_id = p_canal_id
     where id = p_id
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Elimina un gasto (también un ajuste de saldo, S11). Los de otro módulo se eliminan desde allí.
create function public.eliminar_gasto(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.gasto_editable(p_id, true);
  delete from public.gastos where id = p_id;
end;
$$;

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.periodo_en(date), public.rango_filtro(text, date),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer),
  public.gasto_editable(uuid, boolean),
  public.guardar_gasto(text, date, bigint, uuid, uuid, uuid, uuid, uuid, text, uuid, text, uuid),
  public.eliminar_gasto(uuid)
  from public, anon;
grant execute on function
  public.periodo_en(date), public.rango_filtro(text, date),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer),
  public.gasto_editable(uuid, boolean),
  public.guardar_gasto(text, date, bigint, uuid, uuid, uuid, uuid, uuid, text, uuid, text, uuid),
  public.eliminar_gasto(uuid)
  to authenticated;
