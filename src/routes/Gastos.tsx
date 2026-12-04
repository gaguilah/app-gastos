import { useEffect, useState } from "react";
import { Plus, Receipt, Search, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DialogoAjustarPendiente,
  DialogoOmitirPendiente,
} from "@/components/shared/DialogosPendiente";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { useConfirmarRapido, type DatosPendiente } from "@/components/shared/pendiente";
import { Ventana } from "@/components/shared/Ventana";
import {
  filtrosIniciales,
  useGastos,
  useRangoFiltro,
  type Filtros,
  type Gasto,
} from "@/datos/gastos";
import { useCuotasPendientes, type CuotaPendiente } from "@/datos/deudas";
import { usePendientes } from "@/datos/periodicos";
import { formatearPesos } from "@/dominio/dinero";
import { diaBogota, rangoPeriodo } from "@/dominio/fechas";
import { DialogoDetalleGasto } from "@/features/gastos/components/DialogoDetalleGasto";
import { DialogoEliminarGasto } from "@/features/gastos/components/DialogoEliminarGasto";
import { DialogoConfirmarCuota } from "@/features/deudas/components/DialogoConfirmarCuota";
import { FormularioDeuda, type InicialDeuda } from "@/features/deudas/components/FormularioDeuda";
import { useConfirmarCuotaRapido } from "@/features/deudas/confirmar";
import { FormularioGasto } from "@/features/gastos/components/FormularioGasto";
import {
  DialogoDeshacerCuota,
  DialogoEliminarAbono,
} from "@/features/deudas/components/DialogosCorreccion";
import {
  FormularioPrestamo,
  type InicialPrestamo,
} from "@/features/prestamos/components/FormularioPrestamo";
import { ListaGastos, type AccionGasto } from "@/features/gastos/components/ListaGastos";
import { PanelFiltros } from "@/features/gastos/components/PanelFiltros";
import { filtrosActivos, filtrosAUrl, filtrosDeUrl } from "@/features/gastos/filtrosUrl";
import { useEsComputador } from "@/lib/useEsComputador";
import { useEsMovil } from "@/lib/useEsMovil";

type Abierta =
  | { accion: "nuevo" }
  | { accion: "prestamo"; inicial: InicialPrestamo }
  | { accion: "tarjeta"; inicial: InicialDeuda }
  | { accion: "cuota"; cuota: CuotaPendiente }
  | { accion: Exclude<AccionGasto, "confirmar" | "ver_modulo">; gasto: Gasto }
  | null;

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
  const [abierta, setAbierta] = useState<Abierta>(null);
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
  // El valor de la regla hoy sale de la lista de pendientes («La regla dice $X», S8).
  const pendientes = usePendientes();
  const { confirmar } = useConfirmarRapido();
  // Las cuotas pendientes se confirman con su función propia (Etapa 9, S14 y S15).
  const cuotas = useCuotasPendientes();
  const confirmarCuota = useConfirmarCuotaRapido();
  const cuotaDe = (g: Gasto) => cuotas.data?.find((c) => c.id === g.id);
  const elegir = (accion: AccionGasto, gasto: Gasto) => {
    if (accion === "ver_modulo") {
      const destino = gasto.prestamoId
        ? `/prestamos?ver=${gasto.prestamoId}`
        : `/deudas?ver=${gasto.deudaId}`;
      return void navigate(destino);
    }
    const cuota = gasto.deudaId ? cuotaDe(gasto) : undefined;
    if (gasto.deudaId && gasto.estado === "pendiente") {
      // Sin la lista de cuotas (cargando o con error) no se puede confirmar: se avisa.
      if (!cuota) return void toast.error(t("deudas.avisos.noConfirmada"));
      return accion === "confirmar"
        ? confirmarCuota(cuota)
        : setAbierta({ accion: "cuota", cuota });
    }
    if (accion === "confirmar") return confirmar(comoPendiente(gasto));
    setAbierta({ accion, gasto });
  };
  const comoPendiente = (g: Gasto): DatosPendiente => ({
    id: g.id,
    titulo: g.titulo,
    fecha: g.fecha,
    valor: g.valor,
    frecuencia: g.reglaFrecuencia,
    origenNombre: g.origenNombre,
    valorRegla: pendientes.data?.find((p) => p.id === g.id)?.valorRegla,
  });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const nuevo = pathname === "/gastos/nuevo";
  const ventana: Abierta = nuevo && !abierta ? { accion: "nuevo" } : abierta;
  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    if (nuevo) void navigate({ pathname: "/gastos", search }, { replace: true });
  };
  const registrar = () => setAbierta({ accion: "nuevo" });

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

      <div className="flex flex-col gap-sm md:flex-row md:items-end">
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

      {ventana?.accion === "nuevo" && (
        <FormularioGasto
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          modo="nuevo"
          alEsPrestamo={(inicial) => setAbierta({ accion: "prestamo", inicial })}
          alEsTarjeta={({ valor, fecha, titulo }) =>
            setAbierta({
              accion: "tarjeta",
              inicial: { tipo: "tarjeta", total: valor, fecha, titulo },
            })
          }
        />
      )}
      {ventana?.accion === "tarjeta" && (
        <FormularioDeuda abierta alCambiar={cerrar} hoy={hoy} inicial={ventana.inicial} />
      )}
      {ventana?.accion === "prestamo" && (
        <FormularioPrestamo abierta alCambiar={cerrar} hoy={hoy} inicial={ventana.inicial} />
      )}
      {(ventana?.accion === "editar" || ventana?.accion === "duplicar") && (
        <FormularioGasto
          key={`${ventana.accion}-${ventana.gasto.id}`}
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          modo={ventana.accion}
          gasto={ventana.gasto}
          alEliminar={
            ventana.accion === "editar"
              ? () => setAbierta({ accion: "eliminar", gasto: ventana.gasto })
              : undefined
          }
        />
      )}
      {ventana?.accion === "detalle" && (
        <DialogoDetalleGasto
          abierta
          alCambiar={cerrar}
          gasto={ventana.gasto}
          alEditar={() => setAbierta({ accion: "editar", gasto: ventana.gasto })}
          alDuplicar={() => setAbierta({ accion: "duplicar", gasto: ventana.gasto })}
        />
      )}
      {ventana?.accion === "eliminar" && (
        <DialogoEliminarGasto abierta alCambiar={cerrar} gasto={ventana.gasto} />
      )}
      {ventana?.accion === "ajustar" && (
        <DialogoAjustarPendiente
          abierta
          alCambiar={cerrar}
          pendiente={comoPendiente(ventana.gasto)}
        />
      )}
      {ventana?.accion === "cuota" && (
        <DialogoConfirmarCuota abierta alCambiar={cerrar} cuota={ventana.cuota} />
      )}
      {ventana?.accion === "omitir" && (
        <DialogoOmitirPendiente
          abierta
          alCambiar={cerrar}
          pendiente={comoPendiente(ventana.gasto)}
        />
      )}
      {ventana?.accion === "deshacer_cuota" && (
        <DialogoDeshacerCuota
          abierta
          alCambiar={cerrar}
          cuota={{
            gastoId: ventana.gasto.id,
            numero: ventana.gasto.cuotaNumero ?? 0,
            numCuotas: ventana.gasto.numCuotas ?? 0,
            fecha: ventana.gasto.fecha,
            valor: ventana.gasto.valor,
          }}
        />
      )}
      {ventana?.accion === "eliminar_abono" && (
        <DialogoEliminarAbono
          abierta
          alCambiar={cerrar}
          abono={{
            gastoId: ventana.gasto.id,
            fecha: ventana.gasto.fecha,
            valor: ventana.gasto.valor,
          }}
        />
      )}
    </main>
  );
}
