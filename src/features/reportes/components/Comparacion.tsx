import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import type { Reporte } from "@/datos/reportes";
import { formatearPesos, porcentajeUsado } from "@/dominio/dinero";
import { mesAnio } from "@/dominio/fechas";
import { insigniaNivel, nivelPresupuesto, variacion } from "@/dominio/reportes";

/**
 * Frente al período anterior (S8): lo usado hasta el mismo número de día en los dos períodos,
 * la diferencia en $ y en %, y cómo cerró el anterior.
 */
export function Comparacion({ reporte: r }: { reporte: Reporte }) {
  const { t, i18n } = useTranslation();
  const a = r.anterior;
  if (!a)
    return (
      <p className="text-body-md text-muted-foreground">{t("reportes.comparacion.sinAnterior")}</p>
    );

  const mes = (dia: string) => mesAnio(dia, i18n.language).split(" ")[0];
  const diferencia = r.usado - a.usadoAlDia;
  const cambio = variacion(r.usado, a.usadoAlDia);
  const pctAnterior = porcentajeUsado(a.usado, a.presupuesto);
  const nivel = nivelPresupuesto(pctAnterior);
  const fila = (etiqueta: string, valor: number) => (
    <div className="flex items-baseline justify-between gap-md text-body-md">
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="font-mono tabular-nums">{formatearPesos(valor)}</dd>
    </div>
  );

  return (
    <div className="flex flex-col gap-md">
      <dl className="flex flex-col gap-sm">
        {fila(
          t("reportes.comparacion.alDia", { mes: mes(r.periodo.inicio), dia: r.diaActual }),
          r.usado,
        )}
        {fila(
          t("reportes.comparacion.alDia", { mes: mes(a.inicio), dia: r.diaActual }),
          a.usadoAlDia,
        )}
      </dl>
      <p className="text-body-md">
        {cambio !== null && (
          <span className="font-mono font-semibold tabular-nums">
            {`${cambio > 0 ? "+" : ""}${new Intl.NumberFormat(i18n.language === "en" ? "en-US" : "es-CO").format(cambio)} %`}
          </span>
        )}
        {cambio !== null && " · "}
        <span className="font-mono tabular-nums">{formatearPesos(Math.abs(diferencia))}</span>{" "}
        {t(diferencia >= 0 ? "reportes.comparacion.mas" : "reportes.comparacion.menos")}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-sm border-t pt-sm">
        <p className="text-body-sm text-muted-foreground">
          {t("reportes.comparacion.cerro", {
            mes: mes(a.inicio),
            valor: formatearPesos(a.usado),
          })}
        </p>
        {a.presupuesto > 0 && (
          <Badge variant={insigniaNivel[nivel]}>
            {t(`reportes.nivel.${nivel}`, { porcentaje: pctAnterior })}
          </Badge>
        )}
      </div>
    </div>
  );
}
