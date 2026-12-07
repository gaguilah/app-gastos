import { useState } from "react";
import { Banknote, Plus, Receipt, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarraPresupuesto } from "@/components/shared/BarraPresupuesto";
import {
  DialogoAjustarPendiente,
  DialogoOmitirPendiente,
} from "@/components/shared/DialogosPendiente";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import type { DatosPendiente } from "@/components/shared/pendiente";
import { Ventana } from "@/components/shared/Ventana";
import {
  useMetas,
  usePendientes as usePendientesAportes,
  type Pendiente as PendienteAporte,
} from "@/datos/ahorros";
import { useBolsas, type Bolsa } from "@/datos/bolsas";
import { useCuotasPendientes, type CuotaPendiente } from "@/datos/deudas";
import { filtrosIniciales, useGastos, useRangoFiltro } from "@/datos/gastos";
import { usePendientes } from "@/datos/periodicos";
import { periodoEnCurso, usePresupuesto } from "@/datos/presupuesto";
import { useReporte } from "@/datos/reportes";
import { formatearPesos, porcentajeUsado } from "@/dominio/dinero";
import { insigniaNivel, nivelPresupuesto } from "@/dominio/reportes";
import { diaBogota, rangoPeriodo } from "@/dominio/fechas";
import { BarraMeta } from "@/features/ahorros/components/BarraMeta";
import { DialogoConfirmarAporte } from "@/features/ahorros/components/DialogoConfirmarAporte";
import { DialogoOmitirAporte } from "@/features/ahorros/components/DialogoOmitirAporte";
import { TarjetaPendientes as PendientesAportes } from "@/features/ahorros/components/TarjetaPendientes";
import { DialogoRecargar } from "@/features/bolsas/components/DialogoRecargar";
import { DialogoConfirmarCuota } from "@/features/deudas/components/DialogoConfirmarCuota";
import { TarjetaCuotas } from "@/features/deudas/components/TarjetaCuotas";
import { ListaGastos } from "@/features/gastos/components/ListaGastos";
import { FormularioIngreso } from "@/features/ingresos/components/FormularioIngreso";
import { TarjetaPendientes } from "@/features/periodicos/components/TarjetaPendientes";
import { BarrasCategorias } from "@/features/reportes/components/BarrasCategorias";
import { Bloque } from "@/features/reportes/components/Bloque";
import { TarjetasKpi } from "@/features/reportes/components/TarjetasKpi";
import { cn } from "@/lib/utils";
import { useAccionesGasto } from "./accionesGasto";

type Abierta =
  | { accion: "ingreso" }
  | { accion: "elegirBolsa" }
  | { accion: "recargar"; bolsa: Bolsa }
  | { accion: "ajustar" | "omitir"; pendiente: DatosPendiente }
  | { accion: "cuota"; cuota: CuotaPendiente }
  | { accion: "ajustarAporte" | "omitirAporte"; pendiente: PendienteAporte }
  | null;

/** Hasta cuántos registros muestra cada bloque de Inicio (S5, S6). */
const ULTIMOS = 5;
const METAS = 3;

/** Inicio (S1, S4, S5, S6): cómo va el período de un vistazo. */
export function Inicio() {
  const { t, i18n } = useTranslation();
  const hoy = diaBogota(new Date());
  const [abierta, setAbierta] = useState<Abierta>(null);
  const cerrar = (valor: boolean) => !valor && setAbierta(null);
  const acciones = useAccionesGasto({ hoy });

  const presupuesto = usePresupuesto();
  const periodo = presupuesto.data && periodoEnCurso(presupuesto.data.periodos, hoy);
  const reporte = useReporte(periodo?.id, hoy);
  const rango = useRangoFiltro(filtrosIniciales);
  // Se piden de más para quedarse con los confirmados: los pendientes van en su bloque.
  const gastos = useGastos(rango.data, filtrosIniciales, {
    limite: ULTIMOS * 2,
    desplazamiento: 0,
  });
  const periodicos = usePendientes();
  const cuotas = useCuotasPendientes();
  const aportes = usePendientesAportes();
  const bolsas = useBolsas();
  const metas = useMetas();

  const principales = [presupuesto, reporte, rango, gastos];
  const cargando = principales.some((c) => c.isPending && c.fetchStatus !== "idle");
  const conError = principales.find((c) => c.isError);

  const ultimos = (gastos.data?.gastos ?? [])
    .filter((g) => g.estado === "confirmado")
    .slice(0, ULTIMOS);
  const listaBolsas = bolsas.data ?? [];
  const listaMetas = (metas.data ?? []).filter((m) => m.estado !== "cumplida").slice(0, METAS);
  const r = reporte.data;
  const sinGastos = r !== undefined && r.gastos === 0 && ultimos.length === 0;
  const nivel = nivelPresupuesto(periodo ? porcentajeUsado(periodo.usado, periodo.presupuesto) : 0);

  const registrarGasto = (
    <Button onClick={acciones.registrar}>
      <Plus aria-hidden="true" />
      {t("nav.registrarGasto")}
    </Button>
  );

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("nav.inicio")}</h1>
          {periodo && (
            <p className="text-title">
              {t("inicio.periodoActual", {
                rango: rangoPeriodo(periodo.inicio, periodo.fin, i18n.language),
              })}
            </p>
          )}
          {r && (
            <p className="text-body-md text-muted-foreground">
              {t("inicio.dia", {
                dia: r.diaActual,
                total: r.diasTotal,
                count: r.diasTotal - r.diaActual,
              })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-sm">
          <Button
            variant="secondary"
            disabled={listaBolsas.length === 0}
            onClick={() =>
              listaBolsas.length === 1
                ? setAbierta({ accion: "recargar", bolsa: listaBolsas[0]! })
                : setAbierta({ accion: "elegirBolsa" })
            }
          >
            <Wallet aria-hidden="true" />
            {t("inicio.recargar")}
          </Button>
          <Button variant="secondary" onClick={() => setAbierta({ accion: "ingreso" })}>
            <Banknote aria-hidden="true" />
            {t("inicio.registrarIngreso")}
          </Button>
          {registrarGasto}
        </div>
      </header>

      {cargando ? (
        <EstadoCarga filas={6} />
      ) : conError || !periodo || !r ? (
        <EstadoError
          mensaje={t("inicio.errorMensaje")}
          alReintentar={() => principales.forEach((c) => c.isError && void c.refetch())}
        />
      ) : (
        <>
          <TarjetasKpi periodo={periodo} diasTotal={r.diasTotal} diaActual={r.diaActual} />

          <div className="grid grid-cols-1 items-start gap-md md:grid-cols-2 xl:grid-cols-3 xl:gap-lg">
            <div className="flex min-w-0 flex-col gap-md md:col-span-2 xl:gap-lg">
              <Bloque
                id="titulo-avance"
                titulo={t("inicio.avance.titulo")}
                extra={
                  <Badge variant={insigniaNivel[nivel]}>
                    {t(`reportes.nivel.${nivel}`, {
                      porcentaje: porcentajeUsado(periodo.usado, periodo.presupuesto),
                    })}
                  </Badge>
                }
              >
                {periodo.presupuesto > 0 ? (
                  <>
                    <BarraPresupuesto usado={periodo.usado} base={periodo.presupuesto} />
                    <p className="text-body-sm text-muted-foreground">
                      {t("inicio.avance.nota", {
                        valor: formatearPesos(Math.ceil(periodo.presupuesto * 0.7)),
                      })}
                    </p>
                  </>
                ) : (
                  <div className="flex flex-col items-start gap-sm">
                    <p className="text-body-md">{t("presupuesto.sinIngresos.titulo")}</p>
                    <Button asChild variant="secondary">
                      <Link to="/ingresos?nuevo=1">{t("presupuesto.sinIngresos.accion")}</Link>
                    </Button>
                  </div>
                )}
              </Bloque>

              {(periodicos.data?.length ?? 0) > 0 && (
                <TarjetaPendientes
                  pendientes={periodicos.data!.slice(0, ULTIMOS)}
                  hoy={hoy}
                  alAjustar={(pendiente) => setAbierta({ accion: "ajustar", pendiente })}
                  alOmitir={(pendiente) => setAbierta({ accion: "omitir", pendiente })}
                />
              )}
              {(cuotas.data?.length ?? 0) > 0 && (
                <TarjetaCuotas
                  cuotas={cuotas.data!.slice(0, ULTIMOS)}
                  hoy={hoy}
                  alConfirmar={(cuota) => setAbierta({ accion: "cuota", cuota })}
                />
              )}
              {(aportes.data?.length ?? 0) > 0 && (
                <PendientesAportes
                  pendientes={aportes.data!.slice(0, ULTIMOS)}
                  hoy={hoy}
                  alAjustar={(pendiente) => setAbierta({ accion: "ajustarAporte", pendiente })}
                  alOmitir={(pendiente) => setAbierta({ accion: "omitirAporte", pendiente })}
                />
              )}

              {sinGastos ? (
                <Estado
                  Icono={Receipt}
                  titulo={t("inicio.vacio.titulo")}
                  mensaje={t("inicio.vacio.mensaje", {
                    disponible: formatearPesos(Math.max(periodo.disponible, 0)),
                  })}
                >
                  {registrarGasto}
                </Estado>
              ) : (
                <Bloque
                  id="titulo-ultimos"
                  titulo={t("inicio.ultimos")}
                  enlace={{ a: "/gastos", texto: t("inicio.verTodos") }}
                >
                  <ListaGastos gastos={ultimos} hoy={hoy} alElegir={acciones.elegir} />
                </Bloque>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-md md:col-span-2 md:grid md:grid-cols-2 xl:col-span-1 xl:flex xl:gap-lg">
              {!sinGastos && (
                <Bloque
                  id="titulo-top"
                  titulo={t("inicio.top")}
                  enlace={{ a: "/reportes", texto: t("inicio.verResumen") }}
                >
                  <BarrasCategorias categorias={r.categorias} otras={null} total={r.gastos} />
                </Bloque>
              )}
              <Bloque
                id="titulo-bolsas"
                titulo={t("nav.bolsas")}
                enlace={{ a: "/bolsas", texto: t("inicio.verBolsas") }}
              >
                <ul className="flex flex-col gap-sm">
                  {listaBolsas.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-baseline justify-between gap-sm text-body-md"
                    >
                      <span className="truncate">{b.nombre}</span>
                      <span
                        className={cn("font-mono tabular-nums", b.saldo < 0 && "text-destructive")}
                      >
                        {formatearPesos(b.saldo)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Bloque>
              {listaMetas.length > 0 && (
                <Bloque
                  id="titulo-metas"
                  titulo={t("nav.ahorros")}
                  enlace={{ a: "/ahorros", texto: t("inicio.verMetas") }}
                >
                  <ul className="flex flex-col gap-md">
                    {listaMetas.map((m) => (
                      <li key={m.id} className="flex flex-col gap-xs">
                        <span className="truncate text-body-md">{m.nombre}</span>
                        <span className="text-body-sm text-muted-foreground">
                          {t("inicio.meta", {
                            saldo: formatearPesos(m.saldo),
                            monto: formatearPesos(m.monto),
                            estado: t(`ahorros.estado.${m.estado}`),
                          })}
                        </span>
                        <BarraMeta saldo={m.saldo} monto={m.monto} />
                      </li>
                    ))}
                  </ul>
                </Bloque>
              )}
            </div>
          </div>
        </>
      )}

      {acciones.ventanas}
      {abierta?.accion === "ingreso" && <FormularioIngreso abierta alCambiar={cerrar} hoy={hoy} />}
      {abierta?.accion === "elegirBolsa" && (
        <Ventana abierta alCambiar={cerrar} titulo={t("inicio.elegirBolsa")} pie={null}>
          <ul className="flex flex-col gap-sm pb-md">
            {listaBolsas.map((b) => (
              <li key={b.id}>
                <Button
                  variant="secondary"
                  className="w-full justify-between"
                  onClick={() => setAbierta({ accion: "recargar", bolsa: b })}
                >
                  <span>{b.nombre}</span>
                  <span className="font-mono tabular-nums">{formatearPesos(b.saldo)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </Ventana>
      )}
      {abierta?.accion === "recargar" && (
        <DialogoRecargar
          abierta
          alCambiar={cerrar}
          bolsa={abierta.bolsa}
          hayOtras={listaBolsas.length > 1}
        />
      )}
      {abierta?.accion === "ajustar" && (
        <DialogoAjustarPendiente abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
      {abierta?.accion === "omitir" && (
        <DialogoOmitirPendiente abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
      {abierta?.accion === "cuota" && (
        <DialogoConfirmarCuota abierta alCambiar={cerrar} cuota={abierta.cuota} />
      )}
      {abierta?.accion === "ajustarAporte" && (
        <DialogoConfirmarAporte abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
      {abierta?.accion === "omitirAporte" && (
        <DialogoOmitirAporte abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
    </main>
  );
}
