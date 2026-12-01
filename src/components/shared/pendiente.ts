import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useConfirmarPendiente } from "@/datos/periodicos";
import type { Frecuencia } from "@/dominio/periodicos";
import { useAvisarSobrante } from "./avisoSobrante";

/** Lo que los diálogos necesitan de un gasto pendiente, venga de Periódicos o de Gastos. */
export type DatosPendiente = {
  id: string;
  titulo: string;
  fecha: string;
  valor: number;
  frecuencia: Frecuencia | null;
  origenNombre: string | null;
  /** Valor de la regla hoy, si se conoce («La regla dice $X»). */
  valorRegla?: number;
};

/** «Periódico mensual · Débito». */
export function useSubtituloPendiente() {
  const { t } = useTranslation();
  return (p: DatosPendiente) =>
    [p.frecuencia ? t(`periodicos.periodico.${p.frecuencia}`) : null, p.origenNombre]
      .filter(Boolean)
      .join(" · ");
}

/** Confirmar con el valor de la regla; si el período está cerrado, avisa del sobrante (S8). */
export function useConfirmarRapido() {
  const { t } = useTranslation();
  const confirmar = useConfirmarPendiente();
  const avisar = useAvisarSobrante();
  return {
    confirmar: (p: DatosPendiente) =>
      confirmar.mutate(
        { id: p.id, fecha: p.fecha },
        {
          onSuccess: (advertencia) => {
            toast.success(t("periodicos.avisos.confirmado"));
            if (advertencia) avisar(p.fecha);
          },
          onError: () => toast.error(t("periodicos.avisos.noConfirmado")),
        },
      ),
    pendiente: confirmar.isPending,
  };
}
