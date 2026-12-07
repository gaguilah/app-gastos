import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Ventana } from "@/components/shared/Ventana";
import { useEliminarAporte, useEliminarRetiro, type Meta } from "@/datos/ahorros";
import type { Movimiento } from "@/datos/bolsas";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga } from "@/dominio/fechas";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  meta: Meta;
  movimiento: Movimiento;
};

/** Deshace un aporte o un retiro de la meta (Etapa 9A, S15 a S17). */
export function DialogoEliminarMovimiento({ abierta, alCambiar, meta, movimiento: m }: Props) {
  const { t, i18n } = useTranslation();
  const esAporte = m.tipo === "aporte";
  const eliminarAporte = useEliminarAporte();
  const eliminarRetiro = useEliminarRetiro();
  const eliminar = esAporte ? eliminarAporte : eliminarRetiro;
  const valor = Math.abs(m.valor);
  const datos = {
    valor: formatearPesos(valor),
    saldo: formatearPesos(meta.saldo - m.valor),
    origen: m.contraparte,
    destino: m.contraparte,
  };
  const mensaje = !esAporte
    ? "retiro"
    : m.afectaPresupuesto
      ? "aportePresupuesto"
      : m.medioId === null && m.contraparte
        ? "aporteBolsa"
        : "aporte";

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t(`ahorros.eliminarMovimiento.${esAporte ? "tituloAporte" : "tituloRetiro"}`, {
        fecha: fechaLarga(m.fecha, i18n.language),
      })}
      descripcion={t(`ahorros.eliminarMovimiento.${mensaje}`, datos)}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(m.id, {
                onSuccess: () => {
                  toast.success(
                    t(`ahorros.avisos.${esAporte ? "aporteEliminado" : "retiroEliminado"}`),
                  );
                  alCambiar(false);
                },
              })
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("ahorros.eliminarMovimiento.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}
