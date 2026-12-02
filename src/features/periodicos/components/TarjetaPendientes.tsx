import { Check, Pencil, SkipForward } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconoCategoria } from "@/components/shared/IconoCategoria";
import { MenuAcciones } from "@/components/shared/MenuAcciones";
import { useConfirmarRapido, type DatosPendiente } from "@/components/shared/pendiente";
import type { Pendiente } from "@/datos/periodicos";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";

type Props = {
  pendientes: Pendiente[];
  hoy: string;
  alAjustar: (p: DatosPendiente) => void;
  alOmitir: (p: DatosPendiente) => void;
};

const comoDatosPendiente = (p: Pendiente): DatosPendiente => ({
  id: p.id,
  titulo: p.titulo,
  fecha: p.fecha,
  valor: p.valor,
  frecuencia: p.frecuencia,
  origenNombre: p.origenNombre,
  valorRegla: p.valorRegla,
});

/** Pendientes de confirmar, del más antiguo al más nuevo (S7, S8, S9, S15). */
export function TarjetaPendientes({ pendientes, hoy, alAjustar, alOmitir }: Props) {
  const { t, i18n } = useTranslation();
  const { confirmar, pendiente: confirmando } = useConfirmarRapido();
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };

  return (
    <section
      aria-labelledby="titulo-pendientes"
      className="flex flex-col gap-sm rounded-card border bg-warning-soft p-md"
    >
      <h2 id="titulo-pendientes" className="text-title">
        {t("periodicos.pendientes.titulo")}
      </h2>
      {/* Misma forma que las tarjetas de reglas: nombre, insignia y menú arriba; fecha y valor
          debajo; Confirmar al pie. */}
      <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
        {pendientes.map((p) => (
          <li key={p.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
            <div className="flex items-center gap-sm">
              <span className="flex min-w-0 flex-1 items-center gap-sm">
                <IconoCategoria icono={p.categoriaIcono} color={p.categoriaColor} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-title">{p.titulo}</span>
                  <span className="truncate text-body-sm text-muted-foreground">
                    {[p.lugarNombre, p.origenNombre, p.canalNombre].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </span>
              <Badge variant="pending">{t("periodicos.pendientes.pendiente")}</Badge>
              <MenuAcciones
                titulo={p.titulo}
                etiqueta={t("comun.acciones", { nombre: p.titulo })}
                acciones={[
                  {
                    clave: "ajustar",
                    etiqueta: t("periodicos.pendientes.ajustar"),
                    icono: <Pencil aria-hidden="true" />,
                    alElegir: () => alAjustar(comoDatosPendiente(p)),
                  },
                  {
                    clave: "omitir",
                    etiqueta: t("periodicos.pendientes.omitir"),
                    icono: <SkipForward aria-hidden="true" />,
                    alElegir: () => alOmitir(comoDatosPendiente(p)),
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
              disabled={confirmando}
              onClick={() => confirmar(comoDatosPendiente(p))}
            >
              <Check aria-hidden="true" />
              {t("periodicos.pendientes.confirmar")}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-body-sm text-muted-foreground">{t("periodicos.pendientes.nota")}</p>
    </section>
  );
}
