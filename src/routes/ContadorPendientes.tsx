import { useTranslation } from "react-i18next";
import { useNumeroCuotasPendientes } from "@/datos/deudas";
import { useNumeroPendientes } from "@/datos/periodicos";
import { cn } from "@/lib/utils";

type Props = {
  /** Solo los de ese módulo; sin él, la suma de los dos (el botón «Más» del móvil). */
  modulo?: "/periodicos" | "/deudas";
  className?: string;
};

/**
 * Número por confirmar junto a «Periódicos» (gastos de reglas, Etapa 8 S14), «Deudas» (cuotas,
 * Etapa 9 S14) o «Más» (los dos). Sin pendientes, nada.
 */
export function ContadorPendientes({ modulo, className }: Props) {
  const { t } = useTranslation();
  const periodicos = useNumeroPendientes();
  const cuotas = useNumeroCuotasPendientes();
  const numero =
    modulo === "/periodicos" ? periodicos : modulo === "/deudas" ? cuotas : periodicos + cuotas;
  if (!numero) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-lg items-center justify-center rounded-chip bg-warning-soft px-xs font-mono text-label-tag text-warning-ink tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true">{numero}</span>
      <span className="sr-only">
        {t(modulo === "/deudas" ? "deudas.porConfirmar" : "periodicos.porConfirmar", {
          count: numero,
        })}
      </span>
    </span>
  );
}
