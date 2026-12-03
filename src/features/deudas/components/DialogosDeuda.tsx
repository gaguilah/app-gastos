import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AvisoError } from "@/components/shared/AvisoError";
import { Ventana } from "@/components/shared/Ventana";
import { useCuotas, useEliminarDeuda, type Cuota, type Deuda } from "@/datos/deudas";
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

type PropsDetalle = Props & { alAbonar: () => void; alEditar: () => void };

/** Detalle con saldo, avance, última cuota estimada y la lista de cuotas (S21). */
export function DialogoDetalleDeuda({
  abierta,
  alCambiar,
  deuda,
  alAbonar,
  alEditar,
}: PropsDetalle) {
  const { t, i18n } = useTranslation();
  const cuotas = useCuotas(deuda.id);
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
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-x-sm gap-y-xs border-t px-md py-sm first:border-t-0"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-body-md">
                      {t("deudas.cuota", { n: c.numero, total: cuotas.data.length })}
                    </span>
                    <span className="text-body-sm text-muted-foreground">
                      {fechaLarga(c.fecha, i18n.language)}
                    </span>
                  </span>
                  <span className="flex items-center gap-sm">
                    <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
                      {formatearPesos(c.valor)}
                    </span>
                    <Badge variant={varianteCuota[c.estado]}>
                      {t(`deudas.estadoCuota.${c.estado}`)}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Ventana>
  );
}
