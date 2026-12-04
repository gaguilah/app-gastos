-- Etapa 9 · Préstamos que hago y deudas desde la app (plan 3.7, 3.8; issue #14, S1 a S25).
-- Sin intereses (decisión de Giovanni). Préstamo con su gasto y cobros que no cuentan en las
-- estadísticas (S1 a S8); deudas con título, tarjetas con su categoría, cuotas ya pagadas, dinero
-- recibido, confirmar con otro valor u origen, abonos y replanificación (S9 a S21); Crédito fuera de
-- los orígenes por una clave (S22) y detalle de lo pendiente en el cierre (S23).
-- Todo corre con los permisos de quien llama (RLS). Errores P0001 (regla) o P0002 (no existe).
-- Nunca UPDATE ni DELETE sin WHERE: safeupdate los rechaza en el proyecto real.

-- ---------------------------------------------------------------- columnas
-- S9. El título es obligatorio desde la app (guardar_deuda); las deudas viejas pueden no tenerlo.
alter table public.deudas
  add column titulo text check (titulo is null or btrim(titulo) <> ''),
  add column eliminada_at timestamptz;

-- S10. Nunca datos de tarjeta: sin 4 dígitos seguidos en el nombre de una tarjeta, ni en el título
-- o la nota de una deuda.
alter table public.personas
  add constraint personas_tarjeta_digitos_check check (tipo <> 'tarjeta' or nombre !~ '[0-9]{4}');
alter table public.deudas
  add constraint deudas_titulo_digitos_check check (coalesce(titulo, '') !~ '[0-9]{4}'),
  add constraint deudas_nota_digitos_check check (coalesce(nota, '') !~ '[0-9]{4}');

-- S10. Cada tarjeta tiene su propia categoría de deuda.
alter table public.personas
  add column categoria_id uuid,
  add constraint personas_categoria_fkey foreign key (categoria_id, user_id)
    references public.categorias (id, user_id) on delete set null (categoria_id);
create index personas_categoria_idx on public.personas (categoria_id, user_id);

-- S16. El abono genera su gasto.
alter table public.gastos
  add column abono_id uuid,
  add constraint gastos_abono_key unique (abono_id),
  add constraint gastos_abono_fkey foreign key (abono_id, user_id)
    references public.abonos_deuda (id, user_id) on delete restrict;
create index gastos_abono_idx on public.gastos (abono_id, user_id);

-- S22. «Crédito» se reconoce por su clave, no por su nombre.
alter table public.formas_pago
  add column clave_sistema text check (clave_sistema in ('credito')),
  add constraint formas_pago_clave_key unique (user_id, clave_sistema);

update public.formas_pago f set clave_sistema = 'credito'
 where f.id in (select distinct on (x.user_id) x.id from public.formas_pago x
                 where x.clase = 'medio' and public.normalizar_nombre(x.nombre) = 'credito'
                 order by x.user_id, x.created_at, x.id);

-- Los usuarios nuevos reciben «Crédito» en sus datos de arranque: toma la clave al crearse.
create function public.formas_pago_clave_credito()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.clase = 'medio' and new.clave_sistema is null
     and public.normalizar_nombre(new.nombre) = 'credito'
     and not exists (select 1 from public.formas_pago f
                      where f.user_id = new.user_id and f.clave_sistema = 'credito') then
    new.clave_sistema := 'credito';
  end if;
  return new;
end;
$$;

create trigger formas_pago_clave_credito
  before insert on public.formas_pago
  for each row execute function public.formas_pago_clave_credito();

-- ---------------------------------------------------------------- Crédito no es origen (S22)
-- Rechaza la forma de pago Crédito como medio al crear la fila o al cambiarle el medio.
create function public.exigir_medio_no_credito()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.medio_id is not null
     and (tg_op = 'INSERT' or new.medio_id is distinct from old.medio_id)
     and exists (select 1 from public.formas_pago where id = new.medio_id and clave_sistema = 'credito') then
    raise exception '%', tg_argv[0] using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger gastos_medio_no_credito
  before insert or update of medio_id on public.gastos
  for each row execute function public.exigir_medio_no_credito('gasto.origen_invalido');
create trigger reglas_periodicas_medio_no_credito
  before insert or update of medio_id on public.reglas_periodicas
  for each row execute function public.exigir_medio_no_credito('regla.origen_invalido');
create trigger deudas_medio_no_credito
  before insert or update of medio_id on public.deudas
  for each row execute function public.exigir_medio_no_credito('deuda.origen_invalido');

-- Origen de un movimiento nuevo o editado: una bolsa activa o un medio directo activo (los
-- archivados solo si ya eran los de antes), canal opcional. Devuelve null o el sufijo del error.
create function public.error_origen(
  p_bolsa_id uuid, p_medio_id uuid, p_canal_id uuid,
  p_bolsa_ant uuid default null, p_medio_ant uuid default null, p_canal_ant uuid default null
)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when (p_bolsa_id is null) = (p_medio_id is null)
      or (p_bolsa_id is not null and p_bolsa_id is distinct from p_bolsa_ant and not exists (
            select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada))
      or (p_medio_id is not null and not exists (
            select 1 from public.formas_pago where id = p_medio_id and clase = 'medio'
               and clave_sistema is distinct from 'credito' and (not archivada or id = p_medio_ant)))
      then 'origen_invalido'
    when p_canal_id is not null and not exists (
            select 1 from public.formas_pago where id = p_canal_id and clase = 'canal'
               and (not archivada or id = p_canal_ant))
      then 'canal_invalido'
  end;
$$;

-- Id de la categoría del sistema con esa clave para quien llama.
create function public.categoria_sistema(p_clave text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id from public.categorias where clave_sistema = p_clave and user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------- tarjetas (S10)
-- Al crear una tarjeta se crea su categoría de deuda «Compra Tarjeta de Crédito {nombre}».
create function public.personas_categoria_tarjeta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tipo = 'tarjeta' and new.categoria_id is null then
    insert into public.categorias (user_id, nombre, icono, color, tipo)
    values (new.user_id, 'Compra Tarjeta de Crédito ' || new.nombre, 'credit-card', '#4343c8', 'deuda')
    returning id into new.categoria_id;
  end if;
  return new;
end;
$$;

create trigger personas_categoria_tarjeta
  before insert or update of tipo on public.personas
  for each row execute function public.personas_categoria_tarjeta();

-- Tarjetas que ya existían sin categoría.
update public.personas set tipo = tipo where tipo = 'tarjeta' and categoria_id is null;

-- Persona o entidad de quien llama para un préstamo o una deuda: la elegida (de ese tipo) o la
-- escrita, que se crea o se reactiva. Una tarjeta solo se crea aquí (no desde Listas).
create function public.persona_para(p_id uuid, p_nombre text, p_tipo text, p_prefijo text)
returns public.personas
language plpgsql
set search_path = ''
as $$
declare
  v public.personas;
  v_norm text := public.normalizar_nombre(p_nombre);
begin
  if p_id is not null then
    select * into v from public.personas where id = p_id and tipo = p_tipo;
    if not found then
      raise exception '%.persona_invalida', p_prefijo using errcode = 'P0001';
    end if;
    return v;
  end if;
  if coalesce(v_norm, '') = '' then
    raise exception '%.persona_vacia', p_prefijo using errcode = 'P0001';
  end if;
  if p_tipo = 'tarjeta' and p_nombre ~ '[0-9]{4}' then
    raise exception 'persona.digitos_tarjeta' using errcode = 'P0001';
  end if;
  select * into v from public.personas where nombre_normalizado = v_norm;
  if found then
    if v.tipo <> p_tipo then
      raise exception '%.persona_otro_tipo', p_prefijo using errcode = 'P0001';
    end if;
    if v.archivada then
      update public.personas set archivada = false where id = v.id returning * into v;
    end if;
    return v;
  end if;
  insert into public.personas (nombre, tipo) values (btrim(regexp_replace(p_nombre, '\s+', ' ', 'g')), p_tipo)
  returning * into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------- préstamos (S1 a S7)
-- Crea (p_id nulo) o edita un préstamo y su gasto *Préstamo realizado*, que descuenta del
-- presupuesto y del origen. Devuelve el id del préstamo.
create function public.guardar_prestamo(
  p_valor bigint,
  p_fecha date,
  p_persona_id uuid default null,
  p_persona_nombre text default null,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_fecha_acordada date default null,
  p_nota text default null,
  p_id uuid default null,
  p_hoy date default public.hoy_bogota()
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_gasto public.gastos;
  v_persona public.personas;
  v_cobrado bigint := 0;
  v_primer_cobro date;
  v_error text;
  v_id uuid;
begin
  if p_id is not null then
    perform 1 from public.prestamos where id = p_id for update;
    if not found then
      raise exception 'prestamo.no_existe' using errcode = 'P0002';
    end if;
    select * into v_gasto from public.gastos where prestamo_id = p_id;
    select coalesce(sum(valor), 0), min(fecha) into v_cobrado, v_primer_cobro
      from public.ingresos where prestamo_id = p_id;
  end if;

  if p_valor is null or p_valor <= 0 then
    raise exception 'prestamo.valor_invalido' using errcode = 'P0001';
  end if;
  if p_valor < v_cobrado then
    raise exception 'prestamo.monto_menor_cobrado' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha > p_hoy or p_fecha > v_primer_cobro then
    raise exception 'prestamo.fecha_invalida' using errcode = 'P0001';
  end if;
  if p_fecha_acordada < p_fecha then
    raise exception 'prestamo.fecha_acordada_invalida' using errcode = 'P0001';
  end if;
  v_error := public.error_origen(p_bolsa_id, p_medio_id, p_canal_id,
                                 v_gasto.bolsa_id, v_gasto.medio_id, v_gasto.canal_id);
  if v_error is not null then
    raise exception 'prestamo.%', v_error using errcode = 'P0001';
  end if;
  v_persona := public.persona_para(p_persona_id, p_persona_nombre, 'persona', 'prestamo');

  if p_id is null then
    insert into public.prestamos (persona_id, monto, fecha, nota, fecha_acordada)
    values (v_persona.id, p_valor, p_fecha, nullif(btrim(p_nota), ''), p_fecha_acordada)
    returning id into v_id;
    insert into public.gastos (titulo, fecha, valor, descripcion, categoria_id, categoria_nombre,
                               bolsa_id, medio_id, canal_id, prestamo_id)
    values (v_persona.nombre, p_fecha, p_valor, nullif(btrim(p_nota), ''),
            public.categoria_sistema('prestamo_realizado'), '', p_bolsa_id, p_medio_id, p_canal_id, v_id);
  else
    update public.prestamos
       set persona_id = v_persona.id, monto = p_valor, fecha = p_fecha, nota = nullif(btrim(p_nota), ''),
           fecha_acordada = p_fecha_acordada
     where id = p_id
    returning id into v_id;
    update public.gastos
       set titulo = v_persona.nombre, fecha = p_fecha, valor = p_valor, descripcion = nullif(btrim(p_nota), ''),
           bolsa_id = p_bolsa_id, medio_id = p_medio_id, canal_id = p_canal_id
     where prestamo_id = p_id;
  end if;
  return v_id;
end;
$$;

-- S3. Un pago es un ingreso *Cobro de préstamo* que no cuenta en las estadísticas, con bolsa
-- opcional y «Suma al presupuesto». Devuelve el id del ingreso.
create function public.registrar_cobro(
  p_prestamo_id uuid,
  p_valor bigint,
  p_fecha date,
  p_bolsa_id uuid default null,
  p_suma_presupuesto boolean default true,
  p_hoy date default public.hoy_bogota()
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  p public.prestamos;
  v_saldo bigint;
  v_id uuid;
begin
  select * into p from public.prestamos where id = p_prestamo_id for update;
  if not found then
    raise exception 'prestamo.no_existe' using errcode = 'P0002';
  end if;
  if p.no_recuperado then
    raise exception 'prestamo.no_recuperado' using errcode = 'P0001';
  end if;
  select saldo into v_saldo from public.estado_prestamos where prestamo_id = p.id;
  if p_valor is null or p_valor <= 0 then
    raise exception 'prestamo.valor_invalido' using errcode = 'P0001';
  end if;
  if p_valor > v_saldo then
    raise exception 'prestamo.pago_excede_saldo' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha < p.fecha or p_fecha > p_hoy then
    raise exception 'prestamo.fecha_pago_invalida' using errcode = 'P0001';
  end if;
  if p_bolsa_id is not null and not exists (
       select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada) then
    raise exception 'prestamo.bolsa_invalida' using errcode = 'P0001';
  end if;
  insert into public.ingresos (titulo, fecha, valor, categoria_id, categoria_nombre, bolsa_id,
                               suma_presupuesto, cuenta_estadisticas, prestamo_id)
  values ((select nombre from public.personas where id = p.persona_id), p_fecha, p_valor,
          public.categoria_sistema('cobro_prestamo'), '', p_bolsa_id, coalesce(p_suma_presupuesto, false),
          false, p.id)
  returning id into v_id;
  return v_id;
end;
$$;

-- S5. Marca o desmarca «No recuperado»: solo cambia el estado.
create function public.marcar_no_recuperado(p_prestamo_id uuid, p_no_recuperado boolean default true)
returns public.prestamos
language plpgsql
set search_path = ''
as $$
declare
  p public.prestamos;
begin
  select * into p from public.prestamos where id = p_prestamo_id for update;
  if not found then
    raise exception 'prestamo.no_existe' using errcode = 'P0002';
  end if;
  if p_no_recuperado and (select saldo from public.estado_prestamos where prestamo_id = p.id) = 0 then
    raise exception 'prestamo.ya_pagado' using errcode = 'P0001';
  end if;
  update public.prestamos set no_recuperado = coalesce(p_no_recuperado, false)
   where id = p.id returning * into p;
  return p;
end;
$$;

-- S7. Borra el préstamo, su gasto y sus cobros. La persona se conserva.
create function public.eliminar_prestamo(p_prestamo_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.prestamos where id = p_prestamo_id for update;
  if not found then
    raise exception 'prestamo.no_existe' using errcode = 'P0002';
  end if;
  delete from public.ingresos where prestamo_id = p_prestamo_id;
  delete from public.gastos where prestamo_id = p_prestamo_id;
  delete from public.prestamos where id = p_prestamo_id;
end;
$$;

-- Lista de préstamos de la pantalla: estado derivado más persona, nota y origen del gasto.
create view public.prestamos_lista
with (security_invoker = true)
as
select e.prestamo_id as id, e.persona_id, pe.nombre as persona_nombre, e.monto, e.fecha, e.fecha_acordada,
       e.no_recuperado, e.cobrado, e.saldo, e.estado, p.nota, p.created_at,
       g.id as gasto_id, g.bolsa_id, g.medio_id, g.canal_id,
       coalesce(b.nombre, m.nombre) as origen_nombre, cn.nombre as canal_nombre,
       (select count(*)::integer from public.ingresos i where i.prestamo_id = p.id) as cobros
  from public.estado_prestamos e
  join public.prestamos p on p.id = e.prestamo_id
  join public.personas pe on pe.id = e.persona_id
  left join public.gastos g on g.prestamo_id = p.id
  left join public.bolsas b on b.id = g.bolsa_id
  left join public.formas_pago m on m.id = g.medio_id
  left join public.formas_pago cn on cn.id = g.canal_id;

-- ---------------------------------------------------------------- deudas: cálculo
-- El plan original solo se valida al crear la deuda: después las cuotas se replanifican.
drop trigger deudas_validar_cuotas on public.deudas;
create trigger deudas_validar_cuotas
  before insert on public.deudas
  for each row execute function public.deudas_validar_cuotas();

-- Saldo y estado (3.8): lo pagado son las cuotas pagadas por lo que costó su gasto confirmado o,
-- si se pagaron antes de la app (S12), por su valor. Las deudas eliminadas no salen.
create or replace view public.estado_deudas
with (security_invoker = on)
as
select t.*,
       t.total_pagar - t.pagado_cuotas - t.abonos as saldo,
       case when t.total_pagar - t.pagado_cuotas - t.abonos <= 0 then 'pagada' else 'activa' end as estado
  from (
    select d.id as deuda_id, d.user_id, d.persona_id, d.total_pagar, d.num_cuotas,
           coalesce((select sum(coalesce(g.valor, c.valor)) from public.cuotas_deuda c
                       left join public.gastos g on g.cuota_id = c.id and g.estado = 'confirmado'
                      where c.deuda_id = d.id and c.pagada_at is not null), 0)::bigint as pagado_cuotas,
           coalesce((select sum(a.valor) from public.abonos_deuda a where a.deuda_id = d.id), 0)::bigint as abonos,
           (select count(*)::integer from public.cuotas_deuda c
             where c.deuda_id = d.id and c.pagada_at is not null) as cuotas_pagadas,
           (select min(c.fecha) from public.cuotas_deuda c
             where c.deuda_id = d.id and c.pagada_at is null) as proxima_cuota,
           (select max(c.fecha) from public.cuotas_deuda c
             where c.deuda_id = d.id and c.pagada_at is null) as fecha_ultima_cuota
      from public.deudas d
     where d.eliminada_at is null
  ) t;

-- Crea los gastos pendientes de las cuotas de una deuda que llegaron hasta p_hoy y devuelve
-- cuántos. Título: el de la deuda (o la entidad); categoría, origen, canal y «afecta el
-- presupuesto»: los de la deuda. Sin duplicar (unique (cuota_id)). Corre como quien llama.
create function public.generar_cuotas_deuda(p_deuda_id uuid, p_hoy date default public.hoy_bogota())
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_total integer;
begin
  insert into public.gastos (user_id, titulo, fecha, valor, estado, afecta_presupuesto, categoria_id,
                             categoria_nombre, bolsa_id, medio_id, canal_id, cuota_id)
  select c.user_id, coalesce(d.titulo, p.nombre), c.fecha, c.valor, 'pendiente', d.afecta_presupuesto,
         d.categoria_id, '', d.bolsa_id, d.medio_id, d.canal_id, c.id
    from public.cuotas_deuda c
    join public.deudas d on d.id = c.deuda_id
    join public.personas p on p.id = d.persona_id
   where d.id = p_deuda_id and d.eliminada_at is null and c.fecha <= p_hoy and c.pagada_at is null
     and not exists (select 1 from public.gastos g where g.cuota_id = c.id)
  on conflict (cuota_id) do nothing;
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

-- La tarea diaria usa la misma generación para las deudas vivas del usuario.
create or replace function public.generar_cuotas_de(p_user_id uuid, p_hoy date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  -- Red de seguridad: deudas que quedaron sin plan de cuotas.
  perform public.generar_plan_cuotas(d.id)
     from public.deudas d
    where d.user_id = p_user_id and d.eliminada_at is null
      and not exists (select 1 from public.cuotas_deuda c where c.deuda_id = d.id);
  for v_id in select id from public.deudas where user_id = p_user_id and eliminada_at is null loop
    v_total := v_total + public.generar_cuotas_deuda(v_id, p_hoy);
  end loop;
  return v_total;
end;
$$;

-- S17. Vuelve a crear las cuotas sin pagar a partir del saldo, numeradas después de las pagadas:
--   'plazo': cuotas del valor actual y la última con la diferencia;
--   'cuota': el mismo número de cuotas restantes, valor = saldo ÷ cuotas hacia abajo, la última
--            con la diferencia;
--   'fijo':  el número de cuotas y el valor que tiene la deuda (al editarla).
-- La primera cae en el primer día de pago después de la última cuota pagada (o de la fecha de la
-- deuda). Borra los pendientes de las cuotas sin pagar y crea los que ya tocan.
create function public.replanificar_cuotas(p_deuda_id uuid, p_modo text, p_hoy date default public.hoy_bogota())
returns integer
language plpgsql
set search_path = ''
as $$
declare
  d public.deudas;
  v_saldo bigint;
  v_pagadas integer;
  v_restantes integer;
  v_base date;
  v_primera date;
  v_n integer;
  v_valor bigint;
begin
  select * into d from public.deudas where id = p_deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  select saldo, cuotas_pagadas into v_saldo, v_pagadas from public.estado_deudas where deuda_id = d.id;
  select count(*) into v_restantes from public.cuotas_deuda where deuda_id = d.id and pagada_at is null;
  select max(fecha) into v_base from public.cuotas_deuda where deuda_id = d.id and pagada_at is not null;
  v_base := coalesce(v_base, d.fecha);

  delete from public.gastos g using public.cuotas_deuda c
   where g.cuota_id = c.id and c.deuda_id = d.id and c.pagada_at is null and g.estado = 'pendiente';
  delete from public.cuotas_deuda where deuda_id = d.id and pagada_at is null;

  if v_saldo <= 0 then
    update public.deudas set num_cuotas = greatest(v_pagadas, 1) where id = d.id;
    return 0;
  end if;

  case p_modo
    when 'plazo' then
      v_valor := least(d.valor_cuota, v_saldo);
      v_n := ceil(v_saldo::numeric / v_valor)::integer;
    when 'cuota' then
      v_n := least(greatest(v_restantes, 1), v_saldo)::integer;
      v_valor := v_saldo / v_n;
    when 'fijo' then
      v_n := d.num_cuotas - v_pagadas;
      v_valor := d.valor_cuota;
      if v_n < 1 then
        raise exception 'deuda.cuotas_invalidas' using errcode = 'P0001';
      end if;
      if (v_n - 1) * v_valor > v_saldo then
        raise exception 'deuda.cuotas_exceden_total' using errcode = 'P0001';
      end if;
    else
      raise exception 'deuda.modo_invalido' using errcode = 'P0001';
  end case;

  v_primera := public.primera_fecha_serie_desde('mensual', 1, d.dia_pago, v_base, v_base + 1);
  insert into public.cuotas_deuda (user_id, deuda_id, numero, fecha, valor)
  select d.user_id, d.id, v_pagadas + k,
         public.fecha_serie('mensual', 1, d.dia_pago, v_primera, k - 1),
         case when k = v_n then v_saldo - (v_n - 1) * v_valor else v_valor end
    from generate_series(1, v_n) k;
  update public.deudas set num_cuotas = v_pagadas + v_n, valor_cuota = v_valor where id = d.id;
  perform public.generar_cuotas_deuda(d.id, p_hoy);
  return v_n;
end;
$$;

-- ---------------------------------------------------------------- deudas: guardar (S9 a S13, S18)
-- Crea (p_id nulo) o edita una deuda. p_tipo: 'credito' (entidad tipo banco), 'tarjeta' o 'persona'.
-- Al crear: plan de cuotas, p_cuotas_pagadas cuotas pagadas antes de la app (por defecto las que
-- caen antes del período en curso), dinero recibido opcional y pendientes que ya tocan.
-- Al editar: los datos aplican a lo que se genere después; si cambia el plan, se replanifica.
create function public.guardar_deuda(
  p_tipo text,
  p_titulo text,
  p_fecha date,
  p_total bigint,
  p_num_cuotas integer,
  p_valor_cuota bigint,
  p_dia_pago integer,
  p_persona_id uuid default null,
  p_persona_nombre text default null,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_afecta_presupuesto boolean default true,
  p_nota text default null,
  p_cuotas_pagadas integer default null,
  p_recibido_valor bigint default null,
  p_recibido_bolsa_id uuid default null,
  p_recibido_suma boolean default false,
  p_id uuid default null,
  p_hoy date default public.hoy_bogota()
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_old public.deudas;
  v_est public.estado_deudas;
  v_persona public.personas;
  v_tipo_persona text;
  v_categoria uuid;
  v_error text;
  v_pagadas integer;
  v_id uuid;
begin
  if p_id is not null then
    select * into v_old from public.deudas where id = p_id and eliminada_at is null for update;
    if not found then
      raise exception 'deuda.no_existe' using errcode = 'P0002';
    end if;
    select * into v_est from public.estado_deudas where deuda_id = p_id;
  end if;

  v_tipo_persona := case p_tipo when 'credito' then 'banco' when 'tarjeta' then 'tarjeta'
                                when 'persona' then 'persona' end;
  if v_tipo_persona is null then
    raise exception 'deuda.tipo_invalido' using errcode = 'P0001';
  end if;
  if coalesce(btrim(p_titulo), '') = '' then
    raise exception 'deuda.titulo_vacio' using errcode = 'P0001';
  end if;
  if p_titulo ~ '[0-9]{4}' or coalesce(p_nota, '') ~ '[0-9]{4}' then
    raise exception 'deuda.digitos' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha > p_hoy then
    raise exception 'deuda.fecha_invalida' using errcode = 'P0001';
  end if;
  if p_total is null or p_total <= 0 then
    raise exception 'deuda.total_invalido' using errcode = 'P0001';
  end if;
  if p_num_cuotas is null or p_num_cuotas < 1 or p_num_cuotas <= coalesce(v_est.cuotas_pagadas, 0) then
    raise exception 'deuda.cuotas_invalidas' using errcode = 'P0001';
  end if;
  if p_valor_cuota is null or p_valor_cuota <= 0 then
    raise exception 'deuda.valor_cuota_invalido' using errcode = 'P0001';
  end if;
  if p_dia_pago is null or p_dia_pago not between 1 and 31 then
    raise exception 'deuda.dia_invalido' using errcode = 'P0001';
  end if;
  if p_id is null and (p_num_cuotas - 1) * p_valor_cuota > p_total then
    raise exception 'deuda.cuotas_exceden_total' using errcode = 'P0001';
  end if;
  if p_id is not null and p_total < v_est.pagado_cuotas + v_est.abonos then
    raise exception 'deuda.total_menor_pagado' using errcode = 'P0001';
  end if;
  v_error := public.error_origen(p_bolsa_id, p_medio_id, p_canal_id, v_old.bolsa_id, v_old.medio_id, v_old.canal_id);
  if v_error is not null then
    raise exception 'deuda.%', v_error using errcode = 'P0001';
  end if;

  v_persona := public.persona_para(p_persona_id, p_persona_nombre, v_tipo_persona, 'deuda');
  if v_tipo_persona = 'tarjeta' then
    v_categoria := v_persona.categoria_id;
    if v_categoria is null or not exists (select 1 from public.categorias where id = v_categoria and not archivada) then
      update public.personas set categoria_id = null where id = v_persona.id;
      update public.personas set tipo = tipo where id = v_persona.id returning categoria_id into v_categoria;
    end if;
  else
    v_categoria := public.categoria_sistema('pago_prestamos');
  end if;

  if p_id is null then
    insert into public.deudas (persona_id, categoria_id, titulo, fecha, total_pagar, num_cuotas, valor_cuota,
                               dia_pago, bolsa_id, medio_id, canal_id, afecta_presupuesto, nota)
    values (v_persona.id, v_categoria, btrim(p_titulo), p_fecha, p_total, p_num_cuotas, p_valor_cuota,
            p_dia_pago, p_bolsa_id, p_medio_id, p_canal_id, coalesce(p_afecta_presupuesto, true),
            nullif(btrim(p_nota), ''))
    returning id into v_id;
    perform public.generar_plan_cuotas(v_id);

    -- S12. Cuotas ya pagadas antes de la app: por defecto, las anteriores al período en curso.
    v_pagadas := coalesce(p_cuotas_pagadas, (
      select count(*) from public.cuotas_deuda
       where deuda_id = v_id and fecha < (select desde from public.periodo_en(p_hoy))));
    if v_pagadas < 0 or v_pagadas >= p_num_cuotas then
      raise exception 'deuda.cuotas_pagadas_invalidas' using errcode = 'P0001';
    end if;
    update public.cuotas_deuda set pagada_at = now() where deuda_id = v_id and numero <= v_pagadas;

    -- S13. Dinero recibido: *Ingreso por préstamo*, fuera de las estadísticas.
    if p_recibido_valor is not null then
      if p_tipo = 'tarjeta' then
        raise exception 'deuda.recibido_tarjeta' using errcode = 'P0001';
      end if;
      if p_recibido_valor <= 0 then
        raise exception 'deuda.recibido_invalido' using errcode = 'P0001';
      end if;
      if p_recibido_bolsa_id is not null and not exists (
           select 1 from public.bolsas where id = p_recibido_bolsa_id and forma_pago_id is not null and not archivada) then
        raise exception 'deuda.bolsa_invalida' using errcode = 'P0001';
      end if;
      insert into public.ingresos (titulo, fecha, valor, categoria_id, categoria_nombre, bolsa_id,
                                   suma_presupuesto, cuenta_estadisticas, deuda_id)
      values (btrim(p_titulo), p_fecha, p_recibido_valor, public.categoria_sistema('ingreso_prestamo'), '',
              p_recibido_bolsa_id, coalesce(p_recibido_suma, false), false, v_id);
    end if;
    perform public.generar_cuotas_deuda(v_id, p_hoy);
  else
    update public.deudas
       set persona_id = v_persona.id, categoria_id = v_categoria, titulo = btrim(p_titulo), fecha = p_fecha,
           total_pagar = p_total, num_cuotas = p_num_cuotas, valor_cuota = p_valor_cuota, dia_pago = p_dia_pago,
           bolsa_id = p_bolsa_id, medio_id = p_medio_id, canal_id = p_canal_id,
           afecta_presupuesto = coalesce(p_afecta_presupuesto, true), nota = nullif(btrim(p_nota), '')
     where id = p_id
    returning id into v_id;
    if (p_total, p_num_cuotas, p_valor_cuota, p_dia_pago)
       is distinct from (v_old.total_pagar, v_old.num_cuotas, v_old.valor_cuota, v_old.dia_pago::integer) then
      perform public.replanificar_cuotas(v_id, 'fijo', p_hoy);
    end if;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- cuotas y abonos (S14 a S16)
-- S15. Confirma la cuota de un gasto pendiente con su valor (o otro) y su origen (o otro, solo para
-- esta cuota). Si el valor cambia, las cuotas que faltan se replanifican para que el total cuadre.
create function public.confirmar_cuota(
  p_gasto_id uuid,
  p_valor bigint default null,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_hoy date default public.hoy_bogota()
)
returns public.gastos
language plpgsql
set search_path = ''
as $$
declare
  g public.gastos;
  c public.cuotas_deuda;
  v_saldo bigint;
  v_error text;
  v_otro_origen boolean := p_bolsa_id is not null or p_medio_id is not null;
begin
  select * into g from public.gastos where id = p_gasto_id for update;
  if not found or g.cuota_id is null then
    raise exception 'gasto.no_existe' using errcode = 'P0002';
  end if;
  if g.estado <> 'pendiente' then
    raise exception 'pendiente.ya_confirmado' using errcode = 'P0001';
  end if;
  select * into c from public.cuotas_deuda where id = g.cuota_id for update;
  select saldo into v_saldo from public.estado_deudas where deuda_id = c.deuda_id;
  if p_valor is not null and p_valor <= 0 then
    raise exception 'gasto.valor_invalido' using errcode = 'P0001';
  end if;
  if coalesce(p_valor, g.valor) > v_saldo then
    raise exception 'deuda.pago_excede_saldo' using errcode = 'P0001';
  end if;
  if v_otro_origen then
    v_error := public.error_origen(p_bolsa_id, p_medio_id, p_canal_id, g.bolsa_id, g.medio_id, g.canal_id);
    if v_error is not null then
      raise exception 'deuda.%', v_error using errcode = 'P0001';
    end if;
  end if;

  update public.gastos
     set estado = 'confirmado', valor = coalesce(p_valor, valor),
         bolsa_id = case when v_otro_origen then p_bolsa_id else bolsa_id end,
         medio_id = case when v_otro_origen then p_medio_id else medio_id end,
         canal_id = case when v_otro_origen then p_canal_id else canal_id end
   where id = g.id
  returning * into g;
  update public.cuotas_deuda set pagada_at = now() where id = c.id;
  if g.valor <> c.valor then
    perform public.replanificar_cuotas(c.deuda_id, 'plazo', p_hoy);
  end if;
  return g;
end;
$$;

-- La de la Etapa 8, pero una cuota se confirma con confirmar_cuota (replanifica si cambia el valor).
create or replace function public.confirmar_gasto_pendiente(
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
  if g.cuota_id is not null then
    return public.confirmar_cuota(p_gasto_id, p_valor);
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

  if p_en_adelante and p_valor is not null and g.regla_id is not null then
    update public.reglas_periodicas set valor = p_valor where id = g.regla_id;
  end if;
  return g;
end;
$$;

-- S16. Abono extraordinario: se guarda, genera su gasto (categoría y «afecta el presupuesto» de la
-- deuda) y replanifica las cuotas reduciendo el plazo o la cuota. Devuelve el id del abono.
create function public.registrar_abono(
  p_deuda_id uuid,
  p_valor bigint,
  p_fecha date,
  p_modo text,
  p_bolsa_id uuid default null,
  p_medio_id uuid default null,
  p_canal_id uuid default null,
  p_hoy date default public.hoy_bogota()
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  d public.deudas;
  v_saldo bigint;
  v_error text;
  v_id uuid;
begin
  select * into d from public.deudas where id = p_deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  select saldo into v_saldo from public.estado_deudas where deuda_id = d.id;
  if p_valor is null or p_valor <= 0 then
    raise exception 'deuda.abono_invalido' using errcode = 'P0001';
  end if;
  if p_valor > v_saldo then
    raise exception 'deuda.abono_excede_saldo' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha < d.fecha or p_fecha > p_hoy then
    raise exception 'deuda.fecha_abono_invalida' using errcode = 'P0001';
  end if;
  if p_modo is null or p_modo not in ('plazo', 'cuota') then
    raise exception 'deuda.modo_invalido' using errcode = 'P0001';
  end if;
  v_error := public.error_origen(p_bolsa_id, p_medio_id, p_canal_id);
  if v_error is not null then
    raise exception 'deuda.%', v_error using errcode = 'P0001';
  end if;

  insert into public.abonos_deuda (deuda_id, fecha, valor) values (d.id, p_fecha, p_valor)
  returning id into v_id;
  insert into public.gastos (titulo, fecha, valor, afecta_presupuesto, categoria_id, categoria_nombre,
                             bolsa_id, medio_id, canal_id, abono_id)
  select coalesce(d.titulo, p.nombre), p_fecha, p_valor, d.afecta_presupuesto, d.categoria_id, '',
         p_bolsa_id, p_medio_id, p_canal_id, v_id
    from public.personas p where p.id = d.persona_id;
  perform public.replanificar_cuotas(d.id, p_modo, p_hoy);
  return v_id;
end;
$$;

-- S20. Borra las cuotas sin pagar y sus pendientes. Si queda historial (cuotas pagadas, abonos o
-- dinero recibido), la marca como eliminada; si no, la borra.
create function public.eliminar_deuda(p_deuda_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.deudas where id = p_deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  delete from public.gastos g using public.cuotas_deuda c
   where g.cuota_id = c.id and c.deuda_id = p_deuda_id and g.estado <> 'confirmado';
  delete from public.cuotas_deuda where deuda_id = p_deuda_id and pagada_at is null;
  if exists (select 1 from public.cuotas_deuda where deuda_id = p_deuda_id)
     or exists (select 1 from public.abonos_deuda where deuda_id = p_deuda_id)
     or exists (select 1 from public.ingresos where deuda_id = p_deuda_id) then
    update public.deudas set eliminada_at = now() where id = p_deuda_id;
  else
    delete from public.deudas where id = p_deuda_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------- deudas: consultas (S19, S21)
-- Deudas vivas de la pantalla, con su tipo, entidad, origen, avance y cuotas por confirmar.
create view public.deudas_lista
with (security_invoker = true)
as
select d.id, d.created_at, d.titulo, d.fecha, d.total_pagar, d.num_cuotas, d.valor_cuota, d.dia_pago,
       d.afecta_presupuesto, d.nota, d.persona_id, pe.nombre as persona_nombre,
       case pe.tipo when 'banco' then 'credito' else pe.tipo end as tipo,
       d.categoria_id, d.bolsa_id, d.medio_id, d.canal_id,
       coalesce(b.nombre, m.nombre) as origen_nombre, cn.nombre as canal_nombre,
       e.pagado_cuotas, e.abonos, e.cuotas_pagadas, e.proxima_cuota, e.fecha_ultima_cuota, e.saldo, e.estado,
       (select c.valor from public.cuotas_deuda c
         where c.deuda_id = d.id and c.pagada_at is null order by c.numero limit 1) as valor_proxima,
       (select count(*)::integer from public.gastos g join public.cuotas_deuda c on c.id = g.cuota_id
         where c.deuda_id = d.id and g.estado = 'pendiente') as por_confirmar,
       (select count(*)::integer from public.ingresos i where i.deuda_id = d.id) as recibidos
  from public.deudas d
  join public.estado_deudas e on e.deuda_id = d.id
  join public.personas pe on pe.id = d.persona_id
  left join public.bolsas b on b.id = d.bolsa_id
  left join public.formas_pago m on m.id = d.medio_id
  left join public.formas_pago cn on cn.id = d.canal_id;

-- Cuotas por confirmar de quien llama, de la más antigua a la más nueva (S14).
create function public.cuotas_por_confirmar()
returns table (
  id uuid, titulo text, fecha date, valor bigint, deuda_id uuid, numero integer, num_cuotas integer,
  persona_nombre text, bolsa_id uuid, medio_id uuid, canal_id uuid, origen_nombre text, canal_nombre text,
  afecta_presupuesto boolean, saldo bigint
)
language sql
stable
set search_path = ''
as $$
  select g.id, g.titulo, g.fecha, g.valor, d.id, c.numero, d.num_cuotas, pe.nombre, g.bolsa_id, g.medio_id,
         g.canal_id, coalesce(b.nombre, m.nombre), cn.nombre, g.afecta_presupuesto, e.saldo
    from public.gastos g
    join public.cuotas_deuda c on c.id = g.cuota_id
    join public.deudas d on d.id = c.deuda_id
    join public.estado_deudas e on e.deuda_id = d.id
    join public.personas pe on pe.id = d.persona_id
    left join public.bolsas b on b.id = g.bolsa_id
    left join public.formas_pago m on m.id = g.medio_id
    left join public.formas_pago cn on cn.id = g.canal_id
   where g.estado = 'pendiente'
   order by g.fecha, c.numero, g.id;
$$;

-- ---------------------------------------------------------------- Gastos (S8, S14)
-- Como en la Etapa 8, más el préstamo, la deuda y la cuota de cada gasto para su insignia y menú.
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
  prestamo_id uuid, deuda_id uuid, cuota_numero integer, num_cuotas integer, entidad_nombre text,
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
         (g.cuota_id is not null or g.prestamo_id is not null or g.abono_id is not null),
         g.estado, g.regla_id, r.frecuencia,
         g.prestamo_id, d.id, cu.numero, d.num_cuotas, pe.nombre,
         count(*) over (),
         count(*) filter (where g.estado = 'confirmado') over (),
         coalesce(sum(g.valor) filter (where g.estado = 'confirmado') over (), 0)::bigint
    from public.gastos g
    cross join t
    left join public.reglas_periodicas r on r.id = g.regla_id
    left join public.cuotas_deuda cu on cu.id = g.cuota_id
    left join public.abonos_deuda a on a.id = g.abono_id
    left join public.deudas d on d.id = coalesce(cu.deuda_id, a.deuda_id)
    left join public.personas pe on pe.id = d.persona_id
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

-- El gasto de un abono también es de otro módulo (S8, S16).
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
  if g.cuota_id is not null or g.prestamo_id is not null or g.abono_id is not null then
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

-- ---------------------------------------------------------------- cierre (S23)
-- Lo de la Etapa 6A más el detalle de lo pendiente: préstamos por cobrar (persona y saldo) y deudas
-- con cuotas sin pagar (título, entidad, próxima cuota, su valor, cuotas restantes y saldo).
create or replace function public.resumen_completo(p_periodo_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select public.resumen_dinero(p.id) || jsonb_build_object(
    'prestamos_por_cobrar', (
      select jsonb_build_object('cantidad', count(*), 'saldo', coalesce(sum(e.saldo), 0))
        from public.estado_prestamos e
       where e.user_id = p.user_id and e.fecha <= p.fecha_fin
         and e.estado in ('pendiente', 'parcial')),
    'prestamos_detalle', coalesce((
      select jsonb_agg(jsonb_build_object('persona', pe.nombre, 'saldo', e.saldo) order by e.fecha, pe.nombre)
        from public.estado_prestamos e join public.personas pe on pe.id = e.persona_id
       where e.user_id = p.user_id and e.fecha <= p.fecha_fin
         and e.estado in ('pendiente', 'parcial')), '[]'::jsonb),
    'cuotas_pendientes', (
      select jsonb_build_object('cantidad', count(*), 'valor', coalesce(sum(c.valor), 0))
        from public.cuotas_deuda c
       where c.user_id = p.user_id and c.pagada_at is null),
    'cuotas_detalle', coalesce((
      select jsonb_agg(jsonb_build_object('titulo', coalesce(d.titulo, pe.nombre), 'entidad', pe.nombre,
                                          'fecha', x.fecha, 'valor', x.valor, 'restantes', x.restantes,
                                          'saldo', e.saldo) order by x.fecha, d.titulo)
        from public.deudas d
        join public.personas pe on pe.id = d.persona_id
        join public.estado_deudas e on e.deuda_id = d.id
        join lateral (
          select min(c.fecha) as fecha, count(*) as restantes,
                 (array_agg(c.valor order by c.numero))[1] as valor
            from public.cuotas_deuda c where c.deuda_id = d.id and c.pagada_at is null
        ) x on x.restantes > 0
       where d.user_id = p.user_id), '[]'::jsonb))
  from public.periodos p
  where p.id = p_periodo_id;
$$;

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.formas_pago_clave_credito(), public.exigir_medio_no_credito(), public.personas_categoria_tarjeta()
  from public, anon, authenticated;

revoke all on public.prestamos_lista, public.deudas_lista from public, anon, authenticated;
grant select on public.prestamos_lista, public.deudas_lista to authenticated;

revoke all on function
  public.error_origen(uuid, uuid, uuid, uuid, uuid, uuid),
  public.categoria_sistema(text),
  public.persona_para(uuid, text, text, text),
  public.guardar_prestamo(bigint, date, uuid, text, uuid, uuid, uuid, date, text, uuid, date),
  public.registrar_cobro(uuid, bigint, date, uuid, boolean, date),
  public.marcar_no_recuperado(uuid, boolean),
  public.eliminar_prestamo(uuid),
  public.generar_cuotas_deuda(uuid, date),
  public.replanificar_cuotas(uuid, text, date),
  public.guardar_deuda(text, text, date, bigint, integer, bigint, integer, uuid, text, uuid, uuid, uuid, boolean, text, integer, bigint, uuid, boolean, uuid, date),
  public.confirmar_cuota(uuid, bigint, uuid, uuid, uuid, date),
  public.registrar_abono(uuid, bigint, date, text, uuid, uuid, uuid, date),
  public.eliminar_deuda(uuid),
  public.cuotas_por_confirmar(),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)
  from public, anon;
grant execute on function
  public.error_origen(uuid, uuid, uuid, uuid, uuid, uuid),
  public.categoria_sistema(text),
  public.persona_para(uuid, text, text, text),
  public.guardar_prestamo(bigint, date, uuid, text, uuid, uuid, uuid, date, text, uuid, date),
  public.registrar_cobro(uuid, bigint, date, uuid, boolean, date),
  public.marcar_no_recuperado(uuid, boolean),
  public.eliminar_prestamo(uuid),
  public.generar_cuotas_deuda(uuid, date),
  public.replanificar_cuotas(uuid, text, date),
  public.guardar_deuda(text, text, date, bigint, integer, bigint, integer, uuid, text, uuid, uuid, uuid, boolean, text, integer, bigint, uuid, boolean, uuid, date),
  public.confirmar_cuota(uuid, bigint, uuid, uuid, uuid, date),
  public.registrar_abono(uuid, bigint, date, text, uuid, uuid, uuid, date),
  public.eliminar_deuda(uuid),
  public.cuotas_por_confirmar(),
  public.buscar_gastos(date, date, uuid[], uuid[], uuid, bigint, bigint, text, text, integer, integer)
  to authenticated;
