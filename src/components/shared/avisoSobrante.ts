import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { usePresupuesto } from "@/datos/presupuesto";

/**
 * Aviso de sobrante negativo después de guardar en un período cerrado (3.1, Etapa 7 S13), con el
 * enlace a ese cierre.
 */
export function useAvisarSobrante() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: presupuesto } = usePresupuesto();
  return (fecha: string) => {
    const cerrado = presupuesto?.periodos.find(
      (p) => p.cerrado && p.inicio <= fecha && fecha <= p.fin,
    );
    toast.warning(t("gastos.avisos.sobranteNegativo"), {
      action: cerrado && {
        label: t("gastos.avisos.verCierre"),
        onClick: () => void navigate(`/presupuesto/${cerrado.id}`),
      },
    });
  };
}
