import { Eye, Pencil, PiggyBank, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MenuAcciones, type Accion } from "@/components/shared/MenuAcciones";
import type { Deuda } from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";
import { useEsComputador } from "@/lib/useEsComputador";
import { estadoDeuda, nombreDeuda, varianteDeuda } from "../estado";

export type AccionDeuda = "detalle" | "abono" | "editar" | "eliminar";

type Props = {
  deudas: Deuda[];
  hoy: string;
  alElegir: (accion: AccionDeuda, deuda: Deuda) => void;
};

/** Deudas con tipo, avance de cuotas, valor de la cuota, saldo y estado con palabra (3.8, S24). */
export function ListaDeudas({ deudas, hoy, alElegir }: Props) {
  const { t, i18n } = useTranslation();
  const esComputador = useEsComputador();

  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };
  const insignia = (d: Deuda) => {
    const estado = estadoDeuda(d);
    return <Badge variant={varianteDeuda[estado]}>{t(`deudas.estado.${estado}`)}</Badge>;
  };
  const avance = (d: Deuda) => t("deudas.avance", { pagadas: d.cuotasPagadas, total: d.numCuotas });
  const detalle = (d: Deuda) =>
    [
      t(`deudas.tipo.${d.tipo}`),
      d.estado === "pagada" || !d.proximaCuota
        ? null
        : t("deudas.proxima", { fecha: fecha(d.proximaCuota) }),
    ]
      .filter(Boolean)
      .join(" · ");

  const menu = (d: Deuda) => {
    const accion = (clave: AccionDeuda, icono: React.ReactNode): Accion => ({
      clave,
      etiqueta: t(`deudas.acciones.${clave}`),
      icono,
      alElegir: () => alElegir(clave, d),
    });
    const acciones: Accion[] = [
      accion("detalle", <Eye aria-hidden="true" />),
      ...(d.estado === "activa"
        ? [
            accion("abono", <PiggyBank aria-hidden="true" />),
            accion("editar", <Pencil aria-hidden="true" />),
          ]
        : []),
      { ...accion("eliminar", <Trash2 aria-hidden="true" />), destructiva: true },
    ];
    const nombre = nombreDeuda(d);
    return (
      <MenuAcciones
        titulo={nombre}
        etiqueta={t("comun.acciones", { nombre })}
        acciones={acciones}
      />
    );
  };

  if (esComputador) {
    return (
      <div className="overflow-hidden rounded-card border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("deudas.columnas.deuda")}</TableHead>
              <TableHead>{t("deudas.columnas.cuotas")}</TableHead>
              <TableHead className="text-right">{t("deudas.columnas.valorCuota")}</TableHead>
              <TableHead className="text-right">{t("deudas.columnas.saldo")}</TableHead>
              <TableHead>{t("deudas.columnas.estado")}</TableHead>
              <TableHead className="w-touch">
                <span className="sr-only">{t("deudas.columnas.acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deudas.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <button
                    type="button"
                    onClick={() => alElegir("detalle", d)}
                    className="flex w-full min-w-0 cursor-pointer flex-col rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {/* En la tabla el nombre se parte en líneas: así no ensancha la tabla. */}
                    <span className="text-title wrap-anywhere">{nombreDeuda(d)}</span>
                    <span className="text-body-sm text-muted-foreground">{detalle(d)}</span>
                  </button>
                </TableCell>
                <TableCell className="whitespace-nowrap">{avance(d)}</TableCell>
                <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                  {formatearPesos(d.valorCuota)}
                </TableCell>
                <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                  {formatearPesos(d.saldo)}
                </TableCell>
                <TableCell>{insignia(d)}</TableCell>
                <TableCell>{menu(d)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
      {deudas.map((d) => (
        <li key={d.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
          <div className="flex items-center gap-sm">
            <button
              type="button"
              onClick={() => alElegir("detalle", d)}
              className="flex min-w-0 flex-1 cursor-pointer flex-col rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate text-title">{nombreDeuda(d)}</span>
              <span className="truncate text-body-sm text-muted-foreground">{detalle(d)}</span>
            </button>
            {insignia(d)}
            {menu(d)}
          </div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-sm gap-y-xs">
            <span className="text-body-sm whitespace-nowrap text-muted-foreground">
              {avance(d)} · {formatearPesos(d.valorCuota)}
            </span>
            <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
              {t("deudas.saldoValor", { valor: formatearPesos(d.saldo) })}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}
