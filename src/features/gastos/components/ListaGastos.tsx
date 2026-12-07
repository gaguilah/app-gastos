import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Pencil,
  SkipForward,
  Trash2,
  Undo2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { Gasto, Orden } from "@/datos/gastos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";
import { agruparPorDia, detalleGasto } from "@/dominio/gastos";
import { useEsComputador } from "@/lib/useEsComputador";
import { bloqueoEdicion } from "../textos";

export type AccionGasto =
  | "detalle"
  | "editar"
  | "duplicar"
  | "eliminar"
  | "confirmar"
  | "ajustar"
  | "omitir"
  | "ver_modulo"
  | "deshacer_cuota"
  | "eliminar_abono";

/** Un gasto de un préstamo, una cuota o un abono solo se cambia en su módulo (Etapa 9, S8 y S14). */
const moduloDe = (g: Gasto) => (g.prestamoId ? "prestamo" : g.deudaId ? "deuda" : null);

type Props = {
  gastos: Gasto[];
  hoy: string;
  alElegir: (accion: AccionGasto, gasto: Gasto) => void;
  /** Solo en computador: la tabla se ordena por fecha o por valor (S9). Sin `alOrdenar`, no. */
  orden?: Orden;
  alOrdenar?: (orden: Orden) => void;
};

/**
 * Tabla ordenable en computador; tarjetas agrupadas por día con su total en móvil y tablet
 * (DESIGN.md §3). Cada fila: ícono de la categoría, título, «lugar · origen · canal» y valor.
 */
export function ListaGastos({ gastos, hoy, alElegir, orden = "fecha", alOrdenar }: Props) {
  const { t, i18n } = useTranslation();
  const esComputador = useEsComputador();
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };
  const categoria = (g: Gasto) =>
    g.subcategoriaNombre ? `${g.categoriaNombre} › ${g.subcategoriaNombre}` : g.categoriaNombre;

  // Un pendiente no se edita ni se duplica: se confirma, se ajusta o se omite (Etapa 8, S10, S11).
  const accionesPendiente = (g: Gasto): Accion[] => [
    {
      clave: "confirmar",
      etiqueta: t("periodicos.pendientes.confirmar"),
      icono: <Check aria-hidden="true" />,
      alElegir: () => alElegir("confirmar", g),
    },
    {
      clave: "ajustar",
      etiqueta: t("periodicos.pendientes.ajustar"),
      icono: <Pencil aria-hidden="true" />,
      alElegir: () => alElegir("ajustar", g),
    },
    {
      clave: "omitir",
      etiqueta: t("periodicos.pendientes.omitir"),
      icono: <SkipForward aria-hidden="true" />,
      alElegir: () => alElegir("omitir", g),
    },
  ];

  // Una cuota pendiente se confirma o se ajusta, pero no se omite: se debe (Etapa 9, S14).
  const accionesModulo = (g: Gasto, modulo: "prestamo" | "deuda"): Accion[] =>
    g.estado === "pendiente"
      ? accionesPendiente(g).filter((a) => a.clave !== "omitir")
      : [
          ...(modulo === "deuda"
            ? [
                {
                  clave: "detalle",
                  etiqueta: t("gastos.acciones.detalle"),
                  icono: <Eye aria-hidden="true" />,
                  alElegir: () => alElegir("detalle", g),
                },
              ]
            : []),
          {
            clave: "ver_modulo",
            etiqueta: t(`gastos.acciones.ver_${modulo}`),
            icono: <ExternalLink aria-hidden="true" />,
            alElegir: () => alElegir("ver_modulo", g),
          },
          // Una cuota pagada se deshace y un abono se elimina desde aquí también (S27, S28).
          ...(modulo === "deuda"
            ? [
                g.cuotaNumero
                  ? {
                      clave: "deshacer_cuota",
                      etiqueta: t("gastos.acciones.deshacer_cuota"),
                      icono: <Undo2 aria-hidden="true" />,
                      alElegir: () => alElegir("deshacer_cuota", g),
                      destructiva: true,
                    }
                  : {
                      clave: "eliminar_abono",
                      etiqueta: t("gastos.acciones.eliminar_abono"),
                      icono: <Trash2 aria-hidden="true" />,
                      alElegir: () => alElegir("eliminar_abono", g),
                      destructiva: true,
                    },
              ]
            : []),
        ];

  const menu = (g: Gasto) => {
    const bloqueo = bloqueoEdicion(g);
    const modulo = moduloDe(g);
    const acciones: Accion[] = modulo
      ? accionesModulo(g, modulo)
      : g.estado === "pendiente"
        ? accionesPendiente(g)
        : [
            {
              clave: "detalle",
              etiqueta: t("gastos.acciones.detalle"),
              icono: <Eye aria-hidden="true" />,
              alElegir: () => alElegir("detalle", g),
            },
            {
              clave: "editar",
              etiqueta: t("gastos.acciones.editar"),
              icono: <Pencil aria-hidden="true" />,
              alElegir: () => alElegir("editar", g),
              deshabilitada: bloqueo ? t(bloqueo) : undefined,
            },
            {
              clave: "duplicar",
              etiqueta: t("gastos.acciones.duplicar"),
              icono: <Copy aria-hidden="true" />,
              alElegir: () => alElegir("duplicar", g),
              deshabilitada: bloqueo ? t(bloqueo) : undefined,
            },
            {
              clave: "eliminar",
              etiqueta: t("gastos.acciones.eliminar"),
              icono: <Trash2 aria-hidden="true" />,
              alElegir: () => alElegir("eliminar", g),
              destructiva: true,
              deshabilitada: g.deOtroModulo ? t("gastos.bloqueo.otroModulo") : undefined,
            },
          ];
    return (
      <MenuAcciones
        titulo={g.titulo}
        etiqueta={t("comun.acciones", { nombre: g.titulo })}
        acciones={acciones}
      />
    );
  };
  const titulo = (g: Gasto) => (
    <span className="flex flex-wrap items-center gap-sm">
      <span className="text-title">{g.titulo}</span>
      {g.esAjuste && <Badge>{t("gastos.ajuste")}</Badge>}
      {g.prestamoId && <Badge>{t("gastos.insignia.prestamo")}</Badge>}
      {g.estado === "pendiente" && (
        <Badge variant="pending">{t("periodicos.pendientes.pendiente")}</Badge>
      )}
    </span>
  );
  /** «Cuota 9 de 24 · Banco de Bogotá» delante del origen (Etapa 9, S14). */
  const cuota = (g: Gasto) =>
    g.cuotaNumero && g.numCuotas
      ? `${t("deudas.cuota", { n: g.cuotaNumero, total: g.numCuotas })}${g.entidadNombre ? ` · ${g.entidadNombre}` : ""}`
      : null;
  const valor = (g: Gasto) => (
    <span className="font-mono tabular-nums">{formatearPesos(g.valor)}</span>
  );

  if (esComputador) {
    const ordenar = (campo: "fecha" | "valor") => {
      if (!alOrdenar) return t(`gastos.columnas.${campo}`);
      const activo = orden === campo || orden === `${campo}_asc`;
      const Icono = !activo ? ArrowUpDown : orden === campo ? ArrowDown : ArrowUp;
      return (
        <Button
          variant="ghost"
          className="-mx-sm text-label-tag text-muted-foreground uppercase"
          aria-label={t(`gastos.ordenar.${campo}`)}
          aria-pressed={activo}
          onClick={() => alOrdenar(orden === campo ? `${campo}_asc` : campo)}
        >
          {t(`gastos.columnas.${campo}`)}
          <Icono aria-hidden="true" />
        </Button>
      );
    };
    return (
      <div className="overflow-x-auto rounded-card border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead
                aria-sort={alOrdenar && orden.startsWith("fecha") ? sentido(orden) : undefined}
              >
                {ordenar("fecha")}
              </TableHead>
              <TableHead>{t("gastos.columnas.gasto")}</TableHead>
              <TableHead>{t("gastos.columnas.categoria")}</TableHead>
              <TableHead>{t("gastos.columnas.origen")}</TableHead>
              <TableHead
                className="text-right"
                aria-sort={alOrdenar && orden.startsWith("valor") ? sentido(orden) : undefined}
              >
                {ordenar("valor")}
              </TableHead>
              <TableHead className="w-touch">
                <span className="sr-only">{t("gastos.columnas.acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gastos.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="text-muted-foreground">{fecha(g.fecha)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-sm">
                    <IconoCategoria icono={g.categoriaIcono} color={g.categoriaColor} />
                    <div className="flex flex-col">
                      {titulo(g)}
                      <span className="text-body-sm text-muted-foreground">
                        {cuota(g) ?? g.lugarNombre ?? t("gastos.sinLugar")}
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{categoria(g)}</TableCell>
                <TableCell>{detalleGasto({ ...g, lugarNombre: null })}</TableCell>
                <TableCell className="text-right">{valor(g)}</TableCell>
                <TableCell>{menu(g)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-lg">
      {agruparPorDia(gastos).map((dia) => (
        <section
          key={dia.fecha}
          aria-labelledby={`dia-${dia.fecha}`}
          className="flex flex-col gap-sm"
        >
          <header className="flex items-baseline justify-between px-xs">
            <h2 id={`dia-${dia.fecha}`} className="text-label-tag text-muted-foreground uppercase">
              {fecha(dia.fecha)}
            </h2>
            <span className="font-mono text-label-numeric text-muted-foreground tabular-nums">
              {formatearPesos(dia.total)}
            </span>
          </header>
          <ul className="flex flex-col overflow-hidden rounded-card border bg-card">
            {dia.gastos.map((g) => (
              <li key={g.id} className="flex items-center gap-sm border-t p-md first:border-t-0">
                <IconoCategoria icono={g.categoriaIcono} color={g.categoriaColor} />
                <div className="flex min-w-0 flex-1 flex-col gap-xs">
                  {titulo(g)}
                  <span className="truncate text-body-sm text-muted-foreground">
                    {[cuota(g), detalleGasto(g)].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {valor(g)}
                {menu(g)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const sentido = (orden: Orden) => (orden.endsWith("_asc") ? "ascending" : "descending");
