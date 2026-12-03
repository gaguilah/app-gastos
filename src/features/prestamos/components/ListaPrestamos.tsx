import { Ban, CircleCheck, Eye, HandCoins, Pencil, RotateCcw, Trash2 } from "lucide-react";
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
import type { Prestamo } from "@/datos/prestamos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";
import { useEsComputador } from "@/lib/useEsComputador";
import { estaAbierto, varianteEstado } from "../estado";

export type AccionPrestamo =
  "detalle" | "pago" | "pagado" | "editar" | "no_recuperado" | "recuperar" | "eliminar";

type Props = {
  prestamos: Prestamo[];
  hoy: string;
  alElegir: (accion: AccionPrestamo, prestamo: Prestamo) => void;
};

/** Préstamos con persona, fecha, monto, saldo y estado con palabra (3.7, S24). */
export function ListaPrestamos({ prestamos, hoy, alElegir }: Props) {
  const { t, i18n } = useTranslation();
  const esComputador = useEsComputador();

  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };
  const insignia = (p: Prestamo) => (
    <Badge variant={varianteEstado[p.estado]}>{t(`prestamos.estado.${p.estado}`)}</Badge>
  );
  const detalle = (p: Prestamo) =>
    [
      t("prestamos.prestadoEl", { fecha: fecha(p.fecha) }),
      p.fechaAcordada && estaAbierto(p)
        ? t("prestamos.acordado", { fecha: fecha(p.fechaAcordada) })
        : null,
    ]
      .filter(Boolean)
      .join(" · ");

  const menu = (p: Prestamo) => {
    const accion = (clave: AccionPrestamo, icono: React.ReactNode): Accion => ({
      clave,
      etiqueta: t(`prestamos.acciones.${clave}`),
      icono,
      alElegir: () => alElegir(clave, p),
    });
    const acciones: Accion[] = [
      accion("detalle", <Eye aria-hidden="true" />),
      ...(estaAbierto(p)
        ? [
            accion("pago", <HandCoins aria-hidden="true" />),
            accion("pagado", <CircleCheck aria-hidden="true" />),
          ]
        : []),
      accion("editar", <Pencil aria-hidden="true" />),
      ...(estaAbierto(p) ? [accion("no_recuperado", <Ban aria-hidden="true" />)] : []),
      ...(p.estado === "no_recuperado"
        ? [accion("recuperar", <RotateCcw aria-hidden="true" />)]
        : []),
      { ...accion("eliminar", <Trash2 aria-hidden="true" />), destructiva: true },
    ];
    return (
      <MenuAcciones
        titulo={p.personaNombre}
        etiqueta={t("comun.acciones", { nombre: p.personaNombre })}
        acciones={acciones}
      />
    );
  };
  const nombre = (p: Prestamo) => (
    <button
      type="button"
      onClick={() => alElegir("detalle", p)}
      className="flex min-w-0 cursor-pointer flex-col rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="truncate text-title">{p.personaNombre}</span>
      <span className="truncate text-body-sm text-muted-foreground">{detalle(p)}</span>
    </button>
  );

  if (esComputador) {
    return (
      <div className="overflow-hidden rounded-card border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("prestamos.columnas.persona")}</TableHead>
              <TableHead>{t("prestamos.columnas.prestado")}</TableHead>
              <TableHead className="text-right">{t("prestamos.columnas.monto")}</TableHead>
              <TableHead className="text-right">{t("prestamos.columnas.saldo")}</TableHead>
              <TableHead>{t("prestamos.columnas.estado")}</TableHead>
              <TableHead className="w-touch">
                <span className="sr-only">{t("prestamos.columnas.acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {prestamos.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <button
                    type="button"
                    onClick={() => alElegir("detalle", p)}
                    className="flex w-full min-w-0 cursor-pointer flex-col rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {/* En la tabla el nombre se parte en líneas: así no ensancha la tabla. */}
                    <span className="text-title wrap-anywhere">{p.personaNombre}</span>
                    {p.fechaAcordada && estaAbierto(p) && (
                      <span className="text-body-sm text-muted-foreground">
                        {t("prestamos.acordado", { fecha: fecha(p.fechaAcordada) })}
                      </span>
                    )}
                  </button>
                </TableCell>
                <TableCell>{fecha(p.fecha)}</TableCell>
                <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                  {formatearPesos(p.monto)}
                </TableCell>
                <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                  {formatearPesos(p.saldo)}
                </TableCell>
                <TableCell>{insignia(p)}</TableCell>
                <TableCell>{menu(p)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
      {prestamos.map((p) => (
        <li key={p.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
          <div className="flex items-center gap-sm">
            <div className="flex min-w-0 flex-1">{nombre(p)}</div>
            {insignia(p)}
            {menu(p)}
          </div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-sm gap-y-xs">
            <span className="text-body-sm whitespace-nowrap text-muted-foreground">
              {t("prestamos.deMonto", { monto: formatearPesos(p.monto) })}
            </span>
            <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
              {t("prestamos.saldoValor", { valor: formatearPesos(p.saldo) })}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}
