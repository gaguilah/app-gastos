import { useTranslation } from "react-i18next";
import { useNumeroPendientes } from "@/datos/periodicos";
import { cn } from "@/lib/utils";

/** Número de pendientes por confirmar junto a «Periódicos» o «Más» (S14). Sin pendientes, nada. */
export function ContadorPendientes({ className }: { className?: string }) {
  const { t } = useTranslation();
  const numero = useNumeroPendientes();
  if (!numero) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-lg items-center justify-center rounded-chip bg-warning-soft px-xs font-mono text-label-tag text-warning-ink tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true">{numero}</span>
      <span className="sr-only">{t("periodicos.porConfirmar", { count: numero })}</span>
    </span>
  );
}
