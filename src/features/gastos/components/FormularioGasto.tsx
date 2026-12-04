import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { CreditCard, HandCoins } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoLugar } from "@/components/shared/CampoLugar";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { SelectorCategoria } from "@/components/shared/SelectorCategoria";
import { SelectorOrigen, type ValorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import { useGuardarGasto, type Gasto } from "@/datos/gastos";
import { usePresupuesto } from "@/datos/presupuesto";

// Los mensajes son claves de i18n; la fecha no futura se valida aquí (S12).
const esquema = (hoy: string) =>
  z
    .object({
      valor: z
        .number("gastos.formulario.valorRequerido")
        .int()
        .positive("gastos.formulario.valorRequerido"),
      titulo: z
        .string()
        .trim()
        .min(1, "gastos.formulario.tituloRequerido")
        .max(120, "gastos.formulario.tituloLargo"),
      fecha: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "gastos.formulario.fechaRequerida")
        .refine((f) => f <= hoy, "gastos.formulario.fechaFutura"),
      lugar: z.object({ id: z.string().nullable(), nombre: z.string().max(120) }),
      origen: z.object({
        bolsaId: z.string().nullable(),
        medioId: z.string().nullable(),
        canalId: z.string().nullable(),
      }),
      categoria: z.object({
        categoria: z.string("gastos.formulario.categoriaRequerida"),
        subcategoria: z.string().nullable(),
      }),
      descripcion: z.string().trim().max(500, "gastos.formulario.descripcionLarga"),
    })
    .superRefine(
      (v, ctx) => {
        if (!v.origen.bolsaId && !v.origen.medioId)
          ctx.addIssue({
            code: "custom",
            path: ["origen"],
            message: "gastos.formulario.origenRequerido",
          });
      },
      // Corre aunque falten otros campos, para marcar todos a la vez.
      { when: () => true },
    );
type Entrada = z.input<ReturnType<typeof esquema>>;
type Valores = z.output<ReturnType<typeof esquema>>;

export type ModoFormulario = "nuevo" | "editar" | "duplicar";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  modo: ModoFormulario;
  /** Gasto a editar o duplicar. */
  gasto?: Gasto;
  /** En edición, el botón Eliminar del pie. */
  alEliminar?: () => void;
  /** Atajo «¿Es un préstamo?» (Etapa 9, S2): lleva lo escrito al formulario de préstamo. */
  alEsPrestamo?: (datos: { valor?: number; fecha: string; origen: ValorOrigen }) => void;
  /** Enlace «¿Pagaste con tarjeta de crédito?» (Etapa 9, S22): lo registra como deuda. */
  alEsTarjeta?: (datos: { valor?: number; fecha: string; titulo: string }) => void;
};

/**
 * Nuevo, editar o duplicar gasto (3.3, DESIGN.md §1 «Pocos toques»): empieza por el valor y la
 * fecha es hoy. Duplicar copia todo con la fecha de hoy (S15).
 */
export function FormularioGasto({
  abierta,
  alCambiar,
  hoy,
  modo,
  gasto,
  alEliminar,
  alEsPrestamo,
  alEsTarjeta,
}: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const guardar = useGuardarGasto();
  const { data: presupuesto } = usePresupuesto();
  const editar = modo === "editar" && gasto;
  const { register, handleSubmit, control, formState, getValues } = useForm<
    Entrada,
    unknown,
    Valores
  >({
    resolver: zodResolver(esquema(hoy)),
    defaultValues: {
      valor: gasto?.valor,
      titulo: gasto?.titulo ?? "",
      fecha: editar ? gasto.fecha : hoy,
      lugar: { id: gasto?.lugarId ?? null, nombre: gasto?.lugarNombre ?? "" },
      origen: {
        bolsaId: gasto?.bolsaId ?? null,
        medioId: gasto?.medioId ?? null,
        canalId: gasto?.canalId ?? null,
      },
      categoria: {
        categoria: gasto?.categoriaId,
        subcategoria: gasto?.subcategoriaId ?? null,
      },
      descripcion: gasto?.descripcion ?? "",
    },
  });
  const [valor, origen] = useWatch({ control, name: ["valor", "origen"] });
  const mensaje = (clave?: string) => (clave ? t(clave) : null);
  const { errors } = formState;
  // Al editar sin cambiar de bolsa, el saldo ya descontó el valor anterior.
  const yaDescontado = editar && gasto.bolsaId === origen.bolsaId ? gasto.valor : 0;

  const periodoDe = (fecha: string) =>
    presupuesto?.periodos.find((p) => p.inicio <= fecha && fecha <= p.fin);

  const enviar = (v: Valores) =>
    guardar.mutate(
      {
        id: editar ? gasto.id : undefined,
        fechaAnterior: editar ? gasto.fecha : undefined,
        datos: {
          titulo: v.titulo,
          fecha: v.fecha,
          valor: v.valor,
          categoriaId: v.categoria.categoria,
          subcategoriaId: v.categoria.subcategoria,
          bolsaId: v.origen.bolsaId,
          medioId: v.origen.medioId,
          canalId: v.origen.canalId,
          descripcion: v.descripcion || null,
          lugarId: v.lugar.id,
          lugarNombre: v.lugar.id ? null : v.lugar.nombre.trim() || null,
        },
      },
      {
        onSuccess: ({ advertencia }) => {
          toast.success(t(editar ? "gastos.avisos.actualizado" : "gastos.avisos.guardado"));
          // S13: se guarda igual, pero se avisa si un cierre quedó con sobrante negativo.
          const cerrado = [v.fecha, editar ? gasto.fecha : undefined]
            .map((f) => (f ? periodoDe(f) : undefined))
            .find((p) => p?.cerrado);
          if (advertencia)
            toast.warning(t("gastos.avisos.sobranteNegativo"), {
              action: cerrado && {
                label: t("gastos.avisos.verCierre"),
                onClick: () => void navigate(`/presupuesto/${cerrado.id}`),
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
      titulo={t(editar ? "gastos.formulario.editar" : "gastos.formulario.nuevo")}
      formulario
      pie={
        <>
          {alEliminar && (
            <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={alEliminar}>
              {t("gastos.acciones.eliminar")}
            </Button>
          )}
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-gasto" disabled={guardar.isPending}>
            {guardar.isPending
              ? t("comun.guardando")
              : t(editar ? "gastos.formulario.guardarCambios" : "gastos.formulario.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-gasto"
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="flex flex-col gap-md pb-md"
      >
        <Controller
          control={control}
          name="valor"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("gastos.formulario.valor")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              autoFocus={modo !== "editar"}
              error={mensaje(errors.valor?.message)}
            />
          )}
        />
        {alEsPrestamo && modo === "nuevo" && (
          <Button
            variant="link"
            className="h-auto self-start whitespace-normal text-left"
            onClick={() => {
              const { valor: v, fecha, origen: o } = getValues();
              alEsPrestamo({ valor: v, fecha, origen: o });
            }}
          >
            <HandCoins aria-hidden="true" />
            {t("gastos.atajo.prestamo")}
          </Button>
        )}
        <Campo
          etiqueta={t("gastos.formulario.titulo")}
          placeholder={t("gastos.formulario.tituloEjemplo")}
          autoComplete="off"
          error={mensaje(errors.titulo?.message)}
          {...register("titulo")}
        />
        <Campo
          etiqueta={t("gastos.formulario.fecha")}
          type="date"
          max={hoy}
          error={mensaje(errors.fecha?.message)}
          {...register("fecha")}
        />
        <Controller
          control={control}
          name="lugar"
          render={({ field }) => (
            <CampoLugar
              etiqueta={t("gastos.formulario.lugar")}
              valor={field.value}
              alCambiar={field.onChange}
            />
          )}
        />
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
        {alEsTarjeta && modo === "nuevo" && (
          <Button
            variant="link"
            className="-mt-sm h-auto self-start text-left whitespace-normal"
            onClick={() => {
              const { valor: v, fecha, titulo } = getValues();
              alEsTarjeta({ valor: v, fecha, titulo });
            }}
          >
            <CreditCard aria-hidden="true" />
            {t("gastos.atajo.tarjeta")}
          </Button>
        )}
        <Controller
          control={control}
          name="categoria"
          render={({ field }) => (
            <SelectorCategoria
              etiqueta={t("gastos.formulario.categoria")}
              tipo="gasto"
              valor={{
                categoria: field.value.categoria ?? null,
                subcategoria: field.value.subcategoria,
              }}
              alCambiar={field.onChange}
              error={mensaje(errors.categoria?.categoria?.message ?? errors.categoria?.message)}
            />
          )}
        />
        <Campo
          etiqueta={t("gastos.formulario.descripcion")}
          placeholder={t("gastos.formulario.descripcionEjemplo")}
          autoComplete="off"
          error={mensaje(errors.descripcion?.message)}
          {...register("descripcion")}
        />
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}
