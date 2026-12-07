// Presentación de los reportes (Etapa 11): solo formato y divisiones; los totales vienen de SQL.

/** Eje de una gráfica: «$2,8 M», «$500 mil» (en inglés «$2.8M», «$500K»). DESIGN.md §4. */
// Sin `notation: "compact"`: cada navegador trae otro ICU y da «mil» o «k».
export function montoEje(valor: number, idioma: string) {
  const en = idioma === "en";
  const numero = (n: number) =>
    new Intl.NumberFormat(en ? "en-US" : "es-CO", { maximumFractionDigits: 1 }).format(n);
  const absoluto = Math.abs(valor);
  if (absoluto >= 1_000_000) return `$${numero(valor / 1_000_000)}${en ? "M" : " M"}`;
  if (absoluto >= 1_000) return `$${numero(Math.round(valor / 1_000))}${en ? "K" : " mil"}`;
  return `$${numero(valor)}`;
}

/** «Unos $X por día»: disponible entre los días que quedan, incluido hoy; nunca negativo. */
export function porDiaRestante(disponible: number, diasTotal: number, diaActual: number) {
  const quedan = diasTotal - diaActual + 1;
  if (disponible <= 0 || quedan <= 0) return 0;
  return Math.floor(disponible / quedan);
}

/** Promedio diario de lo usado en los días transcurridos. */
export function promedioDiario(usado: number, diaActual: number) {
  return diaActual > 0 ? Math.floor(usado / diaActual) : 0;
}

/** Variación porcentual con un decimal; null si no hay con qué comparar. */
export function variacion(actual: number, anterior: number) {
  if (anterior <= 0) return null;
  return Math.round(((actual - anterior) / anterior) * 1000) / 10;
}

/** Porcentaje entero de una parte en el total (0 si el total es 0). */
export function porcentaje(parte: number, total: number) {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

type Punto = { dia: number; usado: number };

/** Filas de la gráfica acumulada: un día por fila, con este período y el anterior. */
export function filasAcumulado(diasTotal: number, actual: Punto[], anterior: Punto[] | null) {
  const deActual = new Map(actual.map((p) => [p.dia, p.usado]));
  const deAnterior = new Map((anterior ?? []).map((p) => [p.dia, p.usado]));
  return Array.from({ length: diasTotal }, (_, i) => {
    const dia = i + 1;
    return { dia, actual: deActual.get(dia) ?? null, anterior: deAnterior.get(dia) ?? null };
  });
}

/** Nombre de un archivo exportado: `gastos-2026-12-01_2026-12-31.xlsx`. */
export function nombreArchivo(prefijo: string, inicio: string, fin: string, extension: string) {
  return `${prefijo}-${inicio}_${fin}.${extension}`;
}

export type Nivel = "normal" | "advertencia" | "superado";

/** Nivel del presupuesto para la insignia (3.2): advertencia desde el 70 %, superado pasado el 100 %. */
export function nivelPresupuesto(porcentajeUsado: number): Nivel {
  if (porcentajeUsado > 100) return "superado";
  return porcentajeUsado >= 70 ? "advertencia" : "normal";
}

/** Variante de la insignia para cada nivel. */
export const insigniaNivel = {
  normal: "ok",
  advertencia: "pending",
  superado: "superado",
} as const;

/** Un gasto tal como va al Excel (S10), con los nombres copiados en el gasto. */
export type GastoExcel = {
  fecha: string;
  titulo: string;
  categoria: string;
  subcategoria: string | null;
  lugar: string | null;
  origen: string | null;
  canal: string | null;
  valor: number;
  descripcion: string | null;
};

/** Valor de una celda: texto, número o vacío; la fecha va como `AAAA-MM-DD`. */
export type CeldaExcel = string | number | null;

/**
 * Filas del Excel (S10) en el orden recibido, en las columnas Fecha, Título, Categoría, Subcategoría,
 * Lugar, Origen, Canal, Valor y Descripción, y el total de la columna Valor.
 */
export function filasExcel(gastos: GastoExcel[]): { filas: CeldaExcel[][]; total: number } {
  return {
    filas: gastos.map((g) => [
      g.fecha,
      g.titulo,
      g.categoria,
      g.subcategoria,
      g.lugar,
      g.origen,
      g.canal,
      g.valor,
      g.descripcion,
    ]),
    total: gastos.reduce((suma, g) => suma + g.valor, 0),
  };
}

/** Columnas del Excel, en orden; la de Valor lleva formato COP. */
export const columnasExcel = [
  "fecha",
  "titulo",
  "categoria",
  "subcategoria",
  "lugar",
  "origen",
  "canal",
  "valor",
  "descripcion",
] as const;
