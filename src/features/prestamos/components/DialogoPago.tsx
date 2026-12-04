import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorBolsa } from "@/components/shared/SelectorBolsa";
import { Ventana } from "@/components/shared/Ventana";
import { useEditarCobro, useRegistrarCobro, type Cobro, type Prestamo } from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";

/** El pago no entra a ninguna bolsa, por ejemplo si llega a la cuenta del banco. */
const SIN_BOLSA = "ninguna";

// Los mensajes son claves de i18n. El servidor repite estas reglas (registrar_cobro, editar_cobro).
const esquema = (hoy: string, prestamo: Prestamo, maximo: number) =>
  z.object({
    valor: z
      .number("prestamos.pago.valorRequerido")
      .int()
      .positive("prestamos.pago.valorRequerido")
      .refine((v) => v <= maximo, "prestamos.pago.excedeSaldo"),
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "prestamos.pago.fechaRequerida")
      .refine((f) => f <= hoy, "prestamos.pago.fechaFutura")
      .refine((f) => f >= prestamo.fecha, "prestamos.pago.fechaAnterior"),
    destino: z.string("prestamos.pago.destinoRequerido"),
    sumaPresupuesto: z.boolean(),
  });
type Entrada = z.input<ReturnType<typeof esquema>>;
type Valores = z.output<ReturnType<typeof esquema>>;

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  prestamo: Prestamo;
  /** «Marcar como pagado»: el saldo completo ya escrito (S4). */
  completo?: boolean;
  /** Pago que se corrige (S26): el valor puede llegar al saldo más lo que ya era este pago. */
  cobro?: Cobro;
};

/**
 * Registrar un pago de un préstamo (S3 y S4), o corregirlo (S26): valor hasta el saldo, fecha, a qué
 * bolsa entra y si suma al presupuesto. Es un ingreso «Cobro de préstamo» que no cuenta en las
 * estadísticas.
 */
export function DialogoPago({ abierta, alCambiar, hoy, prestamo, completo = false, cobro }: Props) {
  const { t } = useTranslation();
  const registrar = useRegistrarCobro();
  const editar = useEditarCobro();
  const guardar = cobro ? editar : registrar;
  const avisar = useAvisarSobrante();
  const maximo = prestamo.saldo + (cobro?.valor ?? 0);
  const { register, handleSubmit, control, formState } = useForm<Entrada, unknown, Valores>({
    resolver: zodResolver(esquema(hoy, prestamo, maximo)),
    defaultValues: cobro
      ? {
          valor: cobro.valor,
          fecha: cobro.fecha,
          destino: cobro.bolsaId ?? SIN_BOLSA,
          sumaPresupuesto: cobro.sumaPresupuesto,
        }
      : {
          valor: completo ? prestamo.saldo : undefined,
          fecha: hoy,
          sumaPresupuesto: true,
        },
  });
  const valor = useWatch({ control, name: "valor" });
  const mensaje = (clave?: string) => (clave ? t(clave) : null);
  const { errors } = formState;
  const quedaria = valor && valor <= maximo ? maximo - valor : null;

  const enviar = (v: Valores) => {
    const datos = {
      valor: v.valor,
      fecha: v.fecha,
      bolsaId: v.destino === SIN_BOLSA ? null : v.destino,
      sumaPresupuesto: v.sumaPresupuesto,
    };
    if (cobro)
      return editar.mutate(
        { ...datos, id: cobro.id, fechaAnterior: cobro.fecha },
        {
          onSuccess: (sobrante) => {
            toast.success(t("prestamos.avisos.pagoEditado"));
            if (sobrante) avisar(v.fecha);
            alCambiar(false);
          },
        },
      );
    registrar.mutate(
      { ...datos, prestamoId: prestamo.id },
      {
        onSuccess: () => {
          toast.success(
            t(v.valor === prestamo.saldo ? "prestamos.avisos.pagado" : "prestamos.avisos.pago"),
          );
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t(
        cobro
          ? "prestamos.pago.tituloEditar"
          : completo
            ? "prestamos.pago.tituloPagado"
            : "prestamos.pago.titulo",
        { nombre: prestamo.personaNombre },
      )}
      descripcion={t("prestamos.pago.saldoActual", { valor: formatearPesos(prestamo.saldo) })}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-pago" disabled={guardar.isPending}>
            {guardar.isPending
              ? t("comun.guardando")
              : t(cobro ? "prestamos.pago.guardarCambios" : "prestamos.pago.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-pago"
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="flex flex-col gap-md pb-md"
      >
        <Controller
          control={control}
          name="valor"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("prestamos.pago.valor")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              autoFocus={!completo && !cobro}
              error={mensaje(errors.valor?.message)}
            />
          )}
        />
        {quedaria !== null && (
          <p
            role="status"
            className="rounded-card bg-accent p-md text-body-md text-accent-foreground"
          >
            {quedaria === 0
              ? t("prestamos.pago.quedaPagado")
              : t("prestamos.pago.quedaria", { valor: formatearPesos(quedaria) })}
          </p>
        )}
        <Campo
          etiqueta={t("prestamos.pago.fecha")}
          type="date"
          min={prestamo.fecha}
          max={hoy}
          error={mensaje(errors.fecha?.message)}
          {...register("fecha")}
        />
        <Controller
          control={control}
          name="destino"
          render={({ field }) => (
            <SelectorBolsa
              etiqueta={t("prestamos.pago.destino")}
              valor={field.value ?? null}
              alCambiar={field.onChange}
              extras={[
                {
                  valor: SIN_BOLSA,
                  etiqueta: t("ingresos.formulario.sinBolsa"),
                  ayuda: t("ingresos.formulario.sinBolsaAyuda"),
                },
              ]}
              error={mensaje(errors.destino?.message)}
            />
          )}
        />
        <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
          <Controller
            control={control}
            name="sumaPresupuesto"
            render={({ field }) => (
              <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
            )}
          />
          {t("ingresos.formulario.sumaPresupuesto")}
        </label>
        <p className="text-body-sm text-muted-foreground">{t("prestamos.pago.ayuda")}</p>
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}
