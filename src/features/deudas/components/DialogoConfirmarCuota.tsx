import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorOrigen, type ValorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { useConfirmarCuota, type CuotaPendiente } from "@/datos/deudas";
import { usePresupuesto } from "@/datos/presupuesto";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga, rangoPeriodo } from "@/dominio/fechas";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; cuota: CuotaPendiente };

/**
 * Confirmar una cuota (S15): valor ajustable, fecha programada y origen (se puede cambiar solo
 * para esta cuota), con lo que pasa al confirmar. Un valor distinto replanifica las que faltan.
 */
export function DialogoConfirmarCuota({ abierta, alCambiar, cuota }: Props) {
  const { t, i18n } = useTranslation();
  const confirmar = useConfirmarCuota();
  const avisar = useAvisarSobrante();
  const { data: presupuesto } = usePresupuesto();
  const [valor, setValor] = useState<number | null>(cuota.valor);
  const [otroOrigen, setOtroOrigen] = useState(false);
  const [origen, setOrigen] = useState<ValorOrigen>({
    bolsaId: cuota.bolsaId,
    medioId: cuota.medioId,
    canalId: cuota.canalId,
  });
  const [intento, setIntento] = useState(false);

  const periodo = presupuesto?.periodos.find(
    (p) => p.inicio <= cuota.fecha && cuota.fecha <= p.fin,
  );
  const error = !valor
    ? "deudas.confirmar.valorRequerido"
    : valor > cuota.saldo
      ? "deudas.confirmar.excedeSaldo"
      : otroOrigen && !origen.bolsaId && !origen.medioId
        ? "deudas.formulario.origenRequerido"
        : null;
  const efecto =
    valor && valor <= cuota.saldo
      ? [
          cuota.afectaPresupuesto
            ? periodo
              ? t("deudas.confirmar.cuentaPeriodo", {
                  periodo: rangoPeriodo(periodo.inicio, periodo.fin, i18n.language),
                })
              : null
            : t("deudas.confirmar.noAfecta"),
          t("deudas.confirmar.saldoBaja", { valor: formatearPesos(cuota.saldo - valor) }),
          valor !== cuota.valor && valor < cuota.saldo ? t("deudas.confirmar.replanifica") : null,
        ]
          .filter(Boolean)
          .join(" ")
      : null;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (error || !valor) return;
    confirmar.mutate(
      {
        id: cuota.id,
        fecha: cuota.fecha,
        ...(valor !== cuota.valor && { valor }),
        ...(otroOrigen && { origen }),
      },
      {
        onSuccess: (advertencia) => {
          toast.success(t("deudas.avisos.cuotaConfirmada"));
          if (advertencia) avisar(cuota.fecha);
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t("deudas.confirmar.titulo", { titulo: cuota.titulo })}
      descripcion={[
        t("deudas.cuota", { n: cuota.numero, total: cuota.numCuotas }),
        cuota.personaNombre,
        fechaLarga(cuota.fecha, i18n.language),
      ].join(" · ")}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-cuota" disabled={confirmar.isPending}>
            {confirmar.isPending ? t("comun.guardando") : t("deudas.confirmar.confirmar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-cuota"
        noValidate
        onSubmit={guardar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("deudas.confirmar.valor")}
          valor={valor}
          alCambiar={(v) => {
            setValor(v);
            confirmar.reset();
          }}
          ayuda={t("deudas.confirmar.programada", { valor: formatearPesos(cuota.valor) })}
          error={
            intento && error && error !== "deudas.formulario.origenRequerido" ? t(error) : null
          }
        />
        {efecto && (
          <p
            role="status"
            className="rounded-card bg-accent p-md text-body-md text-accent-foreground"
          >
            {efecto}
          </p>
        )}
        <p className="text-body-sm text-muted-foreground">
          {t("deudas.confirmar.origen", {
            origen: [cuota.origenNombre, cuota.canalNombre].filter(Boolean).join(" · "),
          })}
        </p>
        <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
          <Checkbox checked={otroOrigen} onCheckedChange={(v) => setOtroOrigen(v === true)} />
          {t("deudas.confirmar.otroOrigen")}
        </label>
        {otroOrigen && (
          <SelectorOrigen
            valor={origen}
            alCambiar={setOrigen}
            salida={valor}
            error={intento && error === "deudas.formulario.origenRequerido" ? t(error) : null}
          />
        )}
        <AvisoError error={confirmar.error} />
      </form>
    </Ventana>
  );
}
