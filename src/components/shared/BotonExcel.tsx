import { useId, useState } from "react";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { columnasExcel, nombreArchivo, type GastoExcel } from "@/dominio/reportes";
import { cn } from "@/lib/utils";

type Props = {
  /** Gastos a exportar y el rango que da nombre al archivo; se piden al tocar el botón. */
  obtener: () => Promise<{ gastos: GastoExcel[]; desde: string; hasta: string }>;
  /** Sin gastos el botón queda deshabilitado y muestra el motivo (S10). */
  sinGastos: boolean;
  className?: string;
};

/** «Exportar a Excel» de Gastos y Reportes (Etapa 11, S10). */
export function BotonExcel({ obtener, sinGastos, className }: Props) {
  const { t } = useTranslation();
  const idMotivo = useId();
  const [generando, setGenerando] = useState(false);

  const exportar = async () => {
    setGenerando(true);
    try {
      const { gastos, desde, hasta } = await obtener();
      const { descargarExcel } = await import("@/lib/excel");
      await descargarExcel({
        gastos,
        encabezados: columnasExcel.map((c) => t(`exportar.columnas.${c}`)),
        etiquetaTotal: t("exportar.total"),
        formatoFecha: t("exportar.formatoFecha"),
        nombre: nombreArchivo("gastos", desde, hasta, "xlsx"),
      });
    } catch {
      toast.error(t("exportar.error"));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-xs", className)}>
      <Button
        variant="secondary"
        disabled={sinGastos || generando}
        aria-describedby={sinGastos ? idMotivo : undefined}
        onClick={() => void exportar()}
      >
        {generando ? (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        ) : (
          <FileSpreadsheet aria-hidden="true" />
        )}
        {generando ? t("exportar.generando") : t("exportar.excel")}
      </Button>
      {sinGastos && (
        <p id={idMotivo} className="text-body-sm text-muted-foreground">
          {t("exportar.sinGastos")}
        </p>
      )}
    </div>
  );
}
