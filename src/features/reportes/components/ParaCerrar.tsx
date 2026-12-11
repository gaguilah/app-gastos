import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import type { Reporte } from "@/datos/reportes";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";

type Props = { datos: NonNullable<Reporte["paraCerrar"]>; hoy: string };

/**
 * «Para cerrar el período» (S7): préstamos por cobrar y cuotas pendientes. Filas de una sola
 * forma, como los detalles de préstamos y deudas: texto a la izquierda, valor y estado a la derecha.
 */
export function ParaCerrar({ datos, hoy }: Props) {
  const { t, i18n } = useTranslation();
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };
  const total = (filas: { valor: number }[]) => filas.reduce((s, f) => s + f.valor, 0);
  const prestamos = datos.prestamos.map((p) => ({ ...p, valor: p.saldo }));
  const grupos = [
    {
      clave: "prestamos",
      filas: prestamos.map((p) => ({
        clave: `${p.persona}-${p.fechaAcordada}-${p.saldo}`,
        titulo: p.persona,
        detalle: [
          p.fechaAcordada
            ? t("reportes.cerrar.acordado", { fecha: fecha(p.fechaAcordada) })
            : t("reportes.cerrar.sinFecha"),
          ...(p.cobrado > 0
            ? [t("reportes.cerrar.pago", { valor: formatearPesos(p.cobrado) })]
            : []),
        ].join(" · "),
        valor: p.saldo,
        estado: t(`reportes.cerrar.estado.${p.estado}`),
      })),
      total: total(prestamos),
    },
    {
      clave: "cuotas",
      filas: datos.cuotas.map((c) => ({
        clave: `${c.titulo}-${c.numero}`,
        titulo: c.titulo,
        detalle: t("reportes.cerrar.cuota", { n: c.numero, total: c.de, fecha: fecha(c.fecha) }),
        valor: c.valor,
        estado: t("reportes.cerrar.porConfirmar"),
      })),
      total: total(datos.cuotas),
    },
  ].filter((g) => g.filas.length > 0);

  if (grupos.length === 0)
    return <p className="text-body-md text-muted-foreground">{t("reportes.cerrar.nada")}</p>;

  return (
    <div className="grid grid-cols-1 gap-lg md:grid-cols-2">
      {grupos.map((g) => (
        <section
          key={g.clave}
          aria-labelledby={`titulo-cerrar-${g.clave}`}
          className="flex min-w-0 flex-col gap-sm"
        >
          <header className="flex items-baseline justify-between gap-sm">
            <h3 id={`titulo-cerrar-${g.clave}`} className="text-body-md font-semibold">
              {t(`reportes.cerrar.${g.clave}`)}
            </h3>
            <span className="font-mono text-body-md font-semibold tabular-nums">
              {formatearPesos(g.total)}
            </span>
          </header>
          <ul className="flex flex-col divide-y">
            {g.filas.map((f) => (
              <li key={f.clave} className="flex items-center gap-sm py-sm">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-md">{f.titulo}</span>
                  <span className="truncate text-body-sm text-muted-foreground">{f.detalle}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-xs">
                  <span className="font-mono text-body-md tabular-nums">
                    {formatearPesos(f.valor)}
                  </span>
                  <Badge variant="pending">{f.estado}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
