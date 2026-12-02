import { Pause, Pencil, Play, Trash2 } from "lucide-react";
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
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import { MenuAcciones, type Accion } from "@/components/shared/MenuAcciones";
import type { Regla } from "@/datos/periodicos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";
import { descripcionSerie } from "@/dominio/periodicos";
import { useEsComputador } from "@/lib/useEsComputador";

export type AccionRegla = "editar" | "pausar" | "reanudar" | "eliminar";

type Props = {
  reglas: Regla[];
  hoy: string;
  alElegir: (accion: AccionRegla, regla: Regla) => void;
};

const estadoDe = (r: Regla) => (r.terminada ? "terminada" : r.pausada ? "pausada" : "activa");

/** Reglas con frecuencia, próximo, valor y estado con palabra (S3, S15). */
export function ListaReglas({ reglas, hoy, alElegir }: Props) {
  const { t, i18n } = useTranslation();
  const esComputador = useEsComputador();

  const frecuencia = (r: Regla) => {
    const { clave, valores } = descripcionSerie(r, i18n.language);
    const texto = t(clave, valores);
    return r.repeticiones
      ? `${texto} · ${t("periodicos.avance", { hechas: r.hechas, total: r.repeticiones })}`
      : texto;
  };
  const proximo = (r: Regla) => {
    if (r.pausada || r.terminada) return "—";
    const f = fechaCorta(r.proximaFecha, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };
  const insignia = (r: Regla) => {
    const estado = estadoDe(r);
    return (
      <Badge variant={estado === "activa" ? "ok" : "neutral"}>
        {t(`periodicos.estado.${estado}`)}
      </Badge>
    );
  };
  const detalle = (r: Regla) =>
    [r.lugarNombre, r.origenNombre, r.canalNombre].filter(Boolean).join(" · ");

  const menu = (r: Regla) => {
    const accion = (clave: AccionRegla, icono: React.ReactNode): Accion => ({
      clave,
      etiqueta: t(`periodicos.acciones.${clave}`),
      icono,
      alElegir: () => alElegir(clave, r),
    });
    const eliminar = { ...accion("eliminar", <Trash2 aria-hidden="true" />), destructiva: true };
    const acciones: Accion[] = r.terminada
      ? [eliminar]
      : [
          accion("editar", <Pencil aria-hidden="true" />),
          r.pausada
            ? accion("reanudar", <Play aria-hidden="true" />)
            : accion("pausar", <Pause aria-hidden="true" />),
          eliminar,
        ];
    return (
      <MenuAcciones
        titulo={r.titulo}
        etiqueta={t("comun.acciones", { nombre: r.titulo })}
        acciones={acciones}
      />
    );
  };
  const nombre = (r: Regla) => (
    <span className="flex min-w-0 items-center gap-sm">
      <IconoCategoria icono={r.categoriaIcono} color={r.categoriaColor} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-title">{r.titulo}</span>
        <span className="truncate text-body-sm text-muted-foreground">{detalle(r)}</span>
      </span>
    </span>
  );

  if (esComputador) {
    return (
      <div className="overflow-hidden rounded-card border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("periodicos.columnas.regla")}</TableHead>
              <TableHead>{t("periodicos.columnas.frecuencia")}</TableHead>
              <TableHead>{t("periodicos.columnas.proximo")}</TableHead>
              <TableHead className="text-right">{t("periodicos.columnas.valor")}</TableHead>
              <TableHead>{t("periodicos.columnas.estado")}</TableHead>
              <TableHead className="w-touch">
                <span className="sr-only">{t("periodicos.columnas.acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reglas.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{nombre(r)}</TableCell>
                <TableCell>{frecuencia(r)}</TableCell>
                <TableCell>{proximo(r)}</TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {formatearPesos(r.valor)}
                </TableCell>
                <TableCell>{insignia(r)}</TableCell>
                <TableCell>{menu(r)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
      {reglas.map((r) => (
        <li key={r.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
          <div className="flex items-center gap-sm">
            <div className="min-w-0 flex-1">{nombre(r)}</div>
            {insignia(r)}
            {menu(r)}
          </div>
          <p className="text-body-sm text-muted-foreground">{frecuencia(r)}</p>
          <p className="flex flex-wrap items-baseline justify-between gap-sm">
            <span className="text-body-sm text-muted-foreground">
              {t("periodicos.proximo", { fecha: proximo(r) })}
            </span>
            <span className="font-mono text-body-md tabular-nums">{formatearPesos(r.valor)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
