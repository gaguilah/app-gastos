import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoLugar } from "@/components/shared/CampoLugar";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { Chip, GrupoChips } from "@/components/shared/GrupoChips";
import { SelectorCategoria } from "@/components/shared/SelectorCategoria";
import { SelectorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import { useGuardarRegla, type Regla } from "@/datos/periodicos";
import { usePresupuesto } from "@/datos/presupuesto";
import {
  descripcionSerie,
  frecuenciaDe,
  opcionDe,
  opcionesFrecuencia,
  unidadesIntervalo,
  usaDiaDelMes,
} from "@/dominio/periodicos";

const numero = (texto: string) => (texto === "" ? null : Number(texto));
const soloDigitos = (texto: string) => texto.replace(/\D/g, "");

// Los mensajes son claves de i18n. El servidor repite estas reglas (guardar_regla).
const esquema = (inicioMinimo: string | null, inicioActual: string | null) =>
  z
    .object({
      titulo: z
        .string()
        .trim()
        .min(1, "periodicos.formulario.tituloRequerido")
        .max(120, "periodicos.formulario.tituloLargo"),
      valor: z
        .number("periodicos.formulario.valorRequerido")
        .int()
        .positive("periodicos.formulario.valorRequerido"),
      opcion: z.enum(opcionesFrecuencia),
      unidad: z.enum(unidadesIntervalo),
      intervalo: z.string(),
      dia: z.string(),
      fechaInicio: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "periodicos.formulario.inicioRequerido")
        // S4: no antes del período en curso, salvo que sea el inicio que la regla ya tenía.
        .refine(
          (f) => !inicioMinimo || f >= inicioMinimo || f === inicioActual,
          "periodicos.formulario.inicioAnterior",
        ),
      termina: z.enum(["nunca", "repeticiones"]),
      repeticiones: z.string(),
      lugar: z.object({ id: z.string().nullable(), nombre: z.string().max(120) }),
      origen: z.object({
        bolsaId: z.string().nullable(),
        medioId: z.string().nullable(),
        canalId: z.string().nullable(),
      }),
      categoria: z.object({
        categoria: z.string("periodicos.formulario.categoriaRequerida"),
        subcategoria: z.string().nullable(),
      }),
      descripcion: z.string().trim().max(500, "periodicos.formulario.descripcionLarga"),
    })
    .superRefine(
      (v, ctx) => {
        const falta = (path: string, message: string) =>
          ctx.addIssue({ code: "custom", path: [path], message });
        if (!v.origen.bolsaId && !v.origen.medioId)
          falta("origen", "periodicos.formulario.origenRequerido");
        if (v.opcion === "personalizada" && !(Number(v.intervalo) >= 1))
          falta("intervalo", "periodicos.formulario.intervaloRequerido");
        const dia = numero(v.dia);
        if (dia !== null && (dia < 1 || dia > 31))
          falta("dia", "periodicos.formulario.diaRequerido");
        if (v.termina === "repeticiones" && !(Number(v.repeticiones) >= 1))
          falta("repeticiones", "periodicos.formulario.repeticionesRequeridas");
      },
      // Corre aunque falten otros campos, para marcar todos a la vez.
      { when: () => true },
    );
type Entrada = z.input<ReturnType<typeof esquema>>;
type Valores = z.output<ReturnType<typeof esquema>>;

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  /** Regla a editar; sin ella, se crea una nueva. */
  regla?: Regla;
  /** En edición, el botón Eliminar del pie. */
  alEliminar?: () => void;
};

/**
 * Nueva o editar regla periódica (3.6, S2 a S6), con las piezas del formulario de gasto. Editar
 * aplica de ahora en adelante: lo ya generado no cambia.
 */
export function FormularioRegla({ abierta, alCambiar, hoy, regla, alEliminar }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const guardar = useGuardarRegla();
  const { data: presupuesto } = usePresupuesto();
  const inicioPeriodo =
    presupuesto?.periodos.find((p) => p.inicio <= hoy && hoy <= p.fin)?.inicio ?? null;
  const inicial = regla ? opcionDe(regla.frecuencia) : null;

  const { register, handleSubmit, control, formState, setValue } = useForm<
    Entrada,
    unknown,
    Valores
  >({
    resolver: zodResolver(esquema(inicioPeriodo, regla?.fechaInicio ?? null)),
    defaultValues: {
      titulo: regla?.titulo ?? "",
      valor: regla?.valor,
      opcion: inicial?.opcion ?? "mensual",
      unidad: inicial?.unidad ?? "meses",
      intervalo: regla && inicial?.opcion === "personalizada" ? String(regla.intervalo) : "2",
      dia: regla?.dia ? String(regla.dia) : "",
      fechaInicio: regla?.fechaInicio ?? hoy,
      termina: regla?.repeticiones ? "repeticiones" : "nunca",
      repeticiones: regla?.repeticiones ? String(regla.repeticiones) : "",
      lugar: { id: regla?.lugarId ?? null, nombre: regla?.lugarNombre ?? "" },
      origen: {
        bolsaId: regla?.bolsaId ?? null,
        medioId: regla?.medioId ?? null,
        canalId: regla?.canalId ?? null,
      },
      categoria: { categoria: regla?.categoriaId, subcategoria: regla?.subcategoriaId ?? null },
      descripcion: regla?.descripcion ?? "",
    },
  });
  const [opcion, unidad, intervalo, dia, fechaInicio, termina] = useWatch({
    control,
    name: ["opcion", "unidad", "intervalo", "dia", "fechaInicio", "termina"],
  });
  const { errors } = formState;
  const mensaje = (clave?: string) => (clave ? t(clave) : null);

  const frecuencia = frecuenciaDe(opcion, unidad);
  const conDia = usaDiaDelMes(frecuencia);
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio);
  const descripcion = fechaValida
    ? descripcionSerie(
        {
          frecuencia,
          intervalo: Number(intervalo) || 1,
          dia: conDia ? numero(dia) : null,
          fechaInicio,
        },
        i18n.language,
      )
    : null;

  const enviar = (v: Valores) => {
    const f = frecuenciaDe(v.opcion, v.unidad);
    guardar.mutate(
      {
        id: regla?.id,
        datos: {
          titulo: v.titulo,
          valor: v.valor,
          frecuencia: f,
          intervalo: v.opcion === "personalizada" ? Number(v.intervalo) : 1,
          dia: usaDiaDelMes(f) ? numero(v.dia) : null,
          fechaInicio: v.fechaInicio,
          repeticiones: v.termina === "repeticiones" ? Number(v.repeticiones) : null,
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
        onSuccess: () => {
          toast.success(t(regla ? "periodicos.avisos.guardada" : "periodicos.avisos.creada"));
          alCambiar(false);
        },
      },
    );
  };

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={
        regla
          ? t("periodicos.formulario.editar", { titulo: regla.titulo })
          : t("periodicos.formulario.nueva")
      }
      formulario
      pie={
        <>
          {alEliminar && (
            <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={alEliminar}>
              {t("periodicos.acciones.eliminar")}
            </Button>
          )}
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-regla" disabled={guardar.isPending}>
            {guardar.isPending
              ? t("comun.guardando")
              : t(regla ? "periodicos.formulario.guardar" : "periodicos.formulario.crear")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-regla"
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="flex flex-col gap-md pb-md"
      >
        <p className="text-body-sm text-muted-foreground">{t("periodicos.formulario.nota")}</p>
        <Campo
          etiqueta={t("periodicos.formulario.titulo")}
          placeholder={t("periodicos.formulario.tituloEjemplo")}
          autoComplete="off"
          autoFocus={!regla}
          error={mensaje(errors.titulo?.message)}
          {...register("titulo")}
        />
        <Controller
          control={control}
          name="valor"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("periodicos.formulario.valor")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              error={mensaje(errors.valor?.message)}
            />
          )}
        />

        <Controller
          control={control}
          name="opcion"
          render={({ field }) => (
            <GrupoChips
              id={`${id}-frecuencia`}
              etiqueta={t("periodicos.formulario.frecuencia")}
              valor={field.value}
              alCambiar={field.onChange}
            >
              {opcionesFrecuencia.map((o) => (
                <Chip key={o} valor={o} activa={field.value === o}>
                  {t(`periodicos.frecuencias.${o}`)}
                </Chip>
              ))}
            </GrupoChips>
          )}
        />
        {opcion === "personalizada" && (
          <div className="flex flex-col gap-md sm:flex-row sm:items-start">
            <Campo
              etiqueta={t("periodicos.formulario.cada")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              className="sm:w-24"
              error={mensaje(errors.intervalo?.message)}
              {...register("intervalo", {
                onChange: (e: { target: { value: string } }) =>
                  setValue("intervalo", soloDigitos(e.target.value)),
              })}
            />
            <Controller
              control={control}
              name="unidad"
              render={({ field }) => (
                <GrupoChips
                  id={`${id}-unidad`}
                  etiqueta={t("periodicos.formulario.unidad")}
                  valor={field.value}
                  alCambiar={field.onChange}
                >
                  {unidadesIntervalo.map((u) => (
                    <Chip key={u} valor={u} activa={field.value === u}>
                      {t(`periodicos.unidades.${u}`)}
                    </Chip>
                  ))}
                </GrupoChips>
              )}
            />
          </div>
        )}
        {conDia && (
          <Campo
            etiqueta={t("periodicos.formulario.dia")}
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            placeholder={fechaValida ? String(Number(fechaInicio.slice(8))) : undefined}
            error={mensaje(errors.dia?.message)}
            {...register("dia", {
              onChange: (e: { target: { value: string } }) =>
                setValue("dia", soloDigitos(e.target.value)),
            })}
          />
        )}
        <Campo
          etiqueta={t("periodicos.formulario.inicia")}
          type="date"
          min={inicioPeriodo ?? undefined}
          error={mensaje(errors.fechaInicio?.message)}
          {...register("fechaInicio")}
        />
        {descripcion && (
          <p
            role="status"
            className="rounded-card bg-accent p-md text-body-md text-accent-foreground"
          >
            {t(descripcion.clave, descripcion.valores)}
            {conDia && ` ${t("periodicos.formulario.diaAyuda")}`}
          </p>
        )}

        <Controller
          control={control}
          name="termina"
          render={({ field }) => (
            <GrupoChips
              id={`${id}-termina`}
              etiqueta={t("periodicos.formulario.termina")}
              valor={field.value}
              alCambiar={field.onChange}
            >
              <Chip valor="nunca" activa={field.value === "nunca"}>
                {t("periodicos.formulario.nunca")}
              </Chip>
              <Chip valor="repeticiones" activa={field.value === "repeticiones"}>
                {t("periodicos.formulario.trasRepeticiones")}
              </Chip>
            </GrupoChips>
          )}
        />
        {termina === "repeticiones" && (
          <div className="flex flex-col gap-xs">
            <Campo
              etiqueta={t("periodicos.formulario.repeticiones")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              error={mensaje(errors.repeticiones?.message)}
              {...register("repeticiones", {
                onChange: (e: { target: { value: string } }) =>
                  setValue("repeticiones", soloDigitos(e.target.value)),
              })}
            />
            {regla && regla.hechas > 0 && (
              <p className="text-body-sm text-muted-foreground">
                {t("periodicos.formulario.hechas", { count: regla.hechas })}
              </p>
            )}
          </div>
        )}

        <Controller
          control={control}
          name="lugar"
          render={({ field }) => (
            <CampoLugar
              etiqueta={t("periodicos.formulario.lugar")}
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
              error={mensaje(errors.origen?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="categoria"
          render={({ field }) => (
            <SelectorCategoria
              etiqueta={t("periodicos.formulario.categoria")}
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
          etiqueta={t("periodicos.formulario.descripcion")}
          autoComplete="off"
          error={mensaje(errors.descripcion?.message)}
          {...register("descripcion")}
        />
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}
