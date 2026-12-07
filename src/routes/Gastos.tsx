import { useEffect, useState } from "react";
import { Plus, Receipt, Search, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BotonExcel } from "@/components/shared/BotonExcel";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { Ventana } from "@/components/shared/Ventana";
import {
  filtrosIniciales,
  gastosParaExcel,
  useGastos,
  useRangoFiltro,
  type Filtros,
} from "@/datos/gastos";
import { formatearPesos } from "@/dominio/dinero";
import { diaBogota, rangoPeriodo } from "@/dominio/fechas";
import { ListaGastos } from "@/features/gastos/components/ListaGastos";
import { PanelFiltros } from "@/features/gastos/components/PanelFiltros";
import { filtrosActivos, filtrosAUrl, filtrosDeUrl } from "@/features/gastos/filtrosUrl";
import { useEsComputador } from "@/lib/useEsComputador";
import { useEsMovil } from "@/lib/useEsMovil";
import { useAccionesGasto } from "./accionesGasto";

/** Filas por página en la tabla del computador y por «Ver más» en móvil y tablet (S9). */
const POR_PAGINA = 25;
const POR_TANDA = 50;
/** Espera antes de buscar mientras se escribe. */
const RETRASO_BUSQUEDA = 300;

/** Gastos (3.3, 3.13). «Registrar» del menú abre /gastos/nuevo con el formulario encima. */
export function Gastos() {
  const { t, i18n } = useTranslation();
  const hoy = diaBogota(new Date());
  const esComputador = useEsComputador();
  const esMovil = useEsMovil();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const [verFiltros, setVerFiltros] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [tandas, setTandas] = useState(1);
  // Los filtros viven en la dirección (S7).
  const filtros = filtrosDeUrl(parametros);
  const [texto, setTexto] = useState(filtros.texto);

  const aplicar = (nuevos: Filtros) => {
    setParametros(filtrosAUrl(nuevos), { replace: true });
    setPagina(0);
    setTandas(1);
  };
  const quitarFiltros = () => {
    setTexto("");
    aplicar({ ...filtrosIniciales, orden: filtros.orden });
  };

  // La búsqueda se aplica cuando se deja de escribir.
  useEffect(() => {
    if (texto === filtros.texto) return;
    const espera = setTimeout(() => aplicar({ ...filtros, texto }), RETRASO_BUSQUEDA);
    return () => clearTimeout(espera);
  });

  const rango = useRangoFiltro(filtros);
  const consulta = useGastos(
    rango.data,
    filtros,
    esComputador
      ? { limite: POR_PAGINA, desplazamiento: pagina * POR_PAGINA }
      : { limite: tandas * POR_TANDA, desplazamiento: 0 },
  );
  const { gastos = [], total = 0, confirmados = 0, suma = 0 } = consulta.data ?? {};
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const { elegir, registrar, ventanas } = useAccionesGasto({
    hoy,
    nuevoPorRuta: pathname === "/gastos/nuevo",
    alCerrar: () => {
      if (pathname === "/gastos/nuevo")
        void navigate({ pathname: "/gastos", search }, { replace: true });
    },
  });

  const cargando = rango.isPending || consulta.isPending;
  const conError = rango.isError || consulta.isError;
  const reintentar = () => void (rango.isError ? rango.refetch() : consulta.refetch());
  const activos = filtrosActivos(filtros);
  const conFiltros = activos > 0 || filtros.periodo !== "este" || filtros.texto.trim() !== "";
  const resumenFiltros = [
    t(`gastos.filtros.periodo.${filtros.periodo}`),
    ...(activos > 0 ? [t("gastos.filtros.activos", { count: activos })] : []),
  ].join(" · ");
  const panel = (
    <PanelFiltros
      key={parametros.toString()}
      filtros={filtros}
      ancho={esComputador}
      alAplicar={(f) => {
        aplicar(f);
        setVerFiltros(false);
      }}
    />
  );

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("gastos.titulo")}</h1>
          {rango.data && consulta.data && (
            <p className="text-body-md text-muted-foreground" aria-live="polite">
              {t("gastos.resumen", {
                rango: rangoPeriodo(rango.data.desde, rango.data.hasta, i18n.language),
                count: confirmados,
                total: formatearPesos(suma),
              })}
            </p>
          )}
        </div>
        <Button onClick={registrar}>
          <Plus aria-hidden="true" />
          {t("gastos.registrar")}
        </Button>
      </header>

      <div className="flex flex-col gap-sm md:flex-row md:items-start">
        <label className="relative flex-1">
          <span className="sr-only">{t("gastos.buscar")}</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-md size-icono -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            className="pl-xl"
            placeholder={t("gastos.buscar")}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>
        <Button
          variant="secondary"
          aria-expanded={esMovil ? undefined : verFiltros}
          onClick={() => setVerFiltros((v) => !v)}
        >
          <SlidersHorizontal aria-hidden="true" />
          {resumenFiltros}
        </Button>
        {rango.data && consulta.data && (
          <BotonExcel
            sinGastos={confirmados === 0}
            obtener={async () => ({
              gastos: await gastosParaExcel(rango.data, filtros),
              desde: rango.data.desde,
              hasta: rango.data.hasta,
            })}
          />
        )}
      </div>
      {verFiltros && !esMovil && (
        <section
          aria-label={t("gastos.filtros.titulo")}
          className="rounded-card border bg-card p-md"
        >
          {panel}
        </section>
      )}
      {esMovil && (
        <Ventana
          abierta={verFiltros}
          alCambiar={setVerFiltros}
          titulo={t("gastos.filtros.titulo")}
          pie={null}
        >
          <div className="pb-md">{panel}</div>
        </Ventana>
      )}

      {cargando ? (
        <EstadoCarga filas={5} />
      ) : conError ? (
        <EstadoError mensaje={t("gastos.errorMensaje")} alReintentar={reintentar} />
      ) : gastos.length === 0 && conFiltros ? (
        <Estado
          Icono={Search}
          titulo={t("gastos.vacioFiltros.titulo")}
          mensaje={t("gastos.vacioFiltros.mensaje")}
        >
          <Button variant="secondary" onClick={quitarFiltros}>
            {t("gastos.filtros.quitar")}
          </Button>
          <Button onClick={registrar}>
            <Plus aria-hidden="true" />
            {t("gastos.registrar")}
          </Button>
        </Estado>
      ) : gastos.length === 0 ? (
        <Estado
          Icono={Receipt}
          titulo={t("gastos.vacio.titulo")}
          mensaje={t("gastos.vacio.mensaje")}
        >
          <Button onClick={registrar}>
            <Plus aria-hidden="true" />
            {t("gastos.registrar")}
          </Button>
        </Estado>
      ) : (
        <>
          <ListaGastos
            gastos={gastos}
            hoy={hoy}
            alElegir={elegir}
            orden={filtros.orden}
            alOrdenar={(orden) => aplicar({ ...filtros, orden })}
          />
          {esComputador ? (
            <nav
              aria-label={t("gastos.paginas.titulo")}
              className="flex flex-wrap items-center justify-between gap-md"
            >
              <p className="text-body-sm text-muted-foreground">
                {t("gastos.paginas.mostrando", { mostrados: gastos.length, count: total })}
              </p>
              <div className="flex items-center gap-sm">
                <Button
                  variant="secondary"
                  disabled={pagina === 0}
                  onClick={() => setPagina((p) => p - 1)}
                >
                  {t("gastos.paginas.anterior")}
                </Button>
                <span className="font-mono text-label-numeric tabular-nums">
                  {`${pagina + 1} / ${paginas}`}
                </span>
                <Button
                  variant="secondary"
                  disabled={pagina + 1 >= paginas}
                  onClick={() => setPagina((p) => p + 1)}
                >
                  {t("gastos.paginas.siguiente")}
                </Button>
              </div>
            </nav>
          ) : (
            gastos.length < total && (
              <Button
                variant="secondary"
                className="self-center"
                disabled={consulta.isFetching}
                onClick={() => setTandas((n) => n + 1)}
              >
                {t("gastos.verMas")}
              </Button>
            )
          )}
        </>
      )}

      {ventanas}
    </main>
  );
}
