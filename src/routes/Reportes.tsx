import { useId } from "react";
import { ChartColumn, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { BotonExcel } from "@/components/shared/BotonExcel";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { periodoEnCurso, usePresupuesto } from "@/datos/presupuesto";
import { gastosReporte, useReporte } from "@/datos/reportes";
import { diaBogota, fechaCorta, rangoPeriodo } from "@/dominio/fechas";
import { BarrasCategorias, ListaBarras } from "@/features/reportes/components/BarrasCategorias";
import { Bloque } from "@/features/reportes/components/Bloque";
import { BotonPdf } from "@/features/reportes/components/BotonPdf";
import { Comparacion } from "@/features/reportes/components/Comparacion";
import { GraficaAcumulado } from "@/features/reportes/components/GraficaAcumulado";
import { ParaCerrar } from "@/features/reportes/components/ParaCerrar";
import { TopLugares } from "@/features/reportes/components/TopLugares";

/** Colores de las series sin color propio, en orden (graficas.md). */
const coloresSerie = [1, 2, 3, 4, 5].map((n) => `var(--chart-${n})`);

const claseSelect =
  "h-campo w-full min-w-0 rounded-control border border-input bg-card px-md text-campo text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:w-auto";

/** Reportes del período (S7, S8): acumulado, comparación, categorías, métodos, lugares y cierre. */
export function Reportes() {
  const { t, i18n } = useTranslation();
  const idSelector = useId();
  const hoy = diaBogota(new Date());
  const [parametros, setParametros] = useSearchParams();
  const presupuesto = usePresupuesto();
  const periodos = presupuesto.data?.periodos.filter((p) => p.inicio <= hoy) ?? [];
  const enCurso = presupuesto.data && periodoEnCurso(presupuesto.data.periodos, hoy);
  // El período vive en la dirección (?periodo=id) para que sobreviva a recargar.
  const elegido = periodos.find((p) => p.id === parametros.get("periodo")) ?? enCurso;
  const reporte = useReporte(elegido?.id, hoy);
  const r = reporte.data;
  const consulta = presupuesto.isError ? presupuesto : reporte;
  const cargando = presupuesto.isPending || (reporte.isPending && reporte.fetchStatus !== "idle");
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("reportes.titulo")}</h1>
          {r && (
            <p className="text-body-md text-muted-foreground">
              {r.periodo.id === enCurso?.id
                ? t("reportes.enCurso", {
                    dia: r.diaActual,
                    total: r.diasTotal,
                    fin: fecha(r.periodo.fin),
                  })
                : t(r.periodo.cerrado ? "reportes.cerrado" : "reportes.terminado")}
            </p>
          )}
        </div>
        {periodos.length > 0 && elegido && (
          <div className="flex w-full flex-col gap-xs md:w-auto">
            <Label htmlFor={idSelector}>{t("reportes.periodo")}</Label>
            <select
              id={idSelector}
              className={claseSelect}
              value={elegido.id}
              onChange={(e) =>
                setParametros(e.target.value === enCurso?.id ? {} : { periodo: e.target.value }, {
                  replace: true,
                })
              }
            >
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>
                  {rangoPeriodo(p.inicio, p.fin, i18n.language)}
                </option>
              ))}
            </select>
          </div>
        )}
        {r && (
          <div className="flex w-full flex-wrap gap-sm md:w-auto">
            <BotonExcel
              sinGastos={r.gastos === 0}
              obtener={async () => ({
                gastos: await gastosReporte(r.periodo.id),
                desde: r.periodo.inicio,
                hasta: r.periodo.fin,
              })}
            />
            <BotonPdf reporte={r} hoy={hoy} />
          </div>
        )}
      </header>

      {cargando ? (
        <EstadoCarga filas={6} />
      ) : consulta.isError || !r ? (
        <EstadoError
          mensaje={t("reportes.errorMensaje")}
          alReintentar={() => void consulta.refetch()}
        />
      ) : r.usado === 0 ? (
        <Estado
          Icono={ChartColumn}
          titulo={t("reportes.vacio.titulo")}
          mensaje={t("reportes.vacio.mensaje")}
        >
          <Button asChild>
            <Link to="/gastos/nuevo">
              <Plus aria-hidden="true" />
              {t("nav.registrarGasto")}
            </Link>
          </Button>
        </Estado>
      ) : (
        <div className="grid grid-cols-1 items-start gap-md md:grid-cols-2 xl:grid-cols-3 xl:gap-lg">
          <div className="contents xl:col-span-2 xl:flex xl:min-w-0 xl:flex-col xl:gap-lg">
            <Bloque
              id="titulo-acumulado"
              className="order-2 md:col-span-2"
              titulo={t("reportes.acumulado.titulo")}
            >
              <GraficaAcumulado reporte={r} />
            </Bloque>
            <Bloque
              id="titulo-lugares"
              className="order-5 md:col-span-2"
              titulo={t("reportes.lugares.titulo")}
            >
              <TopLugares lugares={r.lugares} />
            </Bloque>
            {r.paraCerrar && (
              <Bloque
                id="titulo-cerrar"
                className="order-6 md:col-span-2"
                titulo={t("reportes.cerrar.titulo")}
              >
                <p className="-mt-sm text-body-sm text-muted-foreground">
                  {t("reportes.cerrar.descripcion", { fin: fecha(r.periodo.fin) })}
                </p>
                <ParaCerrar datos={r.paraCerrar} hoy={hoy} />
              </Bloque>
            )}
          </div>
          <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-lg">
            <Bloque
              id="titulo-comparacion"
              className="order-1"
              titulo={t("reportes.comparacion.titulo")}
            >
              <Comparacion reporte={r} />
            </Bloque>
            <Bloque id="titulo-categorias" className="order-3" titulo={t("reportes.categorias")}>
              {r.gastos > 0 ? (
                <BarrasCategorias categorias={r.categorias} otras={r.otras} total={r.gastos} />
              ) : (
                <p className="text-body-md text-muted-foreground">{t("reportes.sinGastos")}</p>
              )}
            </Bloque>
            <Bloque id="titulo-metodos" className="order-4" titulo={t("reportes.metodos")}>
              {r.gastos > 0 ? (
                <ListaBarras
                  total={r.gastos}
                  filas={r.metodos.map((m, i) => ({
                    clave: m.nombre,
                    nombre: m.nombre,
                    total: m.total,
                    color: coloresSerie[i % coloresSerie.length],
                  }))}
                />
              ) : (
                <p className="text-body-md text-muted-foreground">{t("reportes.sinGastos")}</p>
              )}
            </Bloque>
          </div>
        </div>
      )}
    </main>
  );
}
