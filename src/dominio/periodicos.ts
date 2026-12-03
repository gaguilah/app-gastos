// Presentación de las reglas de gastos periódicos (3.6). Las fechas de la serie las calcula SQL
// (fecha_serie); aquí solo se describe la regla y se traduce entre el formulario y la regla.

export const frecuencias = [
  "diaria",
  "semanal",
  "quincenal",
  "mensual",
  "bimestral",
  "trimestral",
  "anual",
  "cada_n_dias",
  "cada_n_semanas",
  "cada_n_meses",
] as const;
export type Frecuencia = (typeof frecuencias)[number];

/** Opciones del formulario (S2): las «cada N» van juntas en «Personalizada». */
export const opcionesFrecuencia = [
  "diaria",
  "semanal",
  "quincenal",
  "mensual",
  "bimestral",
  "trimestral",
  "anual",
  "personalizada",
] as const;
export type OpcionFrecuencia = (typeof opcionesFrecuencia)[number];
export const unidadesIntervalo = ["dias", "semanas", "meses"] as const;
export type UnidadIntervalo = (typeof unidadesIntervalo)[number];

export const frecuenciaDe = (opcion: OpcionFrecuencia, unidad: UnidadIntervalo): Frecuencia =>
  opcion === "personalizada" ? `cada_n_${unidad}` : opcion;

export function opcionDe(frecuencia: Frecuencia): {
  opcion: OpcionFrecuencia;
  unidad: UnidadIntervalo;
} {
  if (frecuencia.startsWith("cada_n_"))
    return { opcion: "personalizada", unidad: frecuencia.slice(7) as UnidadIntervalo };
  return { opcion: frecuencia as OpcionFrecuencia, unidad: "meses" };
}

/** Frecuencias que repiten un día del mes (S2); las demás siguen la fecha de inicio. */
export const usaDiaDelMes = (f: Frecuencia) =>
  f === "quincenal" ||
  f === "mensual" ||
  f === "bimestral" ||
  f === "trimestral" ||
  f === "cada_n_meses";

/** Días de la quincena: D y D+15, o D−15 y D si D+15 pasa de 31 (3.6). */
export const diasQuincena = (dia: number): [number, number] =>
  dia + 15 <= 31 ? [dia, dia + 15] : [dia - 15, dia];

const comoUtc = (dia: string) => new Date(`${dia}T00:00:00Z`);
const local = (idioma: string) => (idioma === "en" ? "en-US" : "es-CO");

export type Serie = {
  frecuencia: Frecuencia;
  intervalo: number;
  dia: number | null;
  fechaInicio: string;
};

/**
 * Texto de la frecuencia: «Mensual, día 1», «Semanal, lunes», «Anual, 3 de marzo». Devuelve la
 * clave de i18n (periodicos.serie.*) y sus valores; el día del mes por defecto es el del inicio.
 */
export function descripcionSerie(
  s: Serie,
  idioma: string,
): { clave: string; valores: Record<string, string | number> } {
  const inicio = comoUtc(s.fechaInicio);
  const dia = s.dia ?? inicio.getUTCDate();
  const diaSemana = new Intl.DateTimeFormat(local(idioma), {
    weekday: "long",
    timeZone: "UTC",
  }).format(inicio);
  const clave = `periodicos.serie.${s.frecuencia}`;
  switch (s.frecuencia) {
    case "semanal":
      return { clave, valores: { diaSemana } };
    case "cada_n_semanas":
      return { clave, valores: { count: s.intervalo, diaSemana } };
    case "cada_n_dias":
      return { clave, valores: { count: s.intervalo } };
    case "cada_n_meses":
      return { clave, valores: { count: s.intervalo, dia } };
    case "quincenal": {
      const [a, b] = diasQuincena(dia);
      return { clave, valores: { a, b } };
    }
    case "mensual":
    case "bimestral":
    case "trimestral":
      return { clave, valores: { dia } };
    case "anual": {
      const fecha = new Intl.DateTimeFormat(local(idioma), {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(inicio);
      return { clave, valores: { fecha } };
    }
    default:
      return { clave, valores: {} };
  }
}
