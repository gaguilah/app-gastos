-- Etapa 9A · Aportes de ahorro en el presupuesto (plan 3.15; issue #35, S5 a S11).
-- Al confirmar un aporte pendiente se elige si afecta el presupuesto (por defecto, lo de la regla),
-- y un aporte confirmado se corrige: valor, fecha, nota y la casilla de presupuesto.

-- ---------------------------------------------------------------- confirmar (S5, S6)
-- p_afecta_presupuesto nulo usa la casilla de la regla. «En adelante» guarda en la regla el valor
-- (si cambió) y la casilla (si se envió). Desde una bolsa el aporte nunca afecta.
drop function public.confirmar_aporte(uuid, bigint, boolean);

create function public.confirmar_aporte(
  p_movimiento_id uuid,
  p_valor bigint default null,
  p_en_adelante boolean default false,
  p_afecta_presupuesto boolean default null
)
returns public.movimientos_bolsa
language plpgsql
set search_path = ''
as $$
declare
  v public.movimientos_bolsa;
  r public.reglas_aporte;
begin
  v := public.aporte_pendiente(p_movimiento_id);
  select * into r from public.reglas_aporte where id = v.regla_aporte_id;
  if p_afecta_presupuesto and v.medio_id is null then
    raise exception 'aporte.afecta_desde_bolsa' using errcode = 'P0001';
  end if;

  update public.movimientos_bolsa
     set estado = 'confirmado', valor = coalesce(p_valor, valor),
         afecta_presupuesto = coalesce(p_afecta_presupuesto, afecta_presupuesto)
   where id = v.id
  returning * into v;

  -- Solo si el aporte se generó desde una bolsa (sin medio directo copiado).
  if v.medio_id is null and r.bolsa_id is not null then
    insert into public.movimientos_bolsa (user_id, bolsa_id, tipo, sentido, fecha, valor, meta_id, enlace_id)
    values (v.user_id, r.bolsa_id, 'aporte', 'salida', v.fecha, v.valor, v.meta_id, v.id);
  end if;

  if p_en_adelante then
    update public.reglas_aporte
       set valor = coalesce(p_valor, valor),
           afecta_presupuesto = case when medio_id is null then false
                                     else coalesce(p_afecta_presupuesto, afecta_presupuesto) end
     where id = r.id;
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------- editar (S7 a S11)
-- Corrige un aporte confirmado de una meta vigente. El origen no cambia: si salió de una bolsa, su
-- salida enlazada sigue el valor, la fecha y la nota, y la casilla no se puede marcar. La meta no
-- puede quedar en negativo. Se permite en períodos cerrados, como los gastos.
create function public.editar_aporte(
  p_movimiento_id uuid,
  p_valor bigint,
  p_fecha date,
  p_afecta_presupuesto boolean default false,
  p_nota text default null
)
returns public.movimientos_bolsa
language plpgsql
set search_path = ''
as $$
declare
  v public.movimientos_bolsa;
  v_saldo bigint;
begin
  select * into v from public.movimientos_bolsa
   where id = p_movimiento_id and tipo = 'aporte' and sentido = 'entrada' and estado = 'confirmado'
     for update;
  if not found then
    raise exception 'aporte.no_existe' using errcode = 'P0002';
  end if;
  perform public.meta_vigente(v.meta_id);
  perform public.exigir_valor(p_valor);
  if p_fecha is null then
    raise exception 'aporte.fecha_invalida' using errcode = 'P0001';
  end if;
  if p_afecta_presupuesto and v.medio_id is null then
    raise exception 'aporte.afecta_desde_bolsa' using errcode = 'P0001';
  end if;
  select saldo into v_saldo from public.saldos_bolsa where bolsa_id = v.bolsa_id;
  if v_saldo - v.valor + p_valor < 0 then
    raise exception 'meta.saldo_insuficiente' using errcode = 'P0001';
  end if;

  update public.movimientos_bolsa
     set valor = p_valor, fecha = p_fecha, nota = nullif(btrim(p_nota), ''),
         afecta_presupuesto = medio_id is not null and coalesce(p_afecta_presupuesto, false)
   where id = v.id
  returning * into v;
  update public.movimientos_bolsa
     set valor = v.valor, fecha = v.fecha, nota = v.nota
   where enlace_id = v.id and tipo = 'aporte' and sentido = 'salida';
  return v;
end;
$$;

-- ---------------------------------------------------------------- vista de movimientos
-- Agrega al final el medio directo y la casilla, para el diálogo de editar aporte.
create or replace view public.movimientos_de_bolsa with (security_invoker = true) as
select m.id, m.user_id, m.bolsa_id, m.tipo, m.fecha, m.created_at, m.nota as titulo,
       (case when m.sentido = 'entrada' then m.valor else -m.valor end)::bigint as valor,
       coalesce(
         (select ob.nombre from public.movimientos_bolsa o join public.bolsas ob on ob.id = o.bolsa_id
           where o.id = m.enlace_id),
         (select ob.nombre from public.movimientos_bolsa o join public.bolsas ob on ob.id = o.bolsa_id
           where o.enlace_id = m.id limit 1),
         (select f.nombre from public.formas_pago f where f.id = m.medio_id)) as contraparte,
       m.meta_id, m.medio_id, m.afecta_presupuesto
  from public.movimientos_bolsa m
 where m.estado = 'confirmado'
union all
select i.id, i.user_id, i.bolsa_id, 'ingreso', i.fecha, i.created_at, i.titulo, i.valor,
       i.categoria_nombre, null, null, false
  from public.ingresos i
 where i.bolsa_id is not null
union all
select g.id, g.user_id, g.bolsa_id, 'gasto', g.fecha, g.created_at, g.titulo, -g.valor,
       (select l.nombre from public.lugares l where l.id = g.lugar_id), null, null, false
  from public.gastos g
 where g.bolsa_id is not null and g.estado = 'confirmado';

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.confirmar_aporte(uuid, bigint, boolean, boolean),
  public.editar_aporte(uuid, bigint, date, boolean, text)
  from public, anon;
grant execute on function
  public.confirmar_aporte(uuid, bigint, boolean, boolean),
  public.editar_aporte(uuid, bigint, date, boolean, text)
  to authenticated;
