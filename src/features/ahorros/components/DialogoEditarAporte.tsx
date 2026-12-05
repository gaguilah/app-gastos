import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { Ventana } from "@/components/shared/Ventana";
import { useEditarAporte } from "@/datos/ahorros";
import type { Movimiento } from "@/datos/bolsas";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  movimiento: Movimiento;
  hoy: string;
};

/**
 * Corrige un aporte confirmado (Etapa 9A, S7 a S9): valor, fecha, nota y, si salió de un medio
 * directo, si afecta el presupuesto. El origen no cambia.
 */
export function DialogoEditarAporte({ abierta, alCambiar, movimiento: m, hoy }: Props) {
  const { t } = useTranslation();
  const editar = useEditarAporte();
  const desdeMedio = m.medioId !== null;
  const [valor, setValor] = useState<number | null>(m.valor);
  const [fecha, setFecha] = useState(m.fecha);
  const [nota, setNota] = useState(m.titulo ?? "");
  const [afecta, setAfecta] = useState(m.afectaPresupuesto);
  const [intento, setIntento] = useState(false);
  const errorFecha = !fecha
    ? t("ahorros.editarAporte.fechaRequerida")
    : fecha > hoy
      ? t("ahorros.editarAporte.fechaFutura")
      : null;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!valor || errorFecha) return;
    editar.mutate(
      { id: m.id, valor, fecha, nota, afectaPresupuesto: desdeMedio && afecta },
      {
        onSuccess: () => {
          toast.success(t("ahorros.avisos.aporteEditado"));
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t("ahorros.editarAporte.titulo")}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-editar-aporte" disabled={editar.isPending}>
            {editar.isPending ? t("comun.guardando") : t("ahorros.editarAporte.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-editar-aporte"
        noValidate
        onSubmit={guardar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("ahorros.editarAporte.valor")}
          valor={valor}
          autoFocus
          alCambiar={(v) => {
            setValor(v);
            editar.reset();
          }}
          error={intento && !valor ? t("ahorros.formulario.valorRequerido") : null}
        />
        <Campo
          etiqueta={t("ahorros.editarAporte.fecha")}
          type="date"
          max={hoy}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          error={intento ? errorFecha : null}
        />
        <Campo
          etiqueta={t("ahorros.editarAporte.nota")}
          value={nota}
          maxLength={200}
          onChange={(e) => setNota(e.target.value)}
        />
        {desdeMedio ? (
          <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
            <Checkbox checked={afecta} onCheckedChange={(v) => setAfecta(v === true)} />
            {t("ahorros.confirmar.afecta")}
          </label>
        ) : (
          m.contraparte && (
            <p className="text-body-sm text-muted-foreground">
              {t("ahorros.editarAporte.desdeBolsa", { origen: m.contraparte })}
            </p>
          )
        )}
        <AvisoError error={editar.error} />
      </form>
    </Ventana>
  );
}
