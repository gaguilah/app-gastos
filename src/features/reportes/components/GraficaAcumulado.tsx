import { useTranslation } from "react-i18next";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { Reporte } from "@/datos/reportes";
import { formatearPesos } from "@/dominio/dinero";
import { filasAcumulado, montoEje, porcentaje } from "@/dominio/reportes";

const sumarDias = (dia: string, n: number) => {
  const f = new Date(`${dia}T00:00:00Z`);
  f.setUTCDate(f.getUTCDate() + n);
  return f.toISOString().slice(0, 10);
};

/**
 * Usado acumulado por día contra el presupuesto (S8, graficas.md): área de este período, línea
 * punteada del anterior y línea discontinua del presupuesto. Debajo, el resumen en texto.
 */
export function GraficaAcumulado({ reporte: r }: { reporte: Reporte }) {
  const { t, i18n } = useTranslation();
  const fecha = (dia: number) =>
    new Intl.DateTimeFormat(i18n.language === "en" ? "en-US" : "es-CO", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
      .format(new Date(`${sumarDias(r.periodo.inicio, dia - 1)}T00:00:00Z`))
      .replace(".", "");
  const config = {
    actual: { label: t("reportes.acumulado.actual"), color: "var(--chart-1)" },
    anterior: { label: t("reportes.acumulado.anterior"), color: "var(--chart-2)" },
  } satisfies ChartConfig;
  const filas = filasAcumulado(r.diasTotal, r.serie, r.anterior?.serie ?? null);
  const maximo = Math.max(
    r.presupuesto,
    r.usado,
    ...(r.anterior?.serie.slice(0, r.diasTotal).map((p) => p.usado) ?? [0]),
  );
  const mitad = Math.ceil(r.diasTotal / 2);

  return (
    <div className="flex flex-col gap-sm">
      <ul className="flex flex-wrap gap-md text-body-sm text-muted-foreground" aria-hidden="true">
        <li className="flex items-center gap-xs">
          <span className="size-sm rounded-chip bg-chart-1" />
          {t("reportes.acumulado.actual")}
        </li>
        {r.anterior && (
          <li className="flex items-center gap-xs">
            <span className="h-xs w-md border-t-2 border-dotted border-chart-2" />
            {t("reportes.acumulado.anterior")}
          </li>
        )}
        {r.presupuesto > 0 && (
          <li className="flex items-center gap-xs">
            <span className="h-xs w-md border-t-2 border-dashed border-chart-budget" />
            {t("reportes.acumulado.presupuesto", { valor: formatearPesos(r.presupuesto) })}
          </li>
        )}
      </ul>
      <ChartContainer config={config} className="aspect-auto h-grafica w-full">
        <ComposedChart data={filas} margin={{ left: 8, right: 8, top: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="dia"
            ticks={[1, mitad, r.diasTotal]}
            tickFormatter={fecha}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, maximo]}
            tickFormatter={(v: number) => montoEje(v, i18n.language)}
            tickLine={false}
            axisLine={false}
            width={64}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => fecha(Number(payload?.[0]?.payload?.dia ?? 1))}
                formatter={(valor, nombre) => (
                  <span className="flex w-full justify-between gap-md">
                    <span className="text-muted-foreground">
                      {config[nombre as keyof typeof config]?.label}
                    </span>
                    <span className="font-mono tabular-nums">{formatearPesos(Number(valor))}</span>
                  </span>
                )}
              />
            }
          />
          {r.presupuesto > 0 && (
            <ReferenceLine
              y={r.presupuesto}
              stroke="var(--chart-budget)"
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
            />
          )}
          {r.anterior && (
            <Line
              dataKey="anterior"
              type="monotone"
              stroke="var(--color-anterior)"
              strokeDasharray="2 4"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          )}
          <Area
            dataKey="actual"
            type="monotone"
            stroke="var(--color-actual)"
            fill="var(--color-actual)"
            fillOpacity={0.15}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
      {r.presupuesto > 0 && (
        <p className="text-body-sm">
          <span className="font-mono font-semibold tabular-nums">
            {t("presupuesto.barra.porcentaje", { porcentaje: porcentaje(r.usado, r.presupuesto) })}
          </span>{" "}
          {t("reportes.acumulado.resumen", {
            transcurrido: porcentaje(r.diaActual, r.diasTotal),
          })}
        </p>
      )}
    </div>
  );
}
