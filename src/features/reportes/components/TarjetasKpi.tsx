import { useTranslation } from "react-i18next";
import type { Periodo } from "@/datos/presupuesto";
import { formatearPesos, porcentajeUsado } from "@/dominio/dinero";
import { porDiaRestante, promedioDiario } from "@/dominio/reportes";
import { cn } from "@/lib/utils";

type Props = { periodo: Periodo; diasTotal: number; diaActual: number };

/** Cuatro tarjetas KPI de Inicio (S4): dos por fila en móvil, cuatro en computador. */
export function TarjetasKpi({ periodo: p, diasTotal, diaActual }: Props) {
  const { t } = useTranslation();
  const dia = Number(p.fin.slice(8, 10));
  const tarjetas: { clave: string; valor: number; contexto: string; clase?: string }[] = [
    { clave: "presupuesto", valor: p.presupuesto, contexto: t("inicio.kpi.presupuestoContexto") },
    {
      clave: "usado",
      valor: p.usado,
      contexto:
        p.aportesPresupuesto > 0
          ? t("inicio.kpi.usadoDesglose", {
              gastos: formatearPesos(p.gastos),
              aportes: formatearPesos(p.aportesPresupuesto),
            })
          : t("inicio.kpi.usadoContexto", {
              porcentaje: porcentajeUsado(p.usado, p.presupuesto),
            }),
    },
    {
      clave: "disponible",
      valor: p.disponible,
      contexto:
        p.disponible < 0
          ? t("inicio.kpi.excedido", { valor: formatearPesos(-p.disponible) })
          : t("inicio.kpi.porDia", {
              valor: formatearPesos(porDiaRestante(p.disponible, diasTotal, diaActual)),
              dia,
            }),
      clase: p.disponible < 0 ? "text-destructive" : undefined,
    },
    {
      clave: "promedio",
      valor: promedioDiario(p.usado, diaActual),
      contexto: t("inicio.kpi.promedioContexto", { count: diaActual }),
    },
  ];

  return (
    <section
      aria-label={t("inicio.kpi.titulo")}
      className="grid grid-cols-2 gap-sm md:gap-md xl:grid-cols-4"
    >
      {tarjetas.map(({ clave, valor, contexto, clase }) => (
        <div key={clave} className="flex min-w-0 flex-col gap-xs rounded-card border bg-card p-md">
          <h3 className="text-label-tag text-muted-foreground uppercase">
            {t(`inicio.kpi.${clave}`)}
          </h3>
          <p className={cn("font-mono text-amount-kpi tabular-nums break-all", clase)}>
            {formatearPesos(valor)}
          </p>
          <p className="text-body-sm text-muted-foreground">{contexto}</p>
        </div>
      ))}
    </section>
  );
}
