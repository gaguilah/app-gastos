import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Ventana } from "@/components/shared/Ventana";
import { useBolsas } from "@/datos/bolsas";
import { useEliminarGasto, type Gasto } from "@/datos/gastos";
import { usePresupuesto } from "@/datos/presupuesto";
import { formatearPesos } from "@/dominio/dinero";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; gasto: Gasto };

/** Confirma y dice cuánto sube el disponible y la bolsa, y qué se conserva (S16). */
export function DialogoEliminarGasto({ abierta, alCambiar, gasto }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const eliminar = useEliminarGasto();
  const { data: bolsas } = useBolsas();
  const { data: presupuesto } = usePresupuesto();
  const periodo = presupuesto?.periodos.find(
    (p) => p.inicio <= gasto.fecha && gasto.fecha <= p.fin,
  );
  const bolsa = gasto.bolsaId ? bolsas?.find((b) => b.id === gasto.bolsaId) : undefined;
  const valor = formatearPesos(gasto.valor);

  const textos = [
    periodo
      ? t("gastos.eliminar.disponibleSube", {
          valor,
          disponible: formatearPesos(periodo.disponible + gasto.valor),
        })
      : t("gastos.eliminar.sale", { valor }),
    bolsa &&
      t("gastos.eliminar.bolsaSube", {
        nombre: bolsa.nombre,
        saldo: formatearPesos(bolsa.saldo + gasto.valor),
      }),
    gasto.lugarNombre
      ? t("gastos.eliminar.conservaLugar", { lugar: gasto.lugarNombre })
      : t("gastos.eliminar.conserva"),
    t("gastos.eliminar.noDeshacer"),
  ];

  const confirmar = () =>
    eliminar.mutate(
      { id: gasto.id, fecha: gasto.fecha },
      {
        onSuccess: (advertencia) => {
          toast.success(t("gastos.avisos.eliminado"));
          if (advertencia)
            toast.warning(t("gastos.avisos.sobranteNegativo"), {
              action: periodo && {
                label: t("gastos.avisos.verCierre"),
                onClick: () => void navigate(`/presupuesto/${periodo.id}`),
              },
            });
          alCambiar(false);
        },
      },
    );

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("gastos.eliminar.titulo", { titulo: gasto.titulo })}
      descripcion={textos.filter(Boolean).join(" ")}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button variant="destructive" onClick={confirmar} disabled={eliminar.isPending}>
            {eliminar.isPending ? t("comun.guardando") : t("gastos.eliminar.eliminar")}
          </Button>
        </>
      }
    >
      {eliminar.error ? (
        <div className="pb-md">
          <AvisoError error={eliminar.error} />
        </div>
      ) : null}
    </Ventana>
  );
}
