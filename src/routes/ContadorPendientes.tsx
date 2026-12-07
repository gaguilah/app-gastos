import { useTranslation } from "react-i18next";
import { useNumeroAportesPendientes } from "@/datos/ahorros";
import { useNumeroCuotasPendientes } from "@/datos/deudas";
import { useNumeroPendientes } from "@/datos/periodicos";
import { cn } from "@/lib/utils";
import type { ModuloConPendientes } from "./modulosPendientes";

const textoSr: Record<ModuloConPendientes, string> = {
  "/periodicos": "periodicos.porConfirmar",
  "/deudas": "deudas.porConfirmar",
  "/ahorros": "ahorros.aportesPorConfirmar",
};

type Props = {
  /** Solo los de ese módulo; sin él, la suma de todos (el botón «Más» del móvil). */
  modulo?: ModuloConPendientes;
  className?: string;
};

/**
 * Número por confirmar junto a «Periódicos» (gastos de reglas, Etapa 8 S14), «Deudas» (cuotas,
 * Etapa 9 S14), «Ahorros» (aportes, Etapa 9A) o «Más» (todos). Sin pendientes, nada.
 */
export function ContadorPendientes({ modulo, className }: Props) {
  const { t } = useTranslation();
  const periodicos = useNumeroPendientes();
  const cuotas = useNumeroCuotasPendientes();
  const aportes = useNumeroAportesPendientes();
  const porModulo = { "/periodicos": periodicos, "/deudas": cuotas, "/ahorros": aportes };
  const numero = modulo ? porModulo[modulo] : periodicos + cuotas + aportes;
  if (!numero) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-lg items-center justify-center rounded-chip bg-warning-soft px-xs font-mono text-label-tag text-warning-ink tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true">{numero}</span>
      <span className="sr-only">{t(textoSr[modulo ?? "/periodicos"], { count: numero })}</span>
    </span>
  );
}
