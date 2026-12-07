import { useTranslation } from "react-i18next";
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import type { CategoriaReporte } from "@/datos/reportes";
import { formatearPesos } from "@/dominio/dinero";
import { porcentaje } from "@/dominio/reportes";

type Props = {
  categorias: CategoriaReporte[];
  otras: { cantidad: number; total: number } | null;
  /** Total de gastos del período: base del porcentaje. */
  total: number;
};

/**
 * Gasto por categoría en barras horizontales con el porcentaje escrito (graficas.md: la barra se
 * lee mejor en móvil). Es una lista, así que también la leen los lectores de pantalla.
 */
export function BarrasCategorias({ categorias, otras, total }: Props) {
  const { t } = useTranslation();
  const filas = [
    ...categorias.map((c) => ({ ...c, clave: c.nombre })),
    ...(otras
      ? [
          {
            clave: "__otras",
            nombre: t("reportes.otras", { count: otras.cantidad }),
            icono: "ellipsis",
            color: null,
            total: otras.total,
          },
        ]
      : []),
  ];
  return (
    <ul className="flex flex-col gap-md">
      {filas.map((c) => {
        const pct = porcentaje(c.total, total);
        return (
          <li key={c.clave} className="flex items-center gap-sm">
            <IconoCategoria icono={c.icono} color={c.color} />
            <div className="flex min-w-0 flex-1 flex-col gap-xs">
              <div className="flex items-baseline justify-between gap-sm text-body-md">
                <span className="truncate">{c.nombre}</span>
                <span className="font-mono tabular-nums">{formatearPesos(c.total)}</span>
              </div>
              <div className="flex items-center gap-sm">
                <div
                  aria-hidden="true"
                  className="h-sm flex-1 overflow-hidden rounded-chip bg-muted"
                >
                  <div
                    className="h-full rounded-chip bg-chart-1"
                    style={{
                      width: `${pct}%`,
                      ...(c.color ? { backgroundColor: c.color } : {}),
                    }}
                  />
                </div>
                <span className="w-xl text-right font-mono text-label-numeric text-muted-foreground tabular-nums">
                  {t("presupuesto.barra.porcentaje", { porcentaje: pct })}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
