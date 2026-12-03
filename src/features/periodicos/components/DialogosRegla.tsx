import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Ventana } from "@/components/shared/Ventana";
import { useEliminarRegla, usePausarRegla, type Regla } from "@/datos/periodicos";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; regla: Regla };

/** Pausar: no se crean pendientes hasta reanudar; lo registrado se conserva (S12). */
export function DialogoPausarRegla({ abierta, alCambiar, regla }: Props) {
  const { t } = useTranslation();
  const pausar = usePausarRegla();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("periodicos.pausar.titulo", { titulo: regla.titulo })}
      descripcion={t("periodicos.pausar.mensaje")}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            disabled={pausar.isPending}
            onClick={() =>
              pausar.mutate(regla.id, {
                onSuccess: () => {
                  toast.success(t("periodicos.avisos.pausada"));
                  alCambiar(false);
                },
              })
            }
          >
            {pausar.isPending ? t("comun.guardando") : t("periodicos.pausar.pausar")}
          </Button>
        </>
      }
    >
      <AvisoError error={pausar.error} />
    </Ventana>
  );
}

/** Eliminar: los confirmados se conservan; los pendientes de la regla se borran (S13). */
export function DialogoEliminarRegla({ abierta, alCambiar, regla }: Props) {
  const { t } = useTranslation();
  const eliminar = useEliminarRegla();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("periodicos.eliminar.titulo", { titulo: regla.titulo })}
      descripcion={t("periodicos.eliminar.mensaje")}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(regla.id, {
                onSuccess: () => {
                  toast.success(t("periodicos.avisos.eliminada"));
                  alCambiar(false);
                },
              })
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("periodicos.eliminar.eliminar")}
          </Button>
        </>
      }
    >
      {regla.pendientes > 0 && (
        <p className="text-body-md">
          {t("periodicos.eliminar.pendientes", { count: regla.pendientes })}
        </p>
      )}
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}
