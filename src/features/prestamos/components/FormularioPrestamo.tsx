import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { CampoPersona } from "@/components/shared/CampoPersona";
import { SelectorOrigen, type ValorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import { useGuardarPrestamo, type Prestamo } from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Los mensajes son claves de i18n. El servidor repite estas reglas (guardar_prestamo).
const esquema = (hoy: string, cobrado: number) =>
  z
    .object({
      persona: z.object({
        id: z.string().nullable(),
        nombre: z
          .string()
          .trim()
          .min(1, "prestamos.formulario.personaRequerida")
          .max(120, "prestamos.formulario.personaLarga"),
      }),
      valor: z
        .number("prestamos.formulario.valorRequerido")
        .int()
        .positive("prestamos.formulario.valorRequerido")
        // S6: el valor no puede quedar por debajo de lo ya cobrado.
        .refine((v) => v >= cobrado, "prestamos.formulario.menorCobrado"),
      fecha: z
        .string()
        .regex(FECHA, "prestamos.formulario.fechaRequerida")
        .refine((f) => f <= hoy, "prestamos.formulario.fechaFutura"),
      fechaAcordada: z.string(),
      origen: z.object({
        bolsaId: z.string().nullable(),
        medioId: z.string().nullable(),
        canalId: z.string().nullable(),
      }),
      nota: z.string().trim().max(500, "prestamos.formulario.notaLarga"),
    })
    .superRefine(
      (v, ctx) => {
        if (!v.origen.bolsaId && !v.origen.medioId)
          ctx.addIssue({
            code: "custom",
            path: ["origen"],
            message: "prestamos.formulario.origenRequerido",
          });
        if (v.fechaAcordada && FECHA.test(v.fecha) && v.fechaAcordada < v.fecha)
          ctx.addIssue({
            code: "custom",
            path: ["fechaAcordada"],
            message: "prestamos.formulario.acordadaAnterior",
          });
      },
      // Corre aunque falten otros campos, para marcar todos a la vez.
      { when: () => true },
    );
type Entrada = z.input<ReturnType<typeof esquema>>;
type Valores = z.output<ReturnType<typeof esquema>>;

/** Lo ya escrito en el formulario de gasto al tocar «Es un préstamo» (S2). */
export type InicialPrestamo = { valor?: number; fecha?: string; origen?: ValorOrigen };

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  /** Préstamo a editar; sin él, se registra uno nuevo. */
  prestamo?: Prestamo;
  inicial?: InicialPrestamo;
  /** En edición, el botón Eliminar del pie. */
  alEliminar?: () => void;
};

/**
 * Registrar o editar un préstamo que hago (3.7, S1 y S6): persona, valor, fecha, fecha acordada,
 * origen y nota. Crea su gasto «Préstamo realizado», que descuenta de la bolsa y del presupuesto.
 */
export function FormularioPrestamo({
  abierta,
  alCambiar,
  hoy,
  prestamo,
  inicial,
  alEliminar,
}: Props) {
  const { t } = useTranslation();
  const guardar = useGuardarPrestamo();
  const { register, handleSubmit, control, formState } = useForm<Entrada, unknown, Valores>({
    resolver: zodResolver(esquema(hoy, prestamo?.cobrado ?? 0)),
    defaultValues: {
      persona: { id: prestamo?.personaId ?? null, nombre: prestamo?.personaNombre ?? "" },
      valor: prestamo?.monto ?? inicial?.valor,
      fecha: prestamo?.fecha ?? inicial?.fecha ?? hoy,
      fechaAcordada: prestamo?.fechaAcordada ?? "",
      origen: prestamo
        ? { bolsaId: prestamo.bolsaId, medioId: prestamo.medioId, canalId: prestamo.canalId }
        : (inicial?.origen ?? { bolsaId: null, medioId: null, canalId: null }),
      nota: prestamo?.nota ?? "",
    },
  });
  const [valor, origen, fecha] = useWatch({ control, name: ["valor", "origen", "fecha"] });
  const mensaje = (clave?: string) => (clave ? t(clave) : null);
  const { errors } = formState;
  // Al editar sin cambiar de bolsa, el saldo ya descontó el valor anterior.
  const yaDescontado = prestamo && prestamo.bolsaId === origen.bolsaId ? prestamo.monto : 0;

  const enviar = (v: Valores) =>
    guardar.mutate(
      {
        id: prestamo?.id,
        datos: {
          valor: v.valor,
          fecha: v.fecha,
          personaId: v.persona.id,
          personaNombre: v.persona.id ? null : v.persona.nombre,
          bolsaId: v.origen.bolsaId,
          medioId: v.origen.medioId,
          canalId: v.origen.canalId,
          fechaAcordada: v.fechaAcordada || null,
          nota: v.nota || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(t(prestamo ? "prestamos.avisos.guardado" : "prestamos.avisos.creado"));
          alCambiar(false);
        },
      },
    );

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t(prestamo ? "prestamos.formulario.editar" : "prestamos.formulario.nuevo")}
      formulario
      pie={
        <>
          {alEliminar && (
            <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={alEliminar}>
              {t("prestamos.acciones.eliminar")}
            </Button>
          )}
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-prestamo" disabled={guardar.isPending}>
            {guardar.isPending
              ? t("comun.guardando")
              : t(
                  prestamo ? "prestamos.formulario.guardarCambios" : "prestamos.formulario.guardar",
                )}
          </Button>
        </>
      }
    >
      <form
        id="formulario-prestamo"
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="flex flex-col gap-md pb-md"
      >
        <p className="text-body-sm text-muted-foreground">{t("prestamos.formulario.nota")}</p>
        <Controller
          control={control}
          name="persona"
          render={({ field }) => (
            <CampoPersona
              etiqueta={t("prestamos.formulario.persona")}
              tipo="persona"
              valor={field.value}
              alCambiar={field.onChange}
              placeholder={t("prestamos.formulario.personaEjemplo")}
              autoFocus={!prestamo && !inicial}
              error={mensaje(errors.persona?.nombre?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="valor"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("prestamos.formulario.valor")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              ayuda={
                prestamo && prestamo.cobrado > 0
                  ? t("prestamos.formulario.yaCobrado", {
                      valor: formatearPesos(prestamo.cobrado),
                    })
                  : undefined
              }
              error={mensaje(errors.valor?.message)}
            />
          )}
        />
        <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
          <Campo
            etiqueta={t("prestamos.formulario.fecha")}
            type="date"
            max={hoy}
            error={mensaje(errors.fecha?.message)}
            {...register("fecha")}
          />
          <Campo
            etiqueta={t("prestamos.formulario.fechaAcordada")}
            type="date"
            min={FECHA.test(fecha) ? fecha : undefined}
            error={mensaje(errors.fechaAcordada?.message)}
            {...register("fechaAcordada")}
          />
        </div>
        <Controller
          control={control}
          name="origen"
          render={({ field }) => (
            <SelectorOrigen
              valor={field.value}
              alCambiar={field.onChange}
              salida={valor ? valor - yaDescontado : null}
              error={mensaje(errors.origen?.message)}
            />
          )}
        />
        <Campo
          etiqueta={t("prestamos.formulario.notaCampo")}
          autoComplete="off"
          error={mensaje(errors.nota?.message)}
          {...register("nota")}
        />
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}
