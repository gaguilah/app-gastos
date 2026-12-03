import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirmarPendiente, useOmitirPendiente } from "@/datos/periodicos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga } from "@/dominio/fechas";
import { AvisoError } from "./AvisoError";
import { CampoMonto } from "./CampoMonto";
import { Ventana } from "./Ventana";
import { useAvisarSobrante } from "./avisoSobrante";
import { useSubtituloPendiente, type DatosPendiente } from "./pendiente";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; pendiente: DatosPendiente };

/** «Ajustar valor y confirmar»: valor de esta vez y, si se marca, de ahora en adelante (S8). */
export function DialogoAjustarPendiente({ abierta, alCambiar, pendiente }: Props) {
  const { t } = useTranslation();
  const confirmar = useConfirmarPendiente();
  const avisar = useAvisarSobrante();
  const subtitulo = useSubtituloPendiente()(pendiente);
  const [valor, setValor] = useState<number | null>(pendiente.valor);
  const [enAdelante, setEnAdelante] = useState(false);
  const [intento, setIntento] = useState(false);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!valor) return;
    confirmar.mutate(
      { id: pendiente.id, fecha: pendiente.fecha, valor, enAdelante },
      {
        onSuccess: (advertencia) => {
          toast.success(t("periodicos.avisos.confirmado"));
          if (advertencia) avisar(pendiente.fecha);
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={pendiente.titulo}
      descripcion={subtitulo || undefined}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-ajustar" disabled={confirmar.isPending}>
            {confirmar.isPending ? t("comun.guardando") : t("periodicos.ajustar.confirmar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-ajustar"
        noValidate
        onSubmit={guardar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("periodicos.ajustar.valor")}
          valor={valor}
          autoFocus
          alCambiar={(v) => {
            setValor(v);
            confirmar.reset();
          }}
          ayuda={
            pendiente.valorRegla !== undefined
              ? t("periodicos.ajustar.reglaDice", { valor: formatearPesos(pendiente.valorRegla) })
              : undefined
          }
          error={intento && !valor ? t("periodicos.formulario.valorRequerido") : null}
        />
        <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
          <Checkbox checked={enAdelante} onCheckedChange={(v) => setEnAdelante(v === true)} />
          {t("periodicos.ajustar.enAdelante")}
        </label>
        <AvisoError error={confirmar.error} />
      </form>
    </Ventana>
  );
}

/** «Omitir esta vez»: no se registra y no se vuelve a generar; la regla sigue activa (S9). */
export function DialogoOmitirPendiente({ abierta, alCambiar, pendiente }: Props) {
  const { t, i18n } = useTranslation();
  const omitir = useOmitirPendiente();

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("periodicos.omitir.titulo", {
        titulo: pendiente.titulo,
        fecha: fechaLarga(pendiente.fecha, i18n.language),
      })}
      descripcion={t("periodicos.omitir.mensaje")}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            disabled={omitir.isPending}
            onClick={() =>
              omitir.mutate(pendiente.id, {
                onSuccess: () => {
                  toast.success(t("periodicos.avisos.omitido"));
                  alCambiar(false);
                },
              })
            }
          >
            {omitir.isPending ? t("comun.guardando") : t("periodicos.omitir.omitir")}
          </Button>
        </>
      }
    >
      <AvisoError error={omitir.error} />
    </Ventana>
  );
}
