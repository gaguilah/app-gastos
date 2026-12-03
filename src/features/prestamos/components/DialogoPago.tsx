import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorBolsa } from "@/components/shared/SelectorBolsa";
import { Ventana } from "@/components/shared/Ventana";
import { useRegistrarCobro, type Prestamo } from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";

/** El pago no entra a ninguna bolsa, por ejemplo si llega a la cuenta del banco. */
const SIN_BOLSA = "ninguna";

// Los mensajes son claves de i18n. El servidor repite estas reglas (registrar_cobro).
const esquema = (hoy: string, prestamo: Prestamo) =>
  z.object({
    valor: z
      .number("prestamos.pago.valorRequerido")
      .int()
      .positive("prestamos.pago.valorRequerido")
      .refine((v) => v <= prestamo.saldo, "prestamos.pago.excedeSaldo"),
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
};

/**
 * Registrar un pago de un préstamo (S3 y S4): valor hasta el saldo, fecha, a qué bolsa entra y si
 * suma al presupuesto. Es un ingreso «Cobro de préstamo» que no cuenta en las estadísticas.
 */
export function DialogoPago({ abierta, alCambiar, hoy, prestamo, completo = false }: Props) {
  const { t } = useTranslation();
  const registrar = useRegistrarCobro();
  const { register, handleSubmit, control, formState } = useForm<Entrada, unknown, Valores>({
    resolver: zodResolver(esquema(hoy, prestamo)),
    defaultValues: {
      valor: completo ? prestamo.saldo : undefined,
      fecha: hoy,
      sumaPresupuesto: true,
    },
  });
  const valor = useWatch({ control, name: "valor" });
  const mensaje = (clave?: string) => (clave ? t(clave) : null);
  const { errors } = formState;
  const quedaria = valor && valor <= prestamo.saldo ? prestamo.saldo - valor : null;

  const enviar = (v: Valores) =>
    registrar.mutate(
      {
        prestamoId: prestamo.id,
        valor: v.valor,
        fecha: v.fecha,
        bolsaId: v.destino === SIN_BOLSA ? null : v.destino,
        sumaPresupuesto: v.sumaPresupuesto,
      },
      {
        onSuccess: () => {
          toast.success(
            t(v.valor === prestamo.saldo ? "prestamos.avisos.pagado" : "prestamos.avisos.pago"),
          );
          alCambiar(false);
        },
      },
    );

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t(completo ? "prestamos.pago.tituloPagado" : "prestamos.pago.titulo", {
        nombre: prestamo.personaNombre,
      })}
      descripcion={t("prestamos.pago.saldoActual", { valor: formatearPesos(prestamo.saldo) })}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-pago" disabled={registrar.isPending}>
            {registrar.isPending ? t("comun.guardando") : t("prestamos.pago.guardar")}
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
              autoFocus={!completo}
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
        <AvisoError error={registrar.error} />
      </form>
    </Ventana>
  );
}
