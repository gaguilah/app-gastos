import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Reporte } from "@/datos/reportes";
import { formatearPesos } from "@/dominio/dinero";
import { useEsComputador } from "@/lib/useEsComputador";

/** Top de lugares (S8): tabla en computador y lista numerada en móvil y tablet. */
export function TopLugares({ lugares }: { lugares: Reporte["lugares"] }) {
  const { t } = useTranslation();
  const esComputador = useEsComputador();
  if (lugares.length === 0)
    return <p className="text-body-md text-muted-foreground">{t("reportes.lugares.vacio")}</p>;

  if (esComputador)
    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("reportes.lugares.lugar")}</TableHead>
              <TableHead>{t("reportes.lugares.categoria")}</TableHead>
              <TableHead className="text-right">{t("reportes.lugares.gastos")}</TableHead>
              <TableHead className="text-right">{t("reportes.lugares.valor")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lugares.map((l) => (
              <TableRow key={l.nombre}>
                <TableCell>{l.nombre}</TableCell>
                <TableCell>{l.categoria}</TableCell>
                <TableCell className="text-right font-mono tabular-nums">{l.cantidad}</TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {formatearPesos(l.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );

  return (
    <ol className="flex flex-col gap-sm">
      {lugares.map((l, i) => (
        <li key={l.nombre} className="flex items-center gap-sm">
          <span className="w-lg font-mono text-label-numeric text-muted-foreground tabular-nums">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-md">{l.nombre}</span>
            <span className="text-body-sm text-muted-foreground">
              {t("reportes.lugares.cantidad", { count: l.cantidad })}
            </span>
          </span>
          <span className="font-mono text-body-md tabular-nums">{formatearPesos(l.total)}</span>
        </li>
      ))}
    </ol>
  );
}
