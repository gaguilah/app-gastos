import { useState } from "react";
import { useSearchParams } from "react-router";
import { Landmark, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { useCuotasPendientes, useDeudas, type CuotaPendiente, type Deuda } from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { diaBogota } from "@/dominio/fechas";
import { DialogoAbono } from "@/features/deudas/components/DialogoAbono";
import { DialogoConfirmarCuota } from "@/features/deudas/components/DialogoConfirmarCuota";
import {
  DialogoDetalleDeuda,
  DialogoEliminarDeuda,
} from "@/features/deudas/components/DialogosDeuda";
import { FormularioDeuda } from "@/features/deudas/components/FormularioDeuda";
import { ListaDeudas, type AccionDeuda } from "@/features/deudas/components/ListaDeudas";
import { TarjetaCuotas } from "@/features/deudas/components/TarjetaCuotas";

type Abierta =
  | { accion: "nueva" }
  | { accion: AccionDeuda; deuda: Deuda }
  | { accion: "confirmar"; cuota: CuotaPendiente }
  | null;

/** Deudas (3.8, S9 a S21): créditos, tarjetas y préstamos de personas, con su plan de cuotas. */
export function Deudas() {
  const { t } = useTranslation();
  const deudas = useDeudas();
  const pendientes = useCuotasPendientes();
  const hoy = diaBogota(new Date());
  const [abierta, setAbierta] = useState<Abierta>(null);
  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    if (ver) setParametros({}, { replace: true });
  };
  const nueva = () => setAbierta({ accion: "nueva" });

  const lista = deudas.data ?? [];

  // «Ver deuda» desde Gastos o Ingresos llega con ?ver=<id> y abre su detalle (S8).
  const [parametros, setParametros] = useSearchParams();
  const ver = parametros.get("ver");
  const pedido = ver ? lista.find((x) => x.id === ver) : undefined;
  const ventana: Abierta = abierta ?? (pedido ? { accion: "detalle", deuda: pedido } : null);
  const porConfirmar = pendientes.data ?? [];
  const saldo = lista.reduce((suma, d) => suma + d.saldo, 0);

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex min-w-0 flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("deudas.titulo")}</h1>
          {deudas.isSuccess && lista.length > 0 && (
            <p className="text-body-md text-muted-foreground">
              {t("deudas.saldoPendiente", { valor: formatearPesos(saldo) })} ·{" "}
              {t("deudas.porConfirmar", { count: porConfirmar.length })}
            </p>
          )}
        </div>
        <Button onClick={nueva}>
          <Plus aria-hidden="true" />
          {t("deudas.nueva")}
        </Button>
      </header>

      {deudas.isPending ? (
        <EstadoCarga filas={3} />
      ) : deudas.isError ? (
        <EstadoError
          mensaje={t("deudas.errorMensaje")}
          alReintentar={() => void deudas.refetch()}
        />
      ) : lista.length === 0 ? (
        <Estado
          Icono={Landmark}
          titulo={t("deudas.vacio.titulo")}
          mensaje={t("deudas.vacio.mensaje")}
        >
          <Button onClick={nueva}>
            <Plus aria-hidden="true" />
            {t("deudas.vacio.crear")}
          </Button>
        </Estado>
      ) : (
        <>
          {porConfirmar.length > 0 && (
            <TarjetaCuotas
              cuotas={porConfirmar}
              hoy={hoy}
              alConfirmar={(cuota) => setAbierta({ accion: "confirmar", cuota })}
            />
          )}
          <ListaDeudas
            deudas={lista}
            hoy={hoy}
            alElegir={(accion, deuda) => setAbierta({ accion, deuda })}
          />
        </>
      )}
      <p className="text-body-sm text-muted-foreground">{t("deudas.notaTarjetas")}</p>

      {ventana?.accion === "nueva" && <FormularioDeuda abierta alCambiar={cerrar} hoy={hoy} />}
      {ventana?.accion === "editar" && (
        <FormularioDeuda
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          deuda={ventana.deuda}
          alEliminar={() => setAbierta({ accion: "eliminar", deuda: ventana.deuda })}
        />
      )}
      {ventana?.accion === "detalle" && (
        <DialogoDetalleDeuda
          abierta
          alCambiar={cerrar}
          deuda={ventana.deuda}
          alAbonar={() => setAbierta({ accion: "abono", deuda: ventana.deuda })}
          alEditar={() => setAbierta({ accion: "editar", deuda: ventana.deuda })}
        />
      )}
      {ventana?.accion === "abono" && (
        <DialogoAbono abierta alCambiar={cerrar} hoy={hoy} deuda={ventana.deuda} />
      )}
      {ventana?.accion === "eliminar" && (
        <DialogoEliminarDeuda abierta alCambiar={cerrar} deuda={ventana.deuda} />
      )}
      {ventana?.accion === "confirmar" && (
        <DialogoConfirmarCuota abierta alCambiar={cerrar} cuota={ventana.cuota} />
      )}
    </main>
  );
}
