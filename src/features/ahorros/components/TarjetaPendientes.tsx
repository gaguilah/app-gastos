import { Check, Pencil, SkipForward } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AvisoError } from "@/components/shared/AvisoError";
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import { MenuAcciones } from "@/components/shared/MenuAcciones";
import { useConfirmarAporte, type Pendiente } from "@/datos/ahorros";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";

type Props = {
  pendientes: Pendiente[];
  hoy: string;
  alAjustar: (p: Pendiente) => void;
  alOmitir: (p: Pendiente) => void;
};

/** Aportes periódicos generados que esperan confirmación (3.15). */
export function TarjetaPendientes({ pendientes, hoy, alAjustar, alOmitir }: Props) {
  const { t, i18n } = useTranslation();
  const confirmar = useConfirmarAporte();
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };

  return (
    <section
      aria-labelledby="titulo-aportes-pendientes"
      className="flex flex-col gap-sm rounded-card border bg-warning-soft p-md"
    >
      <h2 id="titulo-aportes-pendientes" className="text-title">
        {t("ahorros.pendientes.titulo")}
      </h2>
      {/* Misma forma que los pendientes de Gastos periódicos: ícono, nombre, insignia y menú
          arriba; fecha y valor debajo; Confirmar al pie (pedido de Giovanni, Etapa 9A). */}
      <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
        {pendientes.map((p) => (
          <li key={p.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
            <div className="flex items-center gap-sm">
              <span className="flex min-w-0 flex-1 items-center gap-sm">
                <IconoCategoria
                  icono={p.metaIcono}
                  color={null}
                  className="bg-accent text-accent-foreground"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-title">
                    {t("ahorros.pendientes.aporteA", { nombre: p.metaNombre })}
                  </span>
                  {p.origenNombre && (
                    <span className="truncate text-body-sm text-muted-foreground">
                      {t("ahorros.pendientes.desde", { origen: p.origenNombre })}
                    </span>
                  )}
                </span>
              </span>
              <Badge variant="pending">{t("ahorros.pendientes.pendiente")}</Badge>
              <MenuAcciones
                titulo={t("ahorros.pendientes.aporteA", { nombre: p.metaNombre })}
                etiqueta={t("ahorros.pendientes.acciones", { nombre: p.metaNombre })}
                acciones={[
                  {
                    clave: "ajustar",
                    etiqueta: t("ahorros.pendientes.ajustar"),
                    icono: <Pencil aria-hidden="true" />,
                    alElegir: () => alAjustar(p),
                  },
                  {
                    clave: "omitir",
                    etiqueta: t("ahorros.pendientes.omitir"),
                    icono: <SkipForward aria-hidden="true" />,
                    alElegir: () => alOmitir(p),
                  },
                ]}
              />
            </div>
            <p className="flex flex-wrap items-baseline justify-between gap-sm">
              <span className="text-body-sm text-muted-foreground">{fecha(p.fecha)}</span>
              <span className="font-mono text-body-md tabular-nums">{formatearPesos(p.valor)}</span>
            </p>
            <Button
              variant="secondary"
              disabled={confirmar.isPending}
              // Desde un medio directo se pregunta si afecta el presupuesto (Etapa 9A, S5).
              onClick={() =>
                p.desdeMedio
                  ? alAjustar(p)
                  : confirmar.mutate(
                      { id: p.id },
                      { onSuccess: () => toast.success(t("ahorros.avisos.confirmado")) },
                    )
              }
            >
              <Check aria-hidden="true" />
              {t("ahorros.pendientes.confirmar")}
            </Button>
          </li>
        ))}
      </ul>
      <AvisoError error={confirmar.error} />
    </section>
  );
}
