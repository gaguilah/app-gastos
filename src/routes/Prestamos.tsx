import { useState } from "react";
import { useSearchParams } from "react-router";
import { HandCoins, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Estado, EstadoCarga, EstadoError } from "@/components/shared/Estado";
import { claveErrorDatos } from "@/datos/errores";
import { useMarcarNoRecuperado, usePrestamos, type Cobro, type Prestamo } from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";
import { diaBogota } from "@/dominio/fechas";
import { DialogoPago } from "@/features/prestamos/components/DialogoPago";
import {
  DialogoDetallePrestamo,
  DialogoEliminarPago,
  DialogoEliminarPrestamo,
  DialogoNoRecuperado,
} from "@/features/prestamos/components/DialogosPrestamo";
import { FormularioPrestamo } from "@/features/prestamos/components/FormularioPrestamo";
import {
  ListaPrestamos,
  type AccionPrestamo,
} from "@/features/prestamos/components/ListaPrestamos";
import { estaAbierto } from "@/features/prestamos/estado";

type Abierta =
  | { accion: "nuevo" }
  | { accion: Exclude<AccionPrestamo, "recuperar">; prestamo: Prestamo }
  | { accion: "editar_pago" | "eliminar_pago"; prestamo: Prestamo; cobro: Cobro }
  | null;

/**
 * Préstamos que hago (3.7, S1 a S7 y S26): lo que me deben, con pagos parciales que se pueden
 * corregir y no recuperados.
 */
export function Prestamos() {
  const { t } = useTranslation();
  const prestamos = usePrestamos();
  const recuperar = useMarcarNoRecuperado();
  const hoy = diaBogota(new Date());
  const [abierta, setAbierta] = useState<Abierta>(null);
  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    if (ver) setParametros({}, { replace: true });
  };
  const nuevo = () => setAbierta({ accion: "nuevo" });

  const lista = prestamos.data ?? [];

  // «Ver prestamo» desde Gastos o Ingresos llega con ?ver=<id> y abre su detalle (S8).
  const [parametros, setParametros] = useSearchParams();
  const ver = parametros.get("ver");
  const pedido = ver ? lista.find((x) => x.id === ver) : undefined;
  const ventana: Abierta = abierta ?? (pedido ? { accion: "detalle", prestamo: pedido } : null);
  const abiertos = lista.filter(estaAbierto);
  const porCobrar = abiertos.reduce((suma, p) => suma + p.saldo, 0);

  const elegir = (accion: AccionPrestamo, prestamo: Prestamo) => {
    if (accion !== "recuperar") return setAbierta({ accion, prestamo });
    recuperar.mutate(
      { id: prestamo.id, noRecuperado: false },
      {
        onSuccess: () => toast.success(t("prestamos.avisos.recuperado")),
        onError: (error) => toast.error(t(claveErrorDatos(error))),
      },
    );
  };

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex min-w-0 flex-col gap-xs">
          <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("prestamos.titulo")}</h1>
          {prestamos.isSuccess && lista.length > 0 && (
            <p className="text-body-md text-muted-foreground">
              {t("prestamos.porCobrar", { valor: formatearPesos(porCobrar) })} ·{" "}
              {t("prestamos.abiertos", { count: abiertos.length })}
            </p>
          )}
        </div>
        <Button onClick={nuevo}>
          <Plus aria-hidden="true" />
          {t("prestamos.nuevo")}
        </Button>
      </header>

      {prestamos.isPending ? (
        <EstadoCarga filas={3} />
      ) : prestamos.isError ? (
        <EstadoError
          mensaje={t("prestamos.errorMensaje")}
          alReintentar={() => void prestamos.refetch()}
        />
      ) : lista.length === 0 ? (
        <Estado
          Icono={HandCoins}
          titulo={t("prestamos.vacio.titulo")}
          mensaje={t("prestamos.vacio.mensaje")}
        >
          <Button onClick={nuevo}>
            <Plus aria-hidden="true" />
            {t("prestamos.vacio.crear")}
          </Button>
        </Estado>
      ) : (
        <ListaPrestamos prestamos={lista} hoy={hoy} alElegir={elegir} />
      )}

      {ventana?.accion === "nuevo" && <FormularioPrestamo abierta alCambiar={cerrar} hoy={hoy} />}
      {ventana?.accion === "editar" && (
        <FormularioPrestamo
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          prestamo={ventana.prestamo}
          alEliminar={() => setAbierta({ accion: "eliminar", prestamo: ventana.prestamo })}
        />
      )}
      {ventana?.accion === "detalle" && (
        <DialogoDetallePrestamo
          abierta
          alCambiar={cerrar}
          prestamo={ventana.prestamo}
          alPagar={() => setAbierta({ accion: "pago", prestamo: ventana.prestamo })}
          alEditar={() => setAbierta({ accion: "editar", prestamo: ventana.prestamo })}
          alEditarPago={(cobro) =>
            setAbierta({ accion: "editar_pago", prestamo: ventana.prestamo, cobro })
          }
          alEliminarPago={(cobro) =>
            setAbierta({ accion: "eliminar_pago", prestamo: ventana.prestamo, cobro })
          }
        />
      )}
      {ventana?.accion === "editar_pago" && (
        <DialogoPago
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          prestamo={ventana.prestamo}
          cobro={ventana.cobro}
        />
      )}
      {ventana?.accion === "eliminar_pago" && (
        <DialogoEliminarPago
          abierta
          alCambiar={cerrar}
          prestamo={ventana.prestamo}
          cobro={ventana.cobro}
        />
      )}
      {(ventana?.accion === "pago" || ventana?.accion === "pagado") && (
        <DialogoPago
          key={ventana.accion}
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          prestamo={ventana.prestamo}
          completo={ventana.accion === "pagado"}
        />
      )}
      {ventana?.accion === "no_recuperado" && (
        <DialogoNoRecuperado abierta alCambiar={cerrar} prestamo={ventana.prestamo} />
      )}
      {ventana?.accion === "eliminar" && (
        <DialogoEliminarPrestamo abierta alCambiar={cerrar} prestamo={ventana.prestamo} />
      )}
    </main>
  );
}
