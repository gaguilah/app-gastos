import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { useConfirmarCuota, type CuotaPendiente } from "@/datos/deudas";

/** Confirmar una cuota con su valor y origen programados (S14); avisa del sobrante si toca. */
export function useConfirmarCuotaRapido() {
  const { t } = useTranslation();
  const confirmar = useConfirmarCuota();
  const avisar = useAvisarSobrante();
  return (c: CuotaPendiente) =>
    confirmar.mutate(
      { id: c.id, fecha: c.fecha },
      {
        onSuccess: (advertencia) => {
          toast.success(t("deudas.avisos.cuotaConfirmada"));
          if (advertencia) avisar(c.fecha);
        },
        onError: () => toast.error(t("deudas.avisos.noConfirmada")),
      },
    );
}
