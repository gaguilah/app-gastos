-- Etapa 11 · Inicio y reportes (plan 3.13; issue #16, S2, S3, S7, S8 y S9).
-- Un solo JSON con todo lo que muestran Inicio y Reportes para un período. Sin tablas nuevas:
-- es security invoker, así que el RLS de cada tabla deja ver solo lo de quien llama.
--   · Estadísticas (categorías, métodos, lugares): gastos confirmados que afectan el presupuesto.
--   · Usado (serie y comparación): esos gastos más los aportes que afectan, como las alertas.

-- Usado de un período por día: gastos que afectan + aportes que afectan, día a día.
create function public.usado_por_dia(p_periodo_id uuid)
returns table (dia integer, fecha date, gastos bigint, aportes bigint)
language sql
stable
set search_path = ''
as $$
  select (f.d::date - p.fecha_inicio + 1)::integer, f.d::date,
         coalesce((select sum(g.valor) from public.gastos g
                    where g.user_id = p.user_id and g.estado = 'confirmado' and g.afecta_presupuesto
                      and g.fecha = f.d::date), 0)::bigint,
         coalesce((select sum(m.valor) from public.movimientos_bolsa m
                    where m.user_id = p.user_id and m.tipo = 'aporte' and m.afecta_presupuesto
                      and m.estado = 'confirmado' and m.fecha = f.d::date), 0)::bigint
    from public.periodos p
    cross join generate_series(p.fecha_inicio, p.fecha_fin, interval '1 day') f (d)
   where p.id = p_periodo_id
   order by 1;
$$;

create function public.reporte_periodo(p_periodo_id uuid, p_hoy date default public.hoy_bogota())
returns jsonb
language sql
stable
set search_path = ''
as $$
  with p as (
    select pe.*, (pe.fecha_fin - pe.fecha_inicio + 1) as dias_total,
           -- Días transcurridos, incluido hoy: 0 antes de empezar y todos si ya terminó.
           least(greatest(p_hoy - pe.fecha_inicio + 1, 0), pe.fecha_fin - pe.fecha_inicio + 1) as dia_actual
      from public.periodos pe where pe.id = p_periodo_id
  ),
  ant as (
    select pe.*, (pe.fecha_fin - pe.fecha_inicio + 1) as dias_total
      from public.periodos pe, p
     where pe.user_id = p.user_id and pe.fecha_fin < p.fecha_inicio
     order by pe.fecha_fin desc limit 1
  ),
  dia as (
    select u.dia, u.fecha, sum(u.gastos + u.aportes) over (order by u.dia)::bigint as usado
      from p, public.usado_por_dia(p.id) u
  ),
  dia_ant as (
    select u.dia, sum(u.gastos + u.aportes) over (order by u.dia)::bigint as usado
      from ant, public.usado_por_dia(ant.id) u
  ),
  g as (
    select g.*, coalesce(b.nombre, m.nombre) as origen
      from public.gastos g
      join p on g.user_id = p.user_id and g.fecha between p.fecha_inicio and p.fecha_fin
      left join public.bolsas b on b.id = g.bolsa_id
      left join public.formas_pago m on m.id = g.medio_id
     where g.estado = 'confirmado' and g.afecta_presupuesto
  ),
  cat as (
    select g.categoria_id, min(g.categoria_nombre) as nombre, min(g.categoria_icono) as icono,
           min(g.categoria_color) as color, count(*) as cantidad, sum(g.valor)::bigint as total,
           row_number() over (order by sum(g.valor) desc, min(g.categoria_nombre)) as n
      from g group by g.categoria_id
  ),
  lug as (
    select g.lugar_id, count(*) as cantidad, sum(g.valor)::bigint as total,
           row_number() over (order by sum(g.valor) desc, g.lugar_id) as n
      from g where g.lugar_id is not null group by g.lugar_id
  )
  select jsonb_build_object(
    'periodo', jsonb_build_object('id', p.id, 'fecha_inicio', p.fecha_inicio, 'fecha_fin', p.fecha_fin,
                                  'cerrado', p.cerrado_at is not null),
    'dias_total', p.dias_total,
    'dia_actual', p.dia_actual,
    'presupuesto', d.presupuesto,
    'gastos', d.gastado,
    'aportes', d.aportes_presupuesto,
    'usado', d.gastado + d.aportes_presupuesto,
    'disponible', d.disponible,
    'serie', coalesce((select jsonb_agg(jsonb_build_object('dia', x.dia, 'fecha', x.fecha, 'usado', x.usado)
                                        order by x.dia)
                         from dia x where x.dia <= p.dia_actual), '[]'::jsonb),
    'anterior', (
      select jsonb_build_object(
        'id', a.id, 'fecha_inicio', a.fecha_inicio, 'fecha_fin', a.fecha_fin,
        'dias_total', a.dias_total, 'presupuesto', da.presupuesto,
        'usado', da.gastado + da.aportes_presupuesto,
        -- Mismo número de día que hoy en este período; si el anterior es más corto, completo.
        'usado_al_dia', coalesce((select max(y.usado) from dia_ant y where y.dia <= p.dia_actual), 0),
        'serie', (select jsonb_agg(jsonb_build_object('dia', y.dia, 'usado', y.usado) order by y.dia) from dia_ant y))
        from ant a join public.disponible_periodo da on da.periodo_id = a.id),
    'categorias', coalesce((select jsonb_agg(jsonb_build_object('nombre', c.nombre, 'icono', c.icono, 'color', c.color,
                                                                'cantidad', c.cantidad, 'total', c.total) order by c.n)
                              from cat c where c.n <= 5), '[]'::jsonb),
    'otras', (select jsonb_build_object('cantidad', count(*), 'total', sum(c.total)) from cat c
               where c.n > 5 having count(*) > 0),
    'metodos', coalesce((select jsonb_agg(jsonb_build_object('nombre', x.origen, 'total', x.total)
                                          order by x.total desc, x.origen)
                           from (select g.origen, sum(g.valor)::bigint as total from g group by g.origen) x), '[]'::jsonb),
    'lugares', coalesce((select jsonb_agg(jsonb_build_object(
                                  'nombre', l.nombre, 'cantidad', x.cantidad, 'total', x.total,
                                  'categoria', (select g.categoria_nombre from g where g.lugar_id = x.lugar_id
                                                 group by g.categoria_nombre order by sum(g.valor) desc, 1 limit 1))
                                  order by x.n)
                           from lug x join public.lugares l on l.id = x.lugar_id where x.n <= 5), '[]'::jsonb),
    -- «Para cerrar el período» solo en el período en curso (S7).
    'para_cerrar', case when p_hoy between p.fecha_inicio and p.fecha_fin then jsonb_build_object(
      'prestamos', coalesce((
        select jsonb_agg(jsonb_build_object('persona', pe.nombre, 'fecha_acordada', e.fecha_acordada,
                                            'cobrado', e.cobrado, 'saldo', e.saldo, 'estado', e.estado)
                         order by e.fecha_acordada nulls last, e.fecha, pe.nombre)
          from public.estado_prestamos e join public.personas pe on pe.id = e.persona_id
         where e.user_id = p.user_id and e.fecha <= p.fecha_fin and e.estado in ('pendiente', 'parcial')), '[]'::jsonb),
      'cuotas', coalesce((
        select jsonb_agg(jsonb_build_object('titulo', coalesce(de.titulo, pe.nombre), 'numero', c.numero,
                                            'de', (select count(*) from public.cuotas_deuda t where t.deuda_id = de.id),
                                            'fecha', c.fecha, 'valor', c.valor)
                         order by c.fecha, de.titulo, c.numero)
          from public.cuotas_deuda c
          join public.deudas de on de.id = c.deuda_id
          join public.personas pe on pe.id = de.persona_id
         where c.user_id = p.user_id and c.pagada_at is null and c.fecha <= p.fecha_fin), '[]'::jsonb))
    end)
  from p join public.disponible_periodo d on d.periodo_id = p.id;
$$;

-- Gastos del período que cuentan en el reporte, para el Excel de Reportes (S10): los mismos que
-- suma reporte_periodo (confirmados que afectan el presupuesto), del más antiguo al más nuevo.
create function public.gastos_reporte(p_periodo_id uuid)
returns table (
  fecha date, titulo text, categoria_nombre text, subcategoria_nombre text, lugar_nombre text,
  origen_nombre text, canal_nombre text, valor bigint, descripcion text
)
language sql
stable
set search_path = ''
as $$
  select g.fecha, g.titulo, g.categoria_nombre, g.subcategoria_nombre, l.nombre,
         coalesce(b.nombre, m.nombre), c.nombre, g.valor, g.descripcion
    from public.periodos p
    join public.gastos g on g.user_id = p.user_id and g.fecha between p.fecha_inicio and p.fecha_fin
    left join public.lugares l on l.id = g.lugar_id
    left join public.bolsas b on b.id = g.bolsa_id
    left join public.formas_pago m on m.id = g.medio_id
    left join public.formas_pago c on c.id = g.canal_id
   where p.id = p_periodo_id and g.estado = 'confirmado' and g.afecta_presupuesto
   order by g.fecha, g.created_at, g.id;
$$;

revoke all on function public.usado_por_dia(uuid), public.reporte_periodo(uuid, date), public.gastos_reporte(uuid)
  from public, anon;
grant execute on function public.usado_por_dia(uuid), public.reporte_periodo(uuid, date), public.gastos_reporte(uuid)
  to authenticated;
