-- Datos de ejemplo de la Etapa 9A (aportes de ahorro en el presupuesto) para Supabase LOCAL
-- (nunca en el proyecto real). Usuario: usuario-a@prueba.local / prueba-local-123.
--
-- Cómo correrlo, en la rama etapa-9a:
--   npm run db:reset      (aplica las migraciones, incluida la 20261205000100)
--   npm run db:ejemplo    (datos de las etapas anteriores: bolsas con saldo, gastos y periódicos)
--   npm run db:ejemplo9a  (este archivo)
-- Si se corre dos veces, duplica las metas. Fechas relativas a hoy (Bogotá).
--
-- Qué deja:
--   Moto ejemplo:  aporte mensual desde Débito que afecta el presupuesto, con un pendiente de hoy.
--                  «Confirmar» abre el diálogo con la casilla marcada.
--   Bici ejemplo:  aporte mensual desde Nequi, con un pendiente de hoy. «Confirmar» confirma directo.
--   Viaje ejemplo: tres aportes confirmados para editar desde el detalle: Débito sin afectar
--                  ($100.000), Débito que afecta ($80.000) y desde Nequi ($50.000).
--   Presupuesto:   «Aportes a ahorros $80.000» en el período en curso (más lo que confirmes).

begin;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  hoy date := public.hoy_bogota();
  dia integer := extract(day from public.hoy_bogota())::integer;
  nequi uuid := (select id from public.bolsas where nombre = 'Nequi');
  debito uuid := (select id from public.formas_pago where nombre = 'Débito');
  m uuid;
begin
  perform public.crear_meta('Moto ejemplo', 'bike', 6000000, (hoy + 365)::date, 0,
                            250000, 'mensual', dia, null, debito, true, hoy);
  perform public.crear_meta('Bici ejemplo', 'bike', 1200000, (hoy + 365)::date, 0,
                            100000, 'mensual', dia, nequi, null, false, hoy);
  m := public.crear_meta('Viaje ejemplo', 'plane', 3000000, (hoy + 365)::date, 0);
  perform public.aportar_meta(m, 100000, null, debito, false, (hoy - 3)::date, null);
  perform public.aportar_meta(m, 80000, null, debito, true, (hoy - 2)::date, 'Prima');
  perform public.aportar_meta(m, 50000, nequi, null, false, (hoy - 1)::date, null);
  -- Genera los pendientes de hoy, como al abrir la app.
  perform public.ponerse_al_dia();
end $$;

commit;

-- Resumen de lo que quedó.
select m.nombre, mb.fecha, mb.valor, mb.estado, mb.afecta_presupuesto, mb.medio_id is not null as desde_medio
  from public.movimientos_bolsa mb join public.metas_ahorro m on m.id = mb.meta_id
 where m.nombre like '% ejemplo' and mb.sentido = 'entrada'
 order by m.nombre, mb.fecha;
