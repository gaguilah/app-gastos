import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorOrigen, type ValorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { useRegistrarAbono, type Deuda, type ModoAbono } from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { proyectarAbono } from "@/dominio/deudas";
import { mesAnio } from "@/dominio/fechas";
import { nombreDeuda } from "../estado";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  deuda: Deuda;
};

const modos: ModoAbono[] = ["plazo", "cuota"];

/**
 * Abono extraordinario (S16): valor hasta el saldo, fecha, origen y si reduce el plazo o la cuota,
 * con cómo quedaría la deuda antes de guardarlo.
 */
export function DialogoAbono({ abierta, alCambiar, hoy, deuda }: Props) {
  const { t, i18n } = useTranslation();
  const registrar = useRegistrarAbono();
  const avisar = useAvisarSobrante();
  const [valor, setValor] = useState<number | null>(null);
  const [fecha, setFecha] = useState(hoy);
  const [modo, setModo] = useState<ModoAbono>("plazo");
  const [origen, setOrigen] = useState<ValorOrigen>({
    bolsaId: deuda.bolsaId,
    medioId: deuda.medioId,
    canalId: deuda.canalId,
  });
  const [intento, setIntento] = useState(false);

  const errores = {
    valor: !valor
      ? "deudas.abono.valorRequerido"
      : valor > deuda.saldo
        ? "deudas.abono.excedeSaldo"
        : null,
    fecha: !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
      ? "deudas.abono.fechaRequerida"
      : fecha > hoy
        ? "deudas.abono.fechaFutura"
        : fecha < deuda.fecha
          ? "deudas.abono.fechaAnterior"
          : null,
    origen: !origen.bolsaId && !origen.medioId ? "deudas.formulario.origenRequerido" : null,
  };
  const mensaje = (clave: string | null) => (intento && clave ? t(clave) : null);

  const proyeccion =
    valor && valor <= deuda.saldo
      ? proyectarAbono({
          saldo: deuda.saldo,
          valorCuota: deuda.valorProxima ?? deuda.valorCuota,
          restantes: deuda.numCuotas - deuda.cuotasPagadas,
          proximaCuota: deuda.proximaCuota,
          abono: valor,
          modo,
        })
      : null;
  const efecto = !proyeccion
    ? null
    : proyeccion.saldo === 0
      ? t("deudas.abono.salda")
      : [
          t("deudas.abono.saldoBaja", { valor: formatearPesos(proyeccion.saldo) }),
          t("deudas.abono.quedarian", {
            count: proyeccion.cuotas,
            valor: formatearPesos(proyeccion.valorCuota),
          }),
          proyeccion.ultimaCuota
            ? t("deudas.abono.ultima", { fecha: mesAnio(proyeccion.ultimaCuota, i18n.language) })
            : null,
        ]
          .filter(Boolean)
          .join(" ");

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!valor || Object.values(errores).some(Boolean)) return;
    registrar.mutate(
      { deudaId: deuda.id, valor, fecha, modo, ...origen },
      {
        onSuccess: (advertencia) => {
          toast.success(t("deudas.avisos.abono"));
          if (advertencia) avisar(fecha);
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t("deudas.abono.titulo", { nombre: nombreDeuda(deuda) })}
      descripcion={t("deudas.abono.saldoActual", { valor: formatearPesos(deuda.saldo) })}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-abono" disabled={registrar.isPending}>
            {registrar.isPending ? t("comun.guardando") : t("deudas.abono.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-abono"
        noValidate
        onSubmit={guardar}
        className="flex flex-col gap-md pb-md"
      >
        <CampoMonto
          etiqueta={t("deudas.abono.valor")}
          valor={valor}
          autoFocus
          alCambiar={(v) => {
            setValor(v);
            registrar.reset();
          }}
          error={mensaje(errores.valor)}
        />
        <fieldset className="flex flex-col gap-xs">
          <legend className="mb-xs text-body-md font-medium">{t("deudas.abono.aplicarA")}</legend>
          <RadioGroup
            value={modo}
            onValueChange={(v) => setModo(v as ModoAbono)}
            className="gap-xs"
          >
            {modos.map((m) => (
              <label
                key={m}
                className="flex min-h-touch cursor-pointer items-center gap-sm rounded-control border px-md py-sm text-body-md has-[[data-state=checked]]:border-primary"
              >
                <RadioGroupItem value={m} />
                <span className="flex flex-col">
                  <span className="font-medium">{t(`deudas.abono.modo.${m}`)}</span>
                  <span className="text-body-sm text-muted-foreground">
                    {t(`deudas.abono.modoAyuda.${m}`)}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>
        </fieldset>
        {efecto && (
          <p
            role="status"
            className="rounded-card bg-accent p-md text-body-md text-accent-foreground"
          >
            {efecto}
          </p>
        )}
        <Campo
          etiqueta={t("deudas.abono.fecha")}
          type="date"
          min={deuda.fecha}
          max={hoy}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          error={mensaje(errores.fecha)}
        />
        <SelectorOrigen
          valor={origen}
          alCambiar={setOrigen}
          salida={valor}
          error={mensaje(errores.origen)}
        />
        <AvisoError error={registrar.error} />
      </form>
    </Ventana>
  );
}
