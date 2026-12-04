-- Etapa 9 · T5b: corregir lo registrado en préstamos y deudas (issue #14, S26 a S29).
-- S26 editar o eliminar un pago recibido de un préstamo; S27 deshacer la confirmación de la última
-- cuota pagada; S28 eliminar un abono; S29 agregar, editar o eliminar el dinero recibido de una deuda.
-- Más lo de la revisión: sin cuota de $1 por redondeo al replanificar por plazo, cuotas confirmadas en
-- orden y dinero recibido con la fecha y el título de su deuda.
-- Todo corre con los permisos de quien llama (RLS). Errores P0001 (regla) o P0002 (no existe).
-- Nunca UPDATE ni DELETE sin WHERE: safeupdate los rechaza en el proyecto real.

-- S28. El abono recuerda si redujo el plazo o la cuota, para deshacerlo igual.
alter table public.abonos_deuda
  add column modo text check (modo in ('plazo', 'cuota'));

-- La de la T1 guardando el modo del abono.
create or replace function public.registrar_abono(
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

  insert into public.abonos_deuda (deuda_id, fecha, valor, modo) values (d.id, p_fecha, p_valor, p_modo)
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

-- ---------------------------------------------------------------- reglas de la revisión
-- S27, S28. En «plazo», el redondeo de una división no crea una cuota de más: deshacer una cuota o
-- eliminar un abono en un plan de 1.000.000 en 3 vuelve a 333.333, 333.333 y 333.334.
create or replace function public.replanificar_cuotas(p_deuda_id uuid, p_modo text, p_hoy date default public.hoy_bogota())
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
      -- Un sobrante menor que el número de cuotas es el redondeo de una división (la última del
      -- plan lleva la diferencia): va en la última cuota y no crea una cuota de $1.
      v_n := (v_saldo / v_valor)::integer;
      if v_saldo % v_valor >= greatest(v_n, 1) then
        v_n := v_n + 1;
      end if;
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

-- Las cuotas se confirman en orden (si no, replanificar choca con la numeración).
create or replace function public.confirmar_cuota(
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
  -- Las cuotas se confirman en orden: así la numeración del plan nunca se cruza.
  if exists (select 1 from public.cuotas_deuda x
              where x.deuda_id = c.deuda_id and x.pagada_at is null and x.numero < c.numero) then
    raise exception 'deuda.cuota_anterior_pendiente' using errcode = 'P0001';
  end if;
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

-- S29. El dinero recibido sigue la fecha y el título de su deuda, y una deuda con dinero recibido
-- no pasa a ser de tarjeta.
create function public.deudas_sincronizar_recibido()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.ingresos where deuda_id = new.id) then
    if (select tipo from public.personas where id = new.persona_id) = 'tarjeta' then
      raise exception 'deuda.recibido_tarjeta' using errcode = 'P0001';
    end if;
    update public.ingresos
       set fecha = new.fecha, titulo = coalesce(new.titulo, titulo)
     where deuda_id = new.id and (fecha, titulo) is distinct from (new.fecha, coalesce(new.titulo, titulo));
  end if;
  return new;
end;
$$;
create trigger deudas_sincronizar_recibido
  after update of fecha, titulo, persona_id on public.deudas
  for each row execute function public.deudas_sincronizar_recibido();

-- ---------------------------------------------------------------- préstamos (S26)
-- Corrige un pago recibido: valor hasta el saldo más lo que ya era este pago, fecha entre la del
-- préstamo y hoy, bolsa (o ninguna) y «Suma al presupuesto». La bolsa que ya tenía se acepta
-- aunque esté archivada. Devuelve el id del ingreso.
create function public.editar_cobro(
  p_ingreso_id uuid,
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
  i public.ingresos;
  p public.prestamos;
  v_saldo bigint;
begin
  select * into i from public.ingresos where id = p_ingreso_id and prestamo_id is not null for update;
  if not found then
    raise exception 'prestamo.pago_no_existe' using errcode = 'P0002';
  end if;
  select * into p from public.prestamos where id = i.prestamo_id for update;
  select saldo into v_saldo from public.estado_prestamos where prestamo_id = p.id;
  if p_valor is null or p_valor <= 0 then
    raise exception 'prestamo.valor_invalido' using errcode = 'P0001';
  end if;
  if p.no_recuperado and p_valor > i.valor then
    raise exception 'prestamo.no_recuperado' using errcode = 'P0001';
  end if;
  if p_valor > v_saldo + i.valor then
    raise exception 'prestamo.pago_excede_saldo' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha < p.fecha or p_fecha > p_hoy then
    raise exception 'prestamo.fecha_pago_invalida' using errcode = 'P0001';
  end if;
  if p_bolsa_id is distinct from i.bolsa_id and p_bolsa_id is not null and not exists (
       select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada) then
    raise exception 'prestamo.bolsa_invalida' using errcode = 'P0001';
  end if;
  update public.ingresos
     set valor = p_valor, fecha = p_fecha, bolsa_id = p_bolsa_id,
         suma_presupuesto = coalesce(p_suma_presupuesto, false)
   where id = i.id;
  return i.id;
end;
$$;

-- Quita un pago recibido: el saldo del préstamo vuelve a subir.
create function public.eliminar_cobro(p_ingreso_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.ingresos where id = p_ingreso_id and prestamo_id is not null for update;
  if not found then
    raise exception 'prestamo.pago_no_existe' using errcode = 'P0002';
  end if;
  delete from public.ingresos where id = p_ingreso_id;
end;
$$;

-- ---------------------------------------------------------------- deudas (S27 a S29)
-- S27. Deshace la confirmación de la última cuota pagada desde la app (la de número mayor y con
-- gasto confirmado): borra su gasto, la cuota vuelve a estar sin pagar y las que faltan se
-- replanifican por plazo; como su fecha ya llegó, vuelve a quedar por confirmar con el valor del plan.
-- Recibe el gasto de la cuota. Devuelve el id del nuevo gasto pendiente.
create function public.deshacer_cuota(p_gasto_id uuid, p_hoy date default public.hoy_bogota())
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  g public.gastos;
  c public.cuotas_deuda;
  v_id uuid;
begin
  select * into g from public.gastos where id = p_gasto_id and cuota_id is not null for update;
  if not found then
    raise exception 'gasto.no_existe' using errcode = 'P0002';
  end if;
  select * into c from public.cuotas_deuda where id = g.cuota_id;
  perform 1 from public.deudas where id = c.deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  if g.estado <> 'confirmado' then
    raise exception 'deuda.cuota_no_confirmada' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.cuotas_deuda x
              where x.deuda_id = c.deuda_id and x.pagada_at is not null and x.numero > c.numero) then
    raise exception 'deuda.no_ultima_cuota' using errcode = 'P0001';
  end if;

  delete from public.gastos where id = g.id;
  update public.cuotas_deuda set pagada_at = null where id = c.id;
  perform public.replanificar_cuotas(c.deuda_id, 'plazo', p_hoy);
  select x.id into v_id from public.gastos x join public.cuotas_deuda y on y.id = x.cuota_id
   where y.deuda_id = c.deuda_id and y.numero = c.numero;
  return v_id;
end;
$$;

-- S28. Elimina un abono y su gasto; las cuotas se replanifican como lo hizo el abono (plazo o
-- cuota; si ya no quedan cuotas o el abono es anterior a guardar el modo, por plazo).
create function public.eliminar_abono(p_abono_id uuid, p_hoy date default public.hoy_bogota())
returns void
language plpgsql
set search_path = ''
as $$
declare
  a public.abonos_deuda;
  v_modo text;
begin
  select * into a from public.abonos_deuda where id = p_abono_id for update;
  if not found then
    raise exception 'deuda.abono_no_existe' using errcode = 'P0002';
  end if;
  perform 1 from public.deudas where id = a.deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  v_modo := case when a.modo = 'cuota' and exists (
                   select 1 from public.cuotas_deuda where deuda_id = a.deuda_id and pagada_at is null)
                 then 'cuota' else 'plazo' end;
  delete from public.gastos where abono_id = a.id;
  delete from public.abonos_deuda where id = a.id;
  perform public.replanificar_cuotas(a.deuda_id, v_modo, p_hoy);
end;
$$;

-- S29. Agrega o corrige el dinero recibido de un crédito o un préstamo de una persona: un ingreso
-- *Ingreso por préstamo* en la fecha de la deuda, fuera de las estadísticas. Devuelve su id.
create function public.guardar_recibido(
  p_deuda_id uuid,
  p_valor bigint,
  p_bolsa_id uuid default null,
  p_suma_presupuesto boolean default false
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  d public.deudas;
  v_tipo text;
  i public.ingresos;
  v_id uuid;
begin
  select * into d from public.deudas where id = p_deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  select tipo into v_tipo from public.personas where id = d.persona_id;
  if v_tipo = 'tarjeta' then
    raise exception 'deuda.recibido_tarjeta' using errcode = 'P0001';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'deuda.recibido_invalido' using errcode = 'P0001';
  end if;
  select * into i from public.ingresos where deuda_id = d.id order by created_at, id limit 1 for update;
  if p_bolsa_id is distinct from i.bolsa_id and p_bolsa_id is not null and not exists (
       select 1 from public.bolsas where id = p_bolsa_id and forma_pago_id is not null and not archivada) then
    raise exception 'deuda.bolsa_invalida' using errcode = 'P0001';
  end if;

  if i.id is null then
    insert into public.ingresos (titulo, fecha, valor, categoria_id, categoria_nombre, bolsa_id,
                                 suma_presupuesto, cuenta_estadisticas, deuda_id)
    select coalesce(d.titulo, p.nombre), d.fecha, p_valor, public.categoria_sistema('ingreso_prestamo'), '',
           p_bolsa_id, coalesce(p_suma_presupuesto, false), false, d.id
      from public.personas p where p.id = d.persona_id
    returning id into v_id;
  else
    update public.ingresos
       set valor = p_valor, fecha = d.fecha, bolsa_id = p_bolsa_id,
           suma_presupuesto = coalesce(p_suma_presupuesto, false)
     where id = i.id
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- S29. Quita el dinero recibido de una deuda.
create function public.eliminar_recibido(p_deuda_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.deudas where id = p_deuda_id and eliminada_at is null for update;
  if not found then
    raise exception 'deuda.no_existe' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.ingresos where deuda_id = p_deuda_id) then
    raise exception 'deuda.recibido_no_existe' using errcode = 'P0002';
  end if;
  delete from public.ingresos where deuda_id = p_deuda_id;
end;
$$;

-- ---------------------------------------------------------------- permisos
revoke all on function public.deudas_sincronizar_recibido() from public, anon, authenticated;

revoke all on function
  public.registrar_abono(uuid, bigint, date, text, uuid, uuid, uuid, date),
  public.editar_cobro(uuid, bigint, date, uuid, boolean, date),
  public.eliminar_cobro(uuid),
  public.deshacer_cuota(uuid, date),
  public.eliminar_abono(uuid, date),
  public.guardar_recibido(uuid, bigint, uuid, boolean),
  public.eliminar_recibido(uuid)
  from public, anon;
grant execute on function
  public.registrar_abono(uuid, bigint, date, text, uuid, uuid, uuid, date),
  public.editar_cobro(uuid, bigint, date, uuid, boolean, date),
  public.eliminar_cobro(uuid),
  public.deshacer_cuota(uuid, date),
  public.eliminar_abono(uuid, date),
  public.guardar_recibido(uuid, bigint, uuid, boolean),
  public.eliminar_recibido(uuid)
  to authenticated;
