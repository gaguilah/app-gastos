import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AvisoError } from "@/components/shared/AvisoError";
import { useAvisarSobrante } from "@/components/shared/avisoSobrante";
import { Ventana } from "@/components/shared/Ventana";
import {
  useCobros,
  useEliminarCobro,
  useEliminarPrestamo,
  useMarcarNoRecuperado,
  type Cobro,
  type Prestamo,
} from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga } from "@/dominio/fechas";
import { estaAbierto, varianteEstado } from "../estado";

type Props = { abierta: boolean; alCambiar: (abierta: boolean) => void; prestamo: Prestamo };

/** No recuperado: solo cambia el estado; el saldo queda como pérdida y se puede deshacer (S5). */
export function DialogoNoRecuperado({ abierta, alCambiar, prestamo }: Props) {
  const { t } = useTranslation();
  const marcar = useMarcarNoRecuperado();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("prestamos.noRecuperado.titulo", { nombre: prestamo.personaNombre })}
      descripcion={t("prestamos.noRecuperado.mensaje", {
        valor: formatearPesos(prestamo.saldo),
      })}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            disabled={marcar.isPending}
            onClick={() =>
              marcar.mutate(
                { id: prestamo.id, noRecuperado: true },
                {
                  onSuccess: () => {
                    toast.success(t("prestamos.avisos.noRecuperado"));
                    alCambiar(false);
                  },
                },
              )
            }
          >
            {marcar.isPending ? t("comun.guardando") : t("prestamos.noRecuperado.marcar")}
          </Button>
        </>
      }
    >
      <AvisoError error={marcar.error} />
    </Ventana>
  );
}

/** Eliminar: se quitan el préstamo, su gasto y sus pagos; la persona se conserva (S7). */
export function DialogoEliminarPrestamo({ abierta, alCambiar, prestamo }: Props) {
  const { t } = useTranslation();
  const eliminar = useEliminarPrestamo();
  const valores = {
    monto: formatearPesos(prestamo.monto),
    cobrado: formatearPesos(prestamo.cobrado),
    count: prestamo.cobros,
  };
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("prestamos.eliminar.titulo", { nombre: prestamo.personaNombre })}
      descripcion={
        prestamo.cobros > 0
          ? t("prestamos.eliminar.conPagos", valores)
          : t("prestamos.eliminar.sinPagos", valores)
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
              eliminar.mutate(prestamo.id, {
                onSuccess: () => {
                  toast.success(t("prestamos.avisos.eliminado"));
                  alCambiar(false);
                },
              })
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("prestamos.eliminar.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}

/** Quitar un pago recibido: el saldo vuelve a subir (S26). */
export function DialogoEliminarPago({
  abierta,
  alCambiar,
  prestamo,
  cobro,
}: Props & { cobro: Cobro }) {
  const { t } = useTranslation();
  const eliminar = useEliminarCobro();
  const avisar = useAvisarSobrante();
  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      rol="alertdialog"
      titulo={t("prestamos.eliminarPago.titulo")}
      descripcion={t("prestamos.eliminarPago.mensaje", {
        valor: formatearPesos(cobro.valor),
        saldo: formatearPesos(prestamo.saldo + cobro.valor),
      })}
      pie={
        <>
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cancelar")}
          </Button>
          <Button
            variant="destructive"
            disabled={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(
                { id: cobro.id, fecha: cobro.fecha },
                {
                  onSuccess: (sobrante) => {
                    toast.success(t("prestamos.avisos.pagoEliminado"));
                    if (sobrante) avisar(cobro.fecha);
                    alCambiar(false);
                  },
                },
              )
            }
          >
            {eliminar.isPending ? t("comun.guardando") : t("prestamos.eliminarPago.eliminar")}
          </Button>
        </>
      }
    >
      <AvisoError error={eliminar.error} />
    </Ventana>
  );
}

type PropsDetalle = Props & {
  alPagar: () => void;
  alEditar: () => void;
  alEditarPago: (cobro: Cobro) => void;
  alEliminarPago: (cobro: Cobro) => void;
};

/**
 * Detalle con monto, saldo, fechas, origen, nota y la lista de pagos recibidos, cada uno con
 * editar y eliminar (S3, S24, S26).
 */
export function DialogoDetallePrestamo({
  abierta,
  alCambiar,
  prestamo,
  alPagar,
  alEditar,
  alEditarPago,
  alEliminarPago,
}: PropsDetalle) {
  const { t, i18n } = useTranslation();
  const cobros = useCobros(prestamo.id);
  const filas = [
    ["fecha", fechaLarga(prestamo.fecha, i18n.language)],
    ...(prestamo.fechaAcordada
      ? [["fechaAcordada", fechaLarga(prestamo.fechaAcordada, i18n.language)] as const]
      : []),
    ["origen", [prestamo.origenNombre, prestamo.canalNombre].filter(Boolean).join(" · ") || "—"],
    ...(prestamo.nota ? [["nota", prestamo.nota] as const] : []),
  ] as const;

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={prestamo.personaNombre}
      formulario
      pie={
        <>
          <Button variant="secondary" onClick={alEditar}>
            {t("prestamos.acciones.editar")}
          </Button>
          {estaAbierto(prestamo) ? (
            <Button onClick={alPagar}>{t("prestamos.acciones.pago")}</Button>
          ) : (
            <Button variant="secondary" onClick={() => alCambiar(false)}>
              {t("comun.cerrar")}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-md pb-md">
        <div className="flex flex-wrap items-end justify-between gap-sm">
          <div className="flex flex-col gap-xs">
            <span className="text-body-sm text-muted-foreground">
              {t("prestamos.detalle.saldo")}
            </span>
            <span className="font-mono text-amount-kpi whitespace-nowrap tabular-nums">
              {formatearPesos(prestamo.saldo)}
            </span>
          </div>
          <Badge variant={varianteEstado[prestamo.estado]}>
            {t(`prestamos.estado.${prestamo.estado}`)}
          </Badge>
        </div>
        <p className="text-body-sm text-muted-foreground">
          {t("prestamos.detalle.avance", {
            cobrado: formatearPesos(prestamo.cobrado),
            monto: formatearPesos(prestamo.monto),
          })}
        </p>
        <dl className="flex flex-col rounded-card border">
          {filas.map(([clave, texto]) => (
            <div key={clave} className="flex flex-col gap-xs border-t px-md py-sm first:border-t-0">
              <dt className="text-body-sm text-muted-foreground">
                {t(`prestamos.detalle.${clave}`)}
              </dt>
              <dd className="text-body-md wrap-anywhere">{texto}</dd>
            </div>
          ))}
        </dl>
        <section aria-labelledby="titulo-pagos" className="flex flex-col gap-sm">
          <h3 id="titulo-pagos" className="text-title">
            {t("prestamos.detalle.pagos")}
          </h3>
          {cobros.isPending ? (
            <Skeleton className="h-touch" />
          ) : cobros.isError ? (
            <p className="text-body-sm text-destructive">{t("prestamos.detalle.errorPagos")}</p>
          ) : cobros.data.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">{t("prestamos.detalle.sinPagos")}</p>
          ) : (
            <ul className="flex flex-col rounded-card border">
              {cobros.data.map((c) => (
                <li
                  key={c.id}
                  className="flex min-h-touch items-center gap-sm border-t py-xs pr-xs pl-md first:border-t-0"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body-md">
                      {fechaLarga(c.fecha, i18n.language)}
                    </span>
                    <span className="truncate text-body-sm text-muted-foreground">
                      {c.bolsaNombre ?? t("ingresos.formulario.sinBolsa")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-xs">
                    <span className="font-mono text-body-md whitespace-nowrap text-success tabular-nums">
                      {formatearPesos(c.valor, { signo: true })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("prestamos.detalle.editarPago", {
                        fecha: fechaLarga(c.fecha, i18n.language),
                      })}
                      onClick={() => alEditarPago(c)}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("prestamos.detalle.eliminarPago", {
                        fecha: fechaLarga(c.fecha, i18n.language),
                      })}
                      onClick={() => alEliminarPago(c)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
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
