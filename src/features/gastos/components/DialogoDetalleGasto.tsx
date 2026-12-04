import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import { Ventana } from "@/components/shared/Ventana";
import type { Gasto } from "@/datos/gastos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaLarga } from "@/dominio/fechas";
import { bloqueoEdicion } from "../textos";

type Props = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  gasto: Gasto;
  alEditar: () => void;
  alDuplicar: () => void;
};

/** Detalle del gasto con la fecha completa; Duplicar y Editar si se puede (S11). */
export function DialogoDetalleGasto({ abierta, alCambiar, gasto, alEditar, alDuplicar }: Props) {
  const { t, i18n } = useTranslation();
  const bloqueo = bloqueoEdicion(gasto);
  const registrado = new Intl.DateTimeFormat(i18n.language === "en" ? "en-US" : "es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(gasto.creadoEn));
  const filas = [
    ["fecha", fechaLarga(gasto.fecha, i18n.language)],
    ["lugar", gasto.lugarNombre ?? t("gastos.sinLugar")],
    ["origen", gasto.origenNombre ?? ""],
    ["canal", gasto.canalNombre ?? t("gastos.origen.ninguno")],
    ...(gasto.descripcion ? [["descripcion", gasto.descripcion] as const] : []),
    ["registrado", registrado],
  ] as const;

  return (
    <Ventana
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={t("gastos.detalle.titulo")}
      formulario
      pie={
        bloqueo ? (
          <Button variant="secondary" onClick={() => alCambiar(false)}>
            {t("comun.cerrar")}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={alDuplicar}>
              {t("gastos.acciones.duplicar")}
            </Button>
            <Button onClick={alEditar}>{t("gastos.acciones.editar")}</Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-md pb-md">
        <div className="flex items-center gap-md">
          <IconoCategoria icono={gasto.categoriaIcono} color={gasto.categoriaColor} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-sm">
              <span className="text-title">{gasto.titulo}</span>
              {gasto.esAjuste && <Badge>{t("gastos.ajuste")}</Badge>}
              {gasto.prestamoId && <Badge>{t("gastos.insignia.prestamo")}</Badge>}
            </span>
            <span className="text-body-sm text-muted-foreground">
              {[
                gasto.subcategoriaNombre
                  ? `${gasto.categoriaNombre} › ${gasto.subcategoriaNombre}`
                  : gasto.categoriaNombre,
                // El gasto confirmado de una regla dice de cuál viene (Etapa 8, S11).
                gasto.reglaFrecuencia ? t(`periodicos.periodico.${gasto.reglaFrecuencia}`) : null,
                // Y la cuota de una deuda, de cuál es (Etapa 9, S14).
                gasto.cuotaNumero && gasto.numCuotas
                  ? t("deudas.cuota", { n: gasto.cuotaNumero, total: gasto.numCuotas })
                  : null,
                gasto.deudaId ? gasto.entidadNombre : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <span className="font-mono text-amount-kpi tabular-nums">
            {formatearPesos(gasto.valor)}
          </span>
        </div>
        {bloqueo && <p className="text-body-sm text-muted-foreground">{t(bloqueo)}</p>}
        <dl className="flex flex-col rounded-card border">
          {filas.map(([clave, texto]) => (
            <div key={clave} className="flex flex-col gap-xs border-t px-md py-sm first:border-t-0">
              <dt className="text-body-sm text-muted-foreground">{t(`gastos.detalle.${clave}`)}</dt>
              <dd className="text-body-md">{texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Ventana>
  );
}
