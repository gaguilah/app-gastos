import { Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AvisoError } from "@/components/shared/AvisoError";
import { Ventana } from "@/components/shared/Ventana";
import {
  useAbonos,
  useCuotas,
  useEliminarDeuda,
  useRecibido,
  type Abono,
  type Cuota,
  type Deuda,
  type Recibido,
} from "@/datos/deudas";
import { formatearPesos, porcentajeUsado } from "@/dominio/dinero";
import { fechaLarga, mesAnio } from "@/dominio/fechas";
import { estadoDeuda, nombreDeuda, varianteDeuda } from "../estado";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; deuda: Deuda };

/**
 * Eliminar (S20): las cuotas pagadas y los abonos se conservan como gastos; se borran las cuotas que
 * faltan y sus pendientes.
 */
export function DialogoEliminarDeuda({ abierta, alCambiar, deuda }: Props) {
  const { t } = useTranslation();
  const eliminar = useEliminarDeuda();
  const faltan = Math.max(deuda.numCuotas - deuda.cuotasPagadas, 0);
  const conHistorial = deuda.cuotasPagadas > 0 || deuda.abonos > 0;
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("deudas.eliminar.titulo", { nombre: nombreDeuda(deuda) })}
      descripcion={
        conHistorial
          ? [
              t("deudas.eliminar.conservan", { count: deuda.cuotasPagadas }),
              faltan > 0 ? t("deudas.eliminar.faltan", { count: faltan }) : null,
            ]
              .filter(Boolean)
              .join(" ")
          : t("deudas.eliminar.sinHistorial", { count: deuda.numCuotas })
      }
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(deuda.id, {
                onSuccess: () => {
                  toast.success(t("deudas.avisos.eliminada"));
                  alCambiar(false);
                },
              })
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("deudas.eliminar.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}

const varianteCuota: Record<Cuota["estado"], "ok" | "pending" | "neutral"> = {
  pagada: "ok",
  por_confirmar: "pending",
  futura: "neutral",
};

type PropsDetalle = Props & {
  alAbonar: () => void;
  alEditar: () => void;
  alDeshacerCuota: (cuota: Cuota) => void;
  alEliminarAbono: (abono: Abono) => void;
  alRecibido: (recibido: Recibido | null) => void;
  alEliminarRecibido: (recibido: Recibido) => void;
};

/** Botón de ícono de una fila del detalle, con su acción en la etiqueta. */
function BotonFila({
  etiqueta,
  alElegir,
  children,
}: {
  etiqueta: string;
  alElegir: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button variant="ghost" size="icon" aria-label={etiqueta} onClick={alElegir}>
      {children}
    </Button>
  );
}

// Todas las filas tienen la misma forma (sin saltos de línea según el ancho): texto a la izquierda
// que se corta con «…», cifras y estado a la derecha, y el hueco de la acción al final.
const fila = "flex items-center gap-sm border-t py-xs pr-xs pl-md min-h-touch first:border-t-0";

/**
 * Detalle con saldo, avance, última cuota estimada, la lista de cuotas, los abonos y el dinero
 * recibido (S21). La última cuota pagada se puede deshacer (S27), un abono eliminar (S28) y el
 * dinero recibido agregar, corregir o quitar (S29).
 */
export function DialogoDetalleDeuda({
  abierta,
  alCambiar,
  deuda,
  alAbonar,
  alEditar,
  alDeshacerCuota,
  alEliminarAbono,
  alRecibido,
  alEliminarRecibido,
}: PropsDetalle) {
  const { t, i18n } = useTranslation();
  const cuotas = useCuotas(deuda.id);
  const abonos = useAbonos(deuda.id);
  const hayDeshacible = cuotas.data?.some((c) => c.deshacible) ?? false;
  const conRecibido = deuda.tipo !== "tarjeta";
  const recibido = useRecibido(conRecibido ? deuda.id : undefined);
  const estado = estadoDeuda(deuda);
  const activa = deuda.estado === "activa";
  const avance = [
    t("deudas.detalle.avance", {
      pagadas: deuda.cuotasPagadas,
      total: deuda.numCuotas,
      porcentaje: porcentajeUsado(deuda.cuotasPagadas, deuda.numCuotas),
    }),
    activa && deuda.fechaUltimaCuota
      ? t("deudas.detalle.ultima", { fecha: mesAnio(deuda.fechaUltimaCuota, i18n.language) })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const filas = [
    ["tipo", `${t(`deudas.tipo.${deuda.tipo}`)} · ${deuda.personaNombre}`],
    ["total", formatearPesos(deuda.totalPagar)],
    ["fecha", fechaLarga(deuda.fecha, i18n.language)],
    ["diaPago", t("deudas.detalle.dia", { dia: deuda.diaPago })],
    ["origen", [deuda.origenNombre, deuda.canalNombre].filter(Boolean).join(" · ") || "—"],
    [
      "presupuesto",
      t(deuda.afectaPresupuesto ? "deudas.detalle.afecta" : "deudas.detalle.noAfecta"),
    ],
    ...(deuda.nota ? [["nota", deuda.nota] as const] : []),
  ] as const;

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={nombreDeuda(deuda)}
      formulario
      pie={
        activa ? (
          <>
            <Button variant="secondary" onClick={alEditar}>
              {t("deudas.acciones.editar")}
            </Button>
            <Button onClick={alAbonar}>{t("deudas.acciones.abono")}</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cerrar")}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-md pb-md">
        <div className="flex flex-wrap items-end justify-between gap-sm">
          <div className="flex flex-col gap-xs">
            <span className="text-body-sm text-muted-foreground">{t("deudas.detalle.saldo")}</span>
            <span className="font-mono text-amount-kpi whitespace-nowrap tabular-nums">
              {formatearPesos(deuda.saldo)}
            </span>
          </div>
          <Badge variant={varianteDeuda[estado]}>{t(`deudas.estado.${estado}`)}</Badge>
        </div>
        <p className="text-body-sm text-muted-foreground">{avance}</p>
        <dl className="flex flex-col rounded-card border">
          {filas.map(([clave, texto]) => (
            <div key={clave} className="flex flex-col gap-xs border-t px-md py-sm first:border-t-0">
              <dt className="text-body-sm text-muted-foreground">{t(`deudas.detalle.${clave}`)}</dt>
              <dd className="text-body-md wrap-anywhere">{texto}</dd>
            </div>
          ))}
        </dl>
        <section aria-labelledby="titulo-cuotas" className="flex flex-col gap-sm">
          <h3 id="titulo-cuotas" className="text-title">
            {t("deudas.detalle.cuotas")}
          </h3>
          {cuotas.isPending ? (
            <Skeleton className="h-touch" />
          ) : cuotas.isError ? (
            <p className="text-body-sm text-destructive">{t("deudas.detalle.errorCuotas")}</p>
          ) : (
            <ul className="flex flex-col rounded-card border">
              {cuotas.data.map((c) => (
                <li key={c.id} className={fila}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body-md">
                      {t("deudas.cuota", { n: c.numero, total: cuotas.data.length })}
                    </span>
                    <span className="truncate text-body-sm text-muted-foreground">
                      {fechaLarga(c.fecha, i18n.language)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-xs">
                    <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
                      {formatearPesos(c.valor)}
                    </span>
                    <Badge variant={varianteCuota[c.estado]}>
                      {t(`deudas.estadoCuota.${c.estado}`)}
                    </Badge>
                  </span>
                  {c.deshacible ? (
                    <BotonFila
                      etiqueta={t("deudas.detalle.deshacerCuota", { n: c.numero })}
                      alElegir={() => alDeshacerCuota(c)}
                    >
                      <Undo2 aria-hidden="true" />
                    </BotonFila>
                  ) : (
                    hayDeshacible && <span aria-hidden="true" className="size-touch shrink-0" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        {abonos.isSuccess && abonos.data.length > 0 && (
          <section aria-labelledby="titulo-abonos" className="flex flex-col gap-sm">
            <h3 id="titulo-abonos" className="text-title">
              {t("deudas.detalle.abonos")}
            </h3>
            <ul className="flex flex-col rounded-card border">
              {abonos.data.map((a) => (
                <li key={a.id} className={fila}>
                  <span className="min-w-0 flex-1 truncate text-body-md">
                    {fechaLarga(a.fecha, i18n.language)}
                  </span>
                  <span className="flex shrink-0 items-center gap-xs">
                    <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
                      {formatearPesos(a.valor)}
                    </span>
                    <BotonFila
                      etiqueta={t("deudas.detalle.eliminarAbono", {
                        fecha: fechaLarga(a.fecha, i18n.language),
                      })}
                      alElegir={() => alEliminarAbono(a)}
                    >
                      <Trash2 aria-hidden="true" />
                    </BotonFila>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {conRecibido && recibido.isSuccess && (
          <section aria-labelledby="titulo-recibido" className="flex flex-col gap-sm">
            <h3 id="titulo-recibido" className="text-title">
              {t("deudas.detalle.recibido")}
            </h3>
            {recibido.data ? (
              <div className={`${fila} rounded-card border`}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-md">
                    {recibido.data.bolsaNombre ?? t("ingresos.formulario.sinBolsa")}
                  </span>
                  <span className="text-body-sm text-muted-foreground">
                    {t(
                      recibido.data.sumaPresupuesto
                        ? "deudas.detalle.recibidoSuma"
                        : "deudas.detalle.recibidoNoSuma",
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-xs">
                  <span className="font-mono text-body-md whitespace-nowrap text-success tabular-nums">
                    {formatearPesos(recibido.data.valor, { signo: true })}
                  </span>
                  <BotonFila
                    etiqueta={t("deudas.detalle.editarRecibido")}
                    alElegir={() => alRecibido(recibido.data)}
                  >
                    <Pencil aria-hidden="true" />
                  </BotonFila>
                  <BotonFila
                    etiqueta={t("deudas.detalle.eliminarRecibido")}
                    alElegir={() => recibido.data && alEliminarRecibido(recibido.data)}
                  >
                    <Trash2 aria-hidden="true" />
                  </BotonFila>
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <p className="text-body-sm text-muted-foreground">
                  {t("deudas.detalle.sinRecibido")}
                </p>
                <Button variant="secondary" onClick={() => alRecibido(null)}>
                  <Plus aria-hidden="true" />
                  {t("deudas.detalle.agregarRecibido")}
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </Ventana>
  );
}
