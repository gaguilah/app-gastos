import { useId, useState } from "react";
import { FileText, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Reporte } from "@/datos/reportes";
import { fechaLarga } from "@/dominio/fechas";
import { nombreArchivo } from "@/dominio/reportes";

type Props = { reporte: Reporte; hoy: string };

/** «Exportar a PDF» de Reportes (Etapa 11, S11): deshabilitado con su motivo si no hay nada usado. */
export function BotonPdf({ reporte: r, hoy }: Props) {
  const { t, i18n } = useTranslation();
  const idMotivo = useId();
  const [generando, setGenerando] = useState(false);
  const sinDatos = r.usado === 0;

  const exportar = async () => {
    setGenerando(true);
    try {
      const { crearPdf } = await import("@/lib/pdf");
      const doc = await crearPdf({
        reporte: r,
        t: (clave, opciones) => t(clave, opciones ?? {}),
        idioma: i18n.language,
        generado: fechaLarga(hoy, i18n.language),
        grafica: document.querySelector<SVGSVGElement>(
          '[aria-labelledby="titulo-acumulado"] svg.recharts-surface',
        ),
        otras: r.otras ? t("reportes.otras", { count: r.otras.cantidad }) : null,
      });
      doc.save(nombreArchivo("reporte", r.periodo.inicio, r.periodo.fin, "pdf"));
    } catch {
      toast.error(t("exportar.error"));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="flex flex-col gap-xs">
      <Button
        variant="secondary"
        disabled={sinDatos || generando}
        aria-describedby={sinDatos ? idMotivo : undefined}
        onClick={() => void exportar()}
      >
        {generando ? (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        ) : (
          <FileText aria-hidden="true" />
        )}
        {generando ? t("exportar.generando") : t("exportar.pdf")}
      </Button>
      {sinDatos && (
        <p id={idMotivo} className="text-body-sm text-muted-foreground">
          {t("exportar.sinDatos")}
        </p>
      )}
    </div>
  );
}
