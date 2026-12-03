-- Datos de ejemplo de la Etapa 9 (préstamos y deudas) para Supabase LOCAL (nunca en el proyecto real).
-- Usuario: usuario-a@prueba.local / prueba-local-123.
--
-- Cómo correrlo, en la rama etapa-9:
--   npm run db:reset      (aplica las migraciones, incluida la de la Etapa 9)
--   npm run db:ejemplo    (datos de las etapas anteriores: bolsas con saldo, gastos y periódicos)
--   npm run db:ejemplo9   (este archivo)
--   (o pegarlo en el SQL Editor de Studio local, http://127.0.0.1:54323).
-- Si se corre dos veces, duplica los datos. Fechas relativas a hoy (Bogotá).
--
-- Qué deja:
--   Préstamos: Andrés (parcial, con fecha acordada), Laura (pendiente), Marta (pagado),
--              Carlos (no recuperado) y uno con nombre de 60 caracteres (para revisar desbordes).
--   Deudas:    Visa Bancolombia · Portátil (tarjeta, 1 cuota por confirmar),
--              Banco de Bogotá · Libre inversión (crédito en curso, dinero recibido y un abono),
--              Tía Rosa · Préstamo para el carro (persona, no afecta el presupuesto, 1 confirmada
--              desde otro origen y 1 por confirmar), Pedro · Celular (pagada con un abono) y una
--              tarjeta con nombre y título largos y total de $999.999.999 (sin cuotas vencidas).

begin;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  hoy date := public.hoy_bogota();
  inicio_mes date := date_trunc('month', public.hoy_bogota())::date;
  efectivo uuid := (select id from public.bolsas where nombre = 'Efectivo');
  nequi uuid := (select id from public.bolsas where nombre = 'Nequi');
  debito uuid := (select id from public.formas_pago where nombre = 'Débito');
  transferencia uuid := (select id from public.formas_pago where nombre = 'Transferencia');
  p uuid;
  d uuid;
  g uuid;
begin
  -- ------------------------------------------------------------------ Préstamos que hago
  -- Andrés: $200.000 desde Efectivo, pagó $50.000 a Nequi (suma al presupuesto) → Parcial.
  p := public.guardar_prestamo(200000, hoy - 20, null, 'Andrés', efectivo, null, null, hoy + 15,
                               'Para el arreglo de la moto');
  perform public.registrar_cobro(p, 50000, hoy - 5, nequi, true);

  -- Laura: $80.000 desde Nequi, sin pagos → Pendiente.
  perform public.guardar_prestamo(80000, hoy - 2, null, 'Laura', nequi, null, null, null, null);

  -- Marta: $120.000 por Débito, pagó todo en efectivo sin sumar al presupuesto → Pagado.
  p := public.guardar_prestamo(120000, hoy - 40, null, 'Marta', null, debito, null, null, null);
  perform public.registrar_cobro(p, 120000, hoy - 10, efectivo, false);

  -- Carlos: $30.000 desde Efectivo, no volvió a aparecer → No recuperado.
  p := public.guardar_prestamo(30000, hoy - 60, null, 'Carlos', efectivo, null, null, null, null);
  perform public.marcar_no_recuperado(p, true);

  -- Nombre de 60 caracteres, para revisar que las tarjetas no se desborden.
  perform public.guardar_prestamo(150000, hoy - 1, null,
                                  'Juan Sebastián Rodríguez Montenegro de la Torre y Castillo',
                                  null, transferencia, null, null, null);

  -- ------------------------------------------------------------------ Deudas
  -- Tarjeta: crea la categoría «Compra Tarjeta de Crédito Visa Bancolombia». 12 × $100.000,
  -- la 1 ya pagada y la 2 (ayer) por confirmar.
  perform public.guardar_deuda('tarjeta', 'Portátil', hoy - 45, 1200000, 12, 100000,
                               extract(day from hoy - 1)::integer, null, 'Visa Bancolombia',
                               null, debito, null, true, null, 1);

  -- Crédito en curso desde hace 8 meses: 24 × $250.000 el día 10. Las cuotas anteriores al
  -- período quedan pagadas solas; se registró el dinero recibido (sin sumar) y un abono ayer.
  d := public.guardar_deuda('credito', 'Libre inversión', (inicio_mes - interval '8 months')::date + 9,
                            6000000, 24, 250000, 10, null, 'Banco de Bogotá',
                            null, debito, null, true, 'Crédito de nómina', null,
                            6000000, null, false);
  perform public.registrar_abono(d, 500000, hoy - 1, 'plazo', null, debito, null);

  -- Persona, descontado por nómina (no afecta el presupuesto): 4 × $250.000. La 1 se confirma
  -- desde Nequi (otro origen solo esa vez) y la 2 queda por confirmar.
  d := public.guardar_deuda('persona', 'Préstamo para el carro', hoy - 35, 1000000, 4, 250000,
                            extract(day from hoy - 2)::integer, null, 'Tía Rosa',
                            null, transferencia, null, false, null, 0,
                            1000000, nequi, false);
  select g2.id into g from public.gastos g2 join public.cuotas_deuda c on c.id = g2.cuota_id
   where c.deuda_id = d and g2.estado = 'pendiente' order by c.numero limit 1;
  perform public.confirmar_cuota(g, null, nequi);

  -- Persona ya pagada: 3 × $100.000, 2 pagadas antes de la app y un abono por el resto.
  d := public.guardar_deuda('persona', 'Celular', hoy - 100, 300000, 3, 100000,
                            extract(day from hoy - 100)::integer, null, 'Pedro',
                            null, debito, null, true, null, 2);
  perform public.registrar_abono(d, 100000, hoy - 1, 'plazo', null, debito, null);

  -- Nombre y título largos y el valor más alto, para revisar desbordes (sin cuotas vencidas).
  perform public.guardar_deuda('tarjeta', 'Electrodomésticos para la casa nueva de la familia Rodríguez',
                               hoy, 999999999, 36, 27777777, extract(day from hoy)::integer, null,
                               'Mastercard Davivienda Platinum Internacional Viajes y Compras',
                               null, debito, null, true, null, null);
end $$;

commit;

-- Resumen de lo que quedó.
select persona_nombre, monto, saldo, estado from public.prestamos_lista order by fecha;
select persona_nombre, titulo, cuotas_pagadas, num_cuotas, saldo, estado, por_confirmar
  from public.deudas_lista order by created_at;
