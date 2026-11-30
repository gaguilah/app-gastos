import { useState } from "react";
import { Plus, Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import {
  filtrosIniciales,
  useGastos,
  useRangoFiltro,
  type Filtros,
  type Gasto,
} from "@/datos/gastos";
import { formatearPesos } from "@/dominio/dinero";
import { diaBogota, rangoPeriodo } from "@/dominio/fechas";
import { DialogoDetalleGasto } from "@/features/gastos/components/DialogoDetalleGasto";
import { DialogoEliminarGasto } from "@/features/gastos/components/DialogoEliminarGasto";
import { FormularioGasto } from "@/features/gastos/components/FormularioGasto";
import { ListaGastos, type AccionGasto } from "@/features/gastos/components/ListaGastos";
import { useEsComputador } from "@/lib/useEsComputador";

type Abierta = { accion: "nuevo" } | { accion: AccionGasto; gasto: Gasto } | null;

/** Filas por página en la tabla del computador y por «Ver más» en móvil y tablet (S9). */
const POR_PAGINA = 25;
const POR_TANDA = 50;

/** Gastos (3.3, 3.13). «Registrar» del menú abre /gastos/nuevo con el formulario encima. */
export function Gastos() {
  const { t, i18n } = useTranslation();
  const hoy = diaBogota(new Date());
  const esComputador = useEsComputador();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState<Abierta>(null);
  const [filtros, setFiltros] = useState<Filtros>(filtrosIniciales);
  const [pagina, setPagina] = useState(0);
  const [tandas, setTandas] = useState(1);

  const rango = useRangoFiltro(filtros);
  const consulta = useGastos(
    rango.data,
    filtros,
    esComputador
      ? { limite: POR_PAGINA, desplazamiento: pagina * POR_PAGINA }
      : { limite: tandas * POR_TANDA, desplazamiento: 0 },
  );
  const { gastos = [], total = 0, suma = 0 } = consulta.data ?? {};
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const nuevo = pathname === "/gastos/nuevo";
  const ventana: Abierta = nuevo ? { accion: "nuevo" } : abierta;
  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    if (nuevo) void navigate("/gastos", { replace: true });
  };
  const registrar = () => setAbierta({ accion: "nuevo" });

  const cargando = rango.isPending || consulta.isPending;
  const conError = rango.isError || consulta.isError;
  const reintentar = () => void (rango.isError ? rango.refetch() : consulta.refetch());

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("gastos.titulo")}</h1>
          {rango.data && consulta.data && (
            <p className="text-body-md text-muted-foreground" aria-live="polite">
              {t("gastos.resumen", {
                rango: rangoPeriodo(rango.data.desde, rango.data.hasta, i18n.language),
                count: total,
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

      {cargando ? (
        <EstadoCarga filas={5} />
      ) : conError ? (
        <EstadoError mensaje={t("gastos.errorMensaje")} alReintentar={reintentar} />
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
            alElegir={(accion, gasto) => setAbierta({ accion, gasto })}
            orden={filtros.orden}
            alOrdenar={(orden) => {
              setFiltros((f) => ({ ...f, orden }));
              setPagina(0);
            }}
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
        <FormularioGasto abierta alCambiar={cerrar} hoy={hoy} modo="nuevo" />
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
    </main>
  );
}
