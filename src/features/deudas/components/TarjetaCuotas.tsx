import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CuotaPendiente } from "@/datos/deudas";
import { formatearPesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";

type Props = {
  cuotas: CuotaPendiente[];
  hoy: string;
  alConfirmar: (cuota: CuotaPendiente) => void;
};

/**
 * Cuotas por confirmar, de la más antigua a la más nueva (S14), con la misma forma que los
 * pendientes de Periódicos. Sin «Omitir»: una cuota se debe.
 */
export function TarjetaCuotas({ cuotas, hoy, alConfirmar }: Props) {
  const { t, i18n } = useTranslation();
  const fecha = (dia: string) => {
    const f = fechaCorta(dia, hoy, i18n.language);
    return "clave" in f ? t(f.clave) : f.texto;
  };

  return (
    <section
      aria-labelledby="titulo-cuotas-pendientes"
      className="flex flex-col gap-sm rounded-card border bg-warning-soft p-md"
    >
      <h2 id="titulo-cuotas-pendientes" className="text-title">
        {t("deudas.pendientes.titulo")}
      </h2>
      <ul className="grid grid-cols-1 gap-sm md:grid-cols-2">
        {cuotas.map((c) => (
          <li key={c.id} className="flex min-w-0 flex-col gap-sm rounded-card border bg-card p-md">
            <div className="flex items-center gap-sm">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-title">{c.titulo}</span>
                <span className="truncate text-body-sm text-muted-foreground">
                  {[t("deudas.cuota", { n: c.numero, total: c.numCuotas }), c.personaNombre].join(
                    " · ",
                  )}
                </span>
              </span>
              <Badge variant="pending">{t("deudas.estado.por_confirmar")}</Badge>
            </div>
            <p className="flex flex-wrap items-baseline justify-between gap-x-sm gap-y-xs">
              <span className="text-body-sm whitespace-nowrap text-muted-foreground">
                {fecha(c.fecha)}
              </span>
              <span className="font-mono text-body-md whitespace-nowrap tabular-nums">
                {formatearPesos(c.valor)}
              </span>
            </p>
            <Button variant="secondary" onClick={() => alConfirmar(c)}>
              <Check aria-hidden="true" />
              {t("deudas.acciones.confirmar")}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-body-sm text-muted-foreground">{t("deudas.pendientes.nota")}</p>
    </section>
  );
}
