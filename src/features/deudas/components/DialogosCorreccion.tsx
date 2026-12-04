import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorBolsa } from "@/components/shared/SelectorBolsa";
import { Ventana } from "@/components/shared/Ventana";
import {
  useDeshacerCuota,
  useEliminarAbono,
  useEliminarRecibido,
  useGuardarRecibido,
  type Deuda,
  type Recibido,
} from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga } from "@/dominio/fechas";

type Base = { abierta: boolean; alCambiar: (abierta: boolean) => void };

/** Cuota pagada que se deshace: desde el detalle de la deuda o desde Gastos. */
export type CuotaADeshacer = {
  gastoId: string;
  numero: number;
  numCuotas: number;
  fecha: string;
  valor: number;
};

/**
 * Deshacer la confirmación de la última cuota pagada (S27): se quita su gasto, vuelve a quedar por
 * confirmar con el valor del plan y las cuotas que faltan se recalculan.
 */
export function DialogoDeshacerCuota({
  abierta,
  alCambiar,
  cuota,
}: Base & { cuota: CuotaADeshacer }) {
  const { t } = useTranslation();
  const deshacer = useDeshacerCuota();
  const avisar = useAvisarSobrante();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("deudas.deshacer.titulo", { n: cuota.numero, total: cuota.numCuotas })}
      descripcion={t("deudas.deshacer.mensaje", { valor: formatearPesos(cuota.valor) })}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={deshacer.isPending}
            onClick={() =>
              deshacer.mutate(
                { gastoId: cuota.gastoId, fecha: cuota.fecha },
                {
                  onSuccess: (sobrante) => {
                    toast.success(t("deudas.avisos.deshecha"));
                    if (sobrante) avisar(cuota.fecha);
                    alCambiar(false);
                  },
                },
              )
            }
          >
            {deshacer.isPending ? t("comun.guardando") : t("deudas.deshacer.deshacer")}
          </Button>
        </>
      }
    >
      <AvisoError error={deshacer.error} />
    </Ventana>
  );
}

/** Abono que se elimina: desde el detalle llega el abono; desde Gastos, su gasto. */
export type AbonoAEliminar = { abonoId?: string; gastoId?: string; fecha: string; valor: number };

/** Eliminar un abono (S28): se quita su gasto y las cuotas se recalculan como antes del abono. */
export function DialogoEliminarAbono({
  abierta,
  alCambiar,
  abono,
}: Base & { abono: AbonoAEliminar }) {
  const { t, i18n } = useTranslation();
  const eliminar = useEliminarAbono();
  const avisar = useAvisarSobrante();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("deudas.eliminarAbono.titulo")}
      descripcion={t("deudas.eliminarAbono.mensaje", {
        valor: formatearPesos(abono.valor),
        fecha: fechaLarga(abono.fecha, i18n.language),
      })}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(abono, {
                onSuccess: (sobrante) => {
                  toast.success(t("deudas.avisos.abonoEliminado"));
                  if (sobrante) avisar(abono.fecha);
                  alCambiar(false);
                },
              })
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("deudas.eliminarAbono.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}

/** El dinero no entró a ninguna bolsa, por ejemplo si llegó a la cuenta del banco. */
const SIN_BOLSA = "ninguna";

type PropsRecibido = Base & { deuda: Deuda; recibido: Recibido | null };

/**
 * Agregar o corregir el dinero recibido de un crédito o un préstamo de una persona (S29): valor, a
 * qué bolsa entró y si suma al presupuesto. Su fecha es la de la deuda.
 */
export function DialogoRecibido({ abierta, alCambiar, deuda, recibido }: PropsRecibido) {
  const { t, i18n } = useTranslation();
  const guardar = useGuardarRecibido();
  const avisar = useAvisarSobrante();
  const [valor, setValor] = useState<number | null>(recibido?.valor ?? null);
  const [destino, setDestino] = useState<string | null>(
    recibido ? (recibido.bolsaId ?? SIN_BOLSA) : null,
  );
  const [suma, setSuma] = useState(recibido?.sumaPresupuesto ?? false);
  const [intento, setIntento] = useState(false);
  const errorValor = !valor ? t("deudas.recibido.valorRequerido") : null;
  const errorDestino = !destino ? t("deudas.recibido.destinoRequerido") : null;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!valor || !destino) return;
    guardar.mutate(
      {
        deudaId: deuda.id,
        fecha: deuda.fecha,
        valor,
        bolsaId: destino === SIN_BOLSA ? null : destino,
        sumaPresupuesto: suma,
      },
      {
        onSuccess: (sobrante) => {
          toast.success(t("deudas.avisos.recibidoGuardado"));
          if (sobrante) avisar(deuda.fecha);
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t(recibido ? "deudas.recibido.tituloEditar" : "deudas.recibido.titulo")}
      descripcion={t("deudas.recibido.descripcion", {
        fecha: fechaLarga(deuda.fecha, i18n.language),
      })}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-recibido" disabled={guardar.isPending}>
            {guardar.isPending ? t("comun.guardando") : t("comun.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-recibido"
        noValidate
        onSubmit={enviar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("deudas.recibido.valor")}
          valor={valor}
          alCambiar={setValor}
          autoFocus={!recibido}
          error={intento ? errorValor : null}
        />
        <SelectorBolsa
          etiqueta={t("deudas.recibido.destino")}
          valor={destino}
          alCambiar={setDestino}
          extras={[
            {
              valor: SIN_BOLSA,
              etiqueta: t("ingresos.formulario.sinBolsa"),
              ayuda: t("ingresos.formulario.sinBolsaAyuda"),
            },
          ]}
          error={intento ? errorDestino : null}
        />
        <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
          <Checkbox checked={suma} onCheckedChange={(v) => setSuma(v === true)} />
          {t("ingresos.formulario.sumaPresupuesto")}
        </label>
        <p className="text-body-sm text-muted-foreground">{t("deudas.recibido.ayuda")}</p>
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}

/** Quitar el dinero recibido de una deuda (S29). */
export function DialogoEliminarRecibido({
  abierta,
  alCambiar,
  deuda,
  recibido,
}: Base & { deuda: Deuda; recibido: Recibido }) {
  const { t } = useTranslation();
  const eliminar = useEliminarRecibido();
  const avisar = useAvisarSobrante();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("deudas.eliminarRecibido.titulo")}
      descripcion={t("deudas.eliminarRecibido.mensaje", {
        valor: formatearPesos(recibido.valor),
      })}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(
                { deudaId: deuda.id, fecha: deuda.fecha },
                {
                  onSuccess: (sobrante) => {
                    toast.success(t("deudas.avisos.recibidoEliminado"));
                    if (sobrante) avisar(deuda.fecha);
                    alCambiar(false);
                  },
                },
              )
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("deudas.eliminarRecibido.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}
