import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AvisoError } from "@/components/shared/AvisoError";
import { Campo } from "@/components/shared/Campo";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { CampoPersona } from "@/components/shared/CampoPersona";
import { Chip, GrupoChips } from "@/components/shared/GrupoChips";
import { SelectorBolsa } from "@/components/shared/SelectorBolsa";
import { SelectorOrigen } from "@/components/shared/SelectorOrigen";
import { Ventana } from "@/components/shared/Ventana";
import {
  tipoPersonaDe,
  tiposDeuda,
  useGuardarDeuda,
  type Deuda,
  type TipoDeuda,
} from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { valorCuotaSugerido } from "@/dominio/deudas";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
/** S10: sin número de tarjeta, últimos 4 dígitos ni vencimiento. */
const DIGITOS = /\d{4}/;
/** El dinero recibido no entra a ninguna bolsa, por ejemplo si llega a la cuenta del banco. */
const SIN_BOLSA = "ninguna";

const numero = (texto: string) => (texto === "" ? null : Number(texto));
const soloDigitos = (texto: string) => texto.replace(/\D/g, "");

type Limites = { hoy: string; pagado: number; cuotasPagadas: number };

// Los mensajes son claves de i18n. El servidor repite estas reglas (guardar_deuda).
const esquema = ({ hoy, pagado, cuotasPagadas }: Limites) =>
  z
    .object({
      tipo: z.enum(tiposDeuda),
      entidad: z.object({
        id: z.string().nullable(),
        nombre: z
          .string()
          .trim()
          .min(1, "deudas.formulario.entidadRequerida")
          .max(120, "deudas.formulario.entidadLarga"),
      }),
      titulo: z
        .string()
        .trim()
        .min(1, "deudas.formulario.tituloRequerido")
        .max(120, "deudas.formulario.tituloLargo")
        .refine((v) => !DIGITOS.test(v), "deudas.formulario.digitos"),
      fecha: z
        .string()
        .regex(FECHA, "deudas.formulario.fechaRequerida")
        .refine((f) => f <= hoy, "deudas.formulario.fechaFutura"),
      total: z
        .number("deudas.formulario.totalRequerido")
        .int()
        .positive("deudas.formulario.totalRequerido")
        // S18: no por debajo de lo ya pagado.
        .refine((v) => v >= pagado, "deudas.formulario.totalMenorPagado"),
      numCuotas: z.string(),
      valorCuota: z.number().int().optional(),
      diaPago: z.string(),
      cuotasYaPagadas: z.string(),
      origen: z.object({
        bolsaId: z.string().nullable(),
        medioId: z.string().nullable(),
        canalId: z.string().nullable(),
      }),
      afectaPresupuesto: z.boolean(),
      nota: z
        .string()
        .trim()
        .max(500, "deudas.formulario.notaLarga")
        .refine((v) => !DIGITOS.test(v), "deudas.formulario.digitos"),
      recibido: z.boolean(),
      recibidoValor: z.number().int().optional(),
      recibidoDestino: z.string().optional(),
      recibidoSuma: z.boolean(),
    })
    .superRefine(
      (v, ctx) => {
        const falta = (path: string, message: string) =>
          ctx.addIssue({ code: "custom", path: [path], message });
        if (v.tipo === "tarjeta" && DIGITOS.test(v.entidad.nombre))
          ctx.addIssue({
            code: "custom",
            path: ["entidad", "nombre"],
            message: "deudas.formulario.digitos",
          });
        const cuotas = Number(v.numCuotas);
        if (!(cuotas >= 1) || cuotas > 600)
          falta("numCuotas", "deudas.formulario.cuotasRequeridas");
        else if (cuotas <= cuotasPagadas)
          falta("numCuotas", "deudas.formulario.cuotasMenorPagadas");
        const valor = v.valorCuota ?? valorCuotaSugerido(v.total, cuotas);
        if (v.valorCuota !== undefined && v.valorCuota <= 0)
          falta("valorCuota", "deudas.formulario.valorCuotaRequerido");
        else if (valor && cuotas >= 1 && v.total > 0 && (cuotas - 1) * valor > v.total)
          falta("valorCuota", "deudas.formulario.cuotasExcedenTotal");
        const dia = Number(v.diaPago);
        if (!(dia >= 1 && dia <= 31)) falta("diaPago", "deudas.formulario.diaRequerido");
        const yaPagadas = numero(v.cuotasYaPagadas);
        if (yaPagadas !== null && cuotas >= 1 && yaPagadas >= cuotas)
          falta("cuotasYaPagadas", "deudas.formulario.yaPagadasInvalidas");
        if (!v.origen.bolsaId && !v.origen.medioId)
          falta("origen", "deudas.formulario.origenRequerido");
        if (v.recibido && v.tipo !== "tarjeta") {
          if (!v.recibidoValor || v.recibidoValor <= 0)
            falta("recibidoValor", "deudas.formulario.recibidoRequerido");
          if (!v.recibidoDestino) falta("recibidoDestino", "deudas.formulario.destinoRequerido");
        }
      },
      // Corre aunque falten otros campos, para marcar todos a la vez.
      { when: () => true },
    );
type Entrada = z.input<ReturnType<typeof esquema>>;
type Valores = z.output<ReturnType<typeof esquema>>;

/** Lo ya escrito en el formulario de gasto al tocar el enlace de tarjeta (S22). */
export type InicialDeuda = { tipo: TipoDeuda; total?: number; fecha?: string; titulo?: string };

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  hoy: string;
  /** Deuda a editar; sin ella, se registra una nueva. */
  deuda?: Deuda;
  inicial?: InicialDeuda;
  /** En edición, el botón Eliminar del pie. */
  alEliminar?: () => void;
};

/**
 * Registrar o editar una deuda (3.8, S9 a S13 y S18), sin intereses: tipo, entidad, título, plan de
 * cuotas, origen de las cuotas, «Afecta el presupuesto», cuotas ya pagadas y dinero recibido.
 */
export function FormularioDeuda({ abierta, alCambiar, hoy, deuda, inicial, alEliminar }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const guardar = useGuardarDeuda();
  const limites = {
    hoy,
    pagado: deuda ? deuda.pagadoCuotas + deuda.abonos : 0,
    cuotasPagadas: deuda?.cuotasPagadas ?? 0,
  };
  const fechaInicial = deuda?.fecha ?? inicial?.fecha ?? hoy;
  const { register, handleSubmit, control, formState, setValue } = useForm<
    Entrada,
    unknown,
    Valores
  >({
    resolver: zodResolver(esquema(limites)),
    defaultValues: {
      tipo: deuda?.tipo ?? inicial?.tipo ?? "credito",
      entidad: { id: deuda?.personaId ?? null, nombre: deuda?.personaNombre ?? "" },
      titulo: deuda?.titulo ?? inicial?.titulo ?? "",
      fecha: fechaInicial,
      total: deuda?.totalPagar ?? inicial?.total,
      numCuotas: deuda ? String(deuda.numCuotas) : "",
      valorCuota: deuda?.valorCuota,
      diaPago: String(deuda?.diaPago ?? Number(fechaInicial.slice(8))),
      cuotasYaPagadas: "",
      origen: {
        bolsaId: deuda?.bolsaId ?? null,
        medioId: deuda?.medioId ?? null,
        canalId: deuda?.canalId ?? null,
      },
      afectaPresupuesto: deuda?.afectaPresupuesto ?? true,
      nota: deuda?.nota ?? "",
      recibido: false,
      recibidoSuma: false,
    },
  });
  const [tipo, total, numCuotas, valorCuota, diaPago, recibido] = useWatch({
    control,
    name: ["tipo", "total", "numCuotas", "valorCuota", "diaPago", "recibido"],
  });
  const { errors } = formState;
  const mensaje = (clave?: string) => (clave ? t(clave) : null);

  const cuotas = Number(numCuotas);
  const sugerido = total && cuotas >= 1 ? valorCuotaSugerido(total, cuotas) : null;
  const valor = valorCuota ?? sugerido;
  const ultima = valor && total && cuotas >= 1 ? total - (cuotas - 1) * valor : null;
  const dia = Number(diaPago);
  const plan =
    valor && ultima !== null && ultima > 0 && dia >= 1 && dia <= 31
      ? ultima === valor
        ? t("deudas.formulario.plan", {
            count: cuotas,
            valor: formatearPesos(valor),
            dia,
          })
        : t("deudas.formulario.planUltima", {
            count: cuotas,
            valor: formatearPesos(valor),
            dia,
            ultima: formatearPesos(ultima),
          })
      : null;
  const conRecibido = !deuda && tipo !== "tarjeta";

  const enviar = (v: Valores) => {
    const n = Number(v.numCuotas);
    guardar.mutate(
      {
        id: deuda?.id,
        datos: {
          tipo: v.tipo,
          titulo: v.titulo,
          personaId: v.entidad.id,
          personaNombre: v.entidad.id ? null : v.entidad.nombre,
          fecha: v.fecha,
          totalPagar: v.total,
          numCuotas: n,
          valorCuota: v.valorCuota ?? valorCuotaSugerido(v.total, n) ?? v.total,
          diaPago: Number(v.diaPago),
          bolsaId: v.origen.bolsaId,
          medioId: v.origen.medioId,
          canalId: v.origen.canalId,
          afectaPresupuesto: v.afectaPresupuesto,
          nota: v.nota || null,
          cuotasPagadas: numero(v.cuotasYaPagadas),
          recibido:
            conRecibido && v.recibido && v.recibidoValor
              ? {
                  valor: v.recibidoValor,
                  bolsaId: v.recibidoDestino === SIN_BOLSA ? null : (v.recibidoDestino ?? null),
                  sumaPresupuesto: v.recibidoSuma,
                }
              : null,
        },
      },
      {
        onSuccess: () => {
          toast.success(t(deuda ? "deudas.avisos.guardada" : "deudas.avisos.creada"));
          alCambiar(false);
        },
      },
    );
  };

  const etiquetaEntidad = t(`deudas.formulario.entidad.${tipo}`);

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t(deuda ? "deudas.formulario.editar" : "deudas.formulario.nueva")}
      formulario
      pie={
        <>
          {alEliminar && (
            <Button variant="ghost" className="text-destructive sm:mr-auto" onClick={alEliminar}>
              {t("deudas.acciones.eliminar")}
            </Button>
          )}
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button type="submit" form="formulario-deuda" disabled={guardar.isPending}>
            {guardar.isPending
              ? t("comun.guardando")
              : t(deuda ? "deudas.formulario.guardarCambios" : "deudas.formulario.guardar")}
          </Button>
        </>
      }
    >
      <form
        id="formulario-deuda"
        noValidate
        onSubmit={(e) => void handleSubmit(enviar)(e)}
        className="flex flex-col gap-md pb-md"
      >
        <Controller
          control={control}
          name="tipo"
          render={({ field }) => (
            <GrupoChips
              id={`${id}-tipo`}
              etiqueta={t("deudas.formulario.tipo")}
              valor={field.value}
              alCambiar={(nuevo) => {
                if (nuevo === field.value) return;
                field.onChange(nuevo);
                // La entidad es de otro tipo: se escribe o elige de nuevo.
                setValue("entidad", { id: null, nombre: "" });
              }}
            >
              {tiposDeuda.map((o) => (
                <Chip key={o} valor={o} activa={field.value === o}>
                  {t(`deudas.tipo.${o}`)}
                </Chip>
              ))}
            </GrupoChips>
          )}
        />
        {tipo === "tarjeta" && (
          <Alert variant="warning">
            <ShieldAlert aria-hidden="true" />
            <span>{t("deudas.notaTarjetas")}</span>
          </Alert>
        )}
        <Controller
          control={control}
          name="entidad"
          render={({ field }) => (
            <CampoPersona
              key={tipo}
              etiqueta={etiquetaEntidad}
              tipo={tipoPersonaDe[tipo]}
              valor={field.value}
              alCambiar={field.onChange}
              placeholder={t(`deudas.formulario.entidadEjemplo.${tipo}`)}
              error={mensaje(errors.entidad?.nombre?.message ?? errors.entidad?.message)}
            />
          )}
        />
        <Campo
          etiqueta={t("deudas.formulario.titulo")}
          placeholder={t(`deudas.formulario.tituloEjemplo.${tipo}`)}
          autoComplete="off"
          error={mensaje(errors.titulo?.message)}
          {...register("titulo")}
        />
        <Campo
          etiqueta={t(`deudas.formulario.fecha.${tipo === "tarjeta" ? "compra" : "desembolso"}`)}
          type="date"
          max={hoy}
          error={mensaje(errors.fecha?.message)}
          {...register("fecha")}
        />
        <Controller
          control={control}
          name="total"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("deudas.formulario.total")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              error={mensaje(errors.total?.message)}
            />
          )}
        />
        <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
          <Campo
            etiqueta={t("deudas.formulario.numCuotas")}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            error={mensaje(errors.numCuotas?.message)}
            {...register("numCuotas", {
              onChange: (e: { target: { value: string } }) =>
                setValue("numCuotas", soloDigitos(e.target.value)),
            })}
          />
          <Campo
            etiqueta={t("deudas.formulario.diaPago")}
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            error={mensaje(errors.diaPago?.message)}
            {...register("diaPago", {
              onChange: (e: { target: { value: string } }) =>
                setValue("diaPago", soloDigitos(e.target.value)),
            })}
          />
        </div>
        <Controller
          control={control}
          name="valorCuota"
          render={({ field }) => (
            <CampoMonto
              etiqueta={t("deudas.formulario.valorCuota")}
              valor={field.value ?? null}
              alCambiar={(v) => field.onChange(v ?? undefined)}
              onBlur={field.onBlur}
              ayuda={
                field.value === undefined && sugerido
                  ? t("deudas.formulario.valorCuotaSugerido", { valor: formatearPesos(sugerido) })
                  : undefined
              }
              error={mensaje(errors.valorCuota?.message)}
            />
          )}
        />
        {plan && (
          <p
            role="status"
            className="rounded-card bg-accent p-md text-body-md text-accent-foreground"
          >
            {plan}
            {` ${t("deudas.formulario.diaAyuda")}`}
          </p>
        )}
        {!deuda && (
          <Campo
            etiqueta={t("deudas.formulario.cuotasYaPagadas")}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            placeholder={t("deudas.formulario.automatico")}
            error={mensaje(errors.cuotasYaPagadas?.message)}
            {...register("cuotasYaPagadas", {
              onChange: (e: { target: { value: string } }) =>
                setValue("cuotasYaPagadas", soloDigitos(e.target.value)),
            })}
          />
        )}
        {!deuda && (
          <p className="-mt-sm text-body-sm text-muted-foreground">
            {t("deudas.formulario.cuotasYaPagadasAyuda")}
          </p>
        )}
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
        <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
          <Controller
            control={control}
            name="afectaPresupuesto"
            render={({ field }) => (
              <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
            )}
          />
          {t("deudas.formulario.afectaPresupuesto")}
        </label>
        <p className="-mt-sm text-body-sm text-muted-foreground">
          {t("deudas.formulario.afectaAyuda")}
        </p>
        {conRecibido && (
          <>
            <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
              <Controller
                control={control}
                name="recibido"
                render={({ field }) => (
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(v) => field.onChange(v === true)}
                  />
                )}
              />
              {t("deudas.formulario.recibido")}
            </label>
            {recibido && (
              <div className="flex flex-col gap-md rounded-card border p-md">
                <Controller
                  control={control}
                  name="recibidoValor"
                  render={({ field }) => (
                    <CampoMonto
                      etiqueta={t("deudas.formulario.recibidoValor")}
                      valor={field.value ?? null}
                      alCambiar={(v) => field.onChange(v ?? undefined)}
                      onBlur={field.onBlur}
                      error={mensaje(errors.recibidoValor?.message)}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="recibidoDestino"
                  render={({ field }) => (
                    <SelectorBolsa
                      etiqueta={t("deudas.formulario.recibidoDestino")}
                      valor={field.value ?? null}
                      alCambiar={field.onChange}
                      extras={[
                        {
                          valor: SIN_BOLSA,
                          etiqueta: t("ingresos.formulario.sinBolsa"),
                          ayuda: t("ingresos.formulario.sinBolsaAyuda"),
                        },
                      ]}
                      error={mensaje(errors.recibidoDestino?.message)}
                    />
                  )}
                />
                <label className="flex min-h-touch cursor-pointer items-center gap-sm text-body-md">
                  <Controller
                    control={control}
                    name="recibidoSuma"
                    render={({ field }) => (
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    )}
                  />
                  {t("ingresos.formulario.sumaPresupuesto")}
                </label>
                <p className="text-body-sm text-muted-foreground">
                  {t("deudas.formulario.recibidoAyuda")}
                </p>
              </div>
            )}
          </>
        )}
        <Campo
          etiqueta={t("deudas.formulario.nota")}
          autoComplete="off"
          error={mensaje(errors.nota?.message)}
          {...register("nota")}
        />
        {deuda && (
          <p className="text-body-sm text-muted-foreground">{t("deudas.formulario.editarAyuda")}</p>
        )}
        <AvisoError error={guardar.error} />
      </form>
    </Ventana>
  );
}
