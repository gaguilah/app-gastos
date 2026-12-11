import { filasExcel, type GastoExcel } from "@/dominio/reportes";

/** Ancho de cada columna del Excel, en caracteres (columnasExcel). */
const anchos = [12, 28, 20, 20, 20, 16, 16, 14, 32];
const indiceValor = 7;
const formatoPesos = '"$"#,##0';

/**
 * Descarga los gastos como `.xlsx` (Etapa 11, S10): encabezados en el idioma de la app, fecha como
 * fecha de Excel, valor entero con formato COP y una fila final con el total. La librería se carga
 * solo al exportar.
 */
export async function descargarExcel(opciones: {
  gastos: GastoExcel[];
  encabezados: string[];
  etiquetaTotal: string;
  formatoFecha: string;
  nombre: string;
}) {
  const { default: escribir } = await import("write-excel-file/browser");
  const { filas, total } = filasExcel(opciones.gastos);
  const negrita = "bold" as const;
  const datos = [
    opciones.encabezados.map((value) => ({ value, fontWeight: negrita })),
    ...filas.map((fila) =>
      fila.map((celda, i) => {
        if (i === 0 && typeof celda === "string") {
          // Medianoche UTC: la librería convierte a fecha de Excel sin zona horaria.
          return { value: new Date(`${celda}T00:00:00Z`), format: opciones.formatoFecha };
        }
        if (i === indiceValor && typeof celda === "number") {
          return { value: celda, format: formatoPesos };
        }
        return celda;
      }),
    ),
    anchos.map((_, i) =>
      i === 0
        ? { value: opciones.etiquetaTotal, fontWeight: negrita }
        : i === indiceValor
          ? { value: total, format: formatoPesos, fontWeight: negrita }
          : null,
    ),
  ];
  await escribir(
    datos,
    { columns: anchos.map((width) => ({ width })), stickyRowsCount: 1 },
    { worker: false },
  ).toFile(opciones.nombre);
}
