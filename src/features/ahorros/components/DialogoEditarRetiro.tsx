import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { Ventana } from "@/components/shared/Ventana";
import { useEditarRetiro, type Meta } from "@/datos/ahorros";
import type { Movimiento } from "@/datos/bolsas";
import { formatearPesos } from "@/dominio/dinero";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  meta: Meta;
  movimiento: Movimiento;
  hoy: string;
};

/**
 * Corrige un retiro (Etapa 9A, S14): valor, fecha y motivo. La bolsa de destino no cambia y su
 * entrada sigue al retiro. No se retira más de lo que hay en la meta.
 */
export function DialogoEditarRetiro({ abierta, alCambiar, meta, movimiento: m, hoy }: Props) {
  const { t } = useTranslation();
  const editar = useEditarRetiro();
  // En la bolsa de la meta el retiro es una salida: su valor llega negativo.
  const disponible = meta.saldo - m.valor;
  const [valor, setValor] = useState<number | null>(-m.valor);
  const [fecha, setFecha] = useState(m.fecha);
  const [motivo, setMotivo] = useState(m.titulo ?? "");
  const [intento, setIntento] = useState(false);
  const excede = valor !== null && valor > disponible;
  const errorValor = excede
    ? t("ahorros.retiro.excede", { saldo: formatearPesos(disponible) })
    : intento && !valor
      ? t("ahorros.formulario.valorRequerido")
      : null;
  const errorFecha = !fecha
    ? t("ahorros.editarRetiro.fechaRequerida")
    : fecha > hoy
      ? t("ahorros.editarRetiro.fechaFutura")
      : null;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!valor || excede || errorFecha) return;
    editar.mutate(
      { id: m.id, valor, fecha, motivo: motivo.trim() },
      {
        onSuccess: () => {
          toast.success(t("ahorros.avisos.retiroEditado"));
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t("ahorros.editarRetiro.titulo")}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-editar-retiro" disabled={editar.isPending}>
            {editar.isPending ? t("comun.guardando") : t("ahorros.editarRetiro.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-editar-retiro"
        noValidate
        onSubmit={guardar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("ahorros.editarRetiro.valor")}
          valor={valor}
          autoFocus
          alCambiar={(v) => {
            setValor(v);
            editar.reset();
          }}
          error={errorValor}
        />
        <Campo
          etiqueta={t("ahorros.editarRetiro.fecha")}
          type="date"
          max={hoy}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          error={intento ? errorFecha : null}
        />
        <Campo
          etiqueta={t("ahorros.editarRetiro.motivo")}
          autoComplete="off"
          value={motivo}
          maxLength={200}
          onChange={(e) => setMotivo(e.target.value)}
        />
        {m.contraparte && (
          <p className="text-body-sm text-muted-foreground">
            {t("ahorros.editarRetiro.destino", { destino: m.contraparte })}
          </p>
        )}
        <AvisoError error={editar.error} />
      </form>
    </Ventana>
  );
}
