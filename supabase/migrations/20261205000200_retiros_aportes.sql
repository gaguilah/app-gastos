-- 3.15 Ahorros: corregir o deshacer un retiro y deshacer un aporte confirmado. Etapa 9A, issue #35
-- (S14 a S17, pedido de Giovanni del 4-dic-2026). Se permite en períodos cerrados, como los gastos.

-- ---------------------------------------------------------------- editar retiro (S14)
-- Cambia valor, fecha y motivo de un retiro de una meta vigente. La bolsa de destino no cambia y su
-- entrada enlazada sigue al retiro. No se retira más de lo que hay en la meta.
create function public.editar_retiro(
  p_movimiento_id uuid,
  p_valor bigint,
  p_fecha date,
  p_motivo text default null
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
   where id = p_movimiento_id and tipo = 'retiro' and sentido = 'salida' and meta_id is not null
     and estado = 'confirmado'
     for update;
  if not found then
    raise exception 'retiro.no_existe' using errcode = 'P0002';
  end if;
  perform public.meta_vigente(v.meta_id);
  perform public.exigir_valor(p_valor);
  if p_fecha is null then
    raise exception 'retiro.fecha_invalida' using errcode = 'P0001';
  end if;
  select saldo into v_saldo from public.saldos_bolsa where bolsa_id = v.bolsa_id;
  if v_saldo + v.valor - p_valor < 0 then
    raise exception 'meta.saldo_insuficiente' using errcode = 'P0001';
  end if;

  update public.movimientos_bolsa
     set valor = p_valor, fecha = p_fecha, nota = nullif(btrim(p_motivo), '')
   where id = v.id
  returning * into v;
  update public.movimientos_bolsa
     set valor = v.valor, fecha = v.fecha, nota = v.nota
   where enlace_id = v.id and tipo = 'retiro' and sentido = 'entrada';
  return v;
end;
$$;

-- ---------------------------------------------------------------- eliminar retiro (S15)
-- Borra el retiro; su entrada en la bolsa se borra en cascada y el dinero vuelve a la meta.
create function public.eliminar_retiro(p_movimiento_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v public.movimientos_bolsa;
begin
  select * into v from public.movimientos_bolsa
   where id = p_movimiento_id and tipo = 'retiro' and sentido = 'salida' and meta_id is not null
     and estado = 'confirmado'
     for update;
  if not found then
    raise exception 'retiro.no_existe' using errcode = 'P0002';
  end if;
  perform public.meta_vigente(v.meta_id);
  delete from public.movimientos_bolsa where id = v.id;
end;
$$;

-- ---------------------------------------------------------------- eliminar aporte (S16, S17)
-- Deshace un aporte confirmado: la meta no puede quedar en negativo. Si salió de una bolsa, su
-- salida enlazada también se borra. Un aporte de una regla queda omitido para que no se vuelva a
-- generar; uno manual se borra.
create function public.eliminar_aporte(p_movimiento_id uuid)
returns void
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
  select saldo into v_saldo from public.saldos_bolsa where bolsa_id = v.bolsa_id;
  if v_saldo - v.valor < 0 then
    raise exception 'aporte.meta_negativa' using errcode = 'P0001';
  end if;

  if v.regla_aporte_id is null then
    delete from public.movimientos_bolsa where id = v.id;
  else
    delete from public.movimientos_bolsa where enlace_id = v.id and tipo = 'aporte' and sentido = 'salida';
    update public.movimientos_bolsa set estado = 'omitido' where id = v.id;
  end if;
end;
$$;

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.editar_retiro(uuid, bigint, date, text),
  public.eliminar_retiro(uuid),
  public.eliminar_aporte(uuid)
  from public, anon;
grant execute on function
  public.editar_retiro(uuid, bigint, date, text),
  public.eliminar_retiro(uuid),
  public.eliminar_aporte(uuid)
  to authenticated;
