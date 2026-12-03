import { useState } from "react";
import { Plus, Repeat } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DialogoAjustarPendiente,
  DialogoOmitirPendiente,
} from "@/components/shared/DialogosPendiente";
import type { DatosPendiente } from "@/components/shared/pendiente";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { claveErrorDatos } from "@/datos/errores";
import { usePendientes, useReanudarRegla, useReglas, type Regla } from "@/datos/periodicos";
import { diaBogota } from "@/dominio/fechas";
import {
  DialogoEliminarRegla,
  DialogoPausarRegla,
} from "@/features/periodicos/components/DialogosRegla";
import { FormularioRegla } from "@/features/periodicos/components/FormularioRegla";
import { ListaReglas, type AccionRegla } from "@/features/periodicos/components/ListaReglas";
import { TarjetaPendientes } from "@/features/periodicos/components/TarjetaPendientes";

type Abierta =
  | { accion: "nueva" }
  | { accion: Exclude<AccionRegla, "reanudar">; regla: Regla }
  | { accion: "ajustar" | "omitir"; pendiente: DatosPendiente }
  | null;

/** Gastos periódicos: pendientes por confirmar y reglas (3.6, S15). */
export function Periodicos() {
  const { t } = useTranslation();
  const reglas = useReglas();
  const pendientes = usePendientes();
  const reanudar = useReanudarRegla();
  const hoy = diaBogota(new Date());
  const [abierta, setAbierta] = useState<Abierta>(null);
  const cerrar = (valor: boolean) => !valor && setAbierta(null);
  const nueva = () => setAbierta({ accion: "nueva" });

  const lista = reglas.data ?? [];
  const porConfirmar = pendientes.data ?? [];
  const activas = lista.filter((r) => !r.pausada && !r.terminada).length;

  const elegir = (accion: AccionRegla, regla: Regla) => {
    if (accion !== "reanudar") return setAbierta({ accion, regla });
    reanudar.mutate(regla.id, {
      onSuccess: () => toast.success(t("periodicos.avisos.reanudada")),
      onError: (error) => toast.error(t(claveErrorDatos(error))),
    });
  };

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("periodicos.titulo")}</h1>
          {reglas.isSuccess && lista.length > 0 && (
            <p className="text-body-md text-muted-foreground">
              {t("periodicos.porConfirmar", { count: porConfirmar.length })} ·{" "}
              {t("periodicos.activas", { count: activas })}
            </p>
          )}
        </div>
        <Button onClick={nueva}>
          <Plus aria-hidden="true" />
          {t("periodicos.nueva")}
        </Button>
      </header>

      {reglas.isPending ? (
        <EstadoCarga filas={3} />
      ) : reglas.isError ? (
        <EstadoError
          mensaje={t("periodicos.errorMensaje")}
          alReintentar={() => void reglas.refetch()}
        />
      ) : lista.length === 0 && porConfirmar.length === 0 ? (
        <Estado
          Icono={Repeat}
          titulo={t("periodicos.vacio.titulo")}
          mensaje={t("periodicos.vacio.mensaje")}
        >
          <Button onClick={nueva}>
            <Plus aria-hidden="true" />
            {t("periodicos.vacio.crear")}
          </Button>
        </Estado>
      ) : (
        <>
          {porConfirmar.length > 0 && (
            <TarjetaPendientes
              pendientes={porConfirmar}
              hoy={hoy}
              alAjustar={(pendiente) => setAbierta({ accion: "ajustar", pendiente })}
              alOmitir={(pendiente) => setAbierta({ accion: "omitir", pendiente })}
            />
          )}
          <section aria-labelledby="titulo-reglas" className="flex flex-col gap-sm">
            <h2 id="titulo-reglas" className="text-headline-sm">
              {t("periodicos.reglas")}
            </h2>
            <ListaReglas reglas={lista} hoy={hoy} alElegir={elegir} />
          </section>
        </>
      )}

      {abierta?.accion === "nueva" && <FormularioRegla abierta alCambiar={cerrar} hoy={hoy} />}
      {abierta?.accion === "editar" && (
        <FormularioRegla
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          regla={abierta.regla}
          alEliminar={() => setAbierta({ accion: "eliminar", regla: abierta.regla })}
        />
      )}
      {abierta?.accion === "pausar" && (
        <DialogoPausarRegla abierta alCambiar={cerrar} regla={abierta.regla} />
      )}
      {abierta?.accion === "eliminar" && (
        <DialogoEliminarRegla abierta alCambiar={cerrar} regla={abierta.regla} />
      )}
      {abierta?.accion === "ajustar" && (
        <DialogoAjustarPendiente abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
      {abierta?.accion === "omitir" && (
        <DialogoOmitirPendiente abierta alCambiar={cerrar} pendiente={abierta.pendiente} />
      )}
    </main>
  );
}
