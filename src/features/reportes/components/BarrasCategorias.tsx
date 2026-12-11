import { useTranslation } from "react-i18next";
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import type { CategoriaReporte } from "@/datos/reportes";
import { formatearPesos } from "@/dominio/dinero";
import { porcentaje } from "@/dominio/reportes";

export type FilaBarra = {
  clave: string;
  nombre: string;
  total: number;
  /** Ícono de categoría; sin él, la fila va sin ícono (métodos de pago). */
  icono?: string | null;
  /** Color de la barra: el de la categoría o un token `var(--chart-N)`. */
  color?: string | null;
};

/**
 * Barras horizontales ordenadas con el monto y el porcentaje escritos (graficas.md: la barra se
 * lee mejor en móvil). Es una lista: también la leen los lectores de pantalla.
 */
export function ListaBarras({ filas, total }: { filas: FilaBarra[]; total: number }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-md">
      {filas.map((f) => {
        const pct = porcentaje(f.total, total);
        return (
          <li key={f.clave} className="flex items-center gap-sm">
            {f.icono !== undefined && <IconoCategoria icono={f.icono} color={f.color} />}
            <div className="flex min-w-0 flex-1 flex-col gap-xs">
              <div className="flex items-baseline justify-between gap-sm text-body-md">
                <span className="truncate">{f.nombre}</span>
                <span className="font-mono tabular-nums">{formatearPesos(f.total)}</span>
              </div>
              <div className="flex items-center gap-sm">
                <div
                  aria-hidden="true"
                  className="h-sm flex-1 overflow-hidden rounded-chip bg-muted"
                >
                  <div
                    className="h-full rounded-chip bg-chart-1"
                    style={{ width: `${pct}%`, ...(f.color ? { backgroundColor: f.color } : {}) }}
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

type Props = {
  categorias: CategoriaReporte[];
  otras: { cantidad: number; total: number } | null;
  /** Total de gastos del período: base del porcentaje. */
  total: number;
};

/** Gasto por categoría: las cinco mayores y «Otras (n)» (S8). */
export function BarrasCategorias({ categorias, otras, total }: Props) {
  const { t } = useTranslation();
  const filas: FilaBarra[] = [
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
  return <ListaBarras filas={filas} total={total} />;
}
