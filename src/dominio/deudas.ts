// Presentación de las deudas (3.8), sin intereses. El plan real lo calcula SQL
// (generar_plan_cuotas, replanificar_cuotas); aquí solo se sugiere el valor de la cuota y se
// muestra cómo quedaría un abono antes de guardarlo («la última cuota pasaría a oct 2027»).

/** Valor de cuota por defecto: total ÷ cuotas hacia abajo; la última lleva la diferencia (S11). */
export function valorCuotaSugerido(total: number, cuotas: number): number | null {
  if (!(total > 0) || !(cuotas > 0)) return null;
  return Math.floor(total / cuotas);
}

/** Mismo día del mes, n meses después; el 31 cae en el último día de los meses cortos. */
function sumarMeses(fecha: string, meses: number): string {
  const [a = 0, m = 1, d = 1] = fecha.split("-").map(Number);
  const indice = a * 12 + (m - 1) + meses;
  const anio = Math.floor(indice / 12);
  const mes = (indice % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export type ProyeccionAbono = {
  saldo: number;
  cuotas: number;
  valorCuota: number;
  /** Fecha estimada de la última cuota (AAAA-MM-DD); nula si el abono salda la deuda. */
  ultimaCuota: string | null;
};

/** Cómo queda la deuda tras un abono que reduce el plazo o la cuota (S16, S17). */
export function proyectarAbono(d: {
  saldo: number;
  valorCuota: number;
  restantes: number;
  proximaCuota: string | null;
  abono: number;
  modo: "plazo" | "cuota";
}): ProyeccionAbono {
  const saldo = Math.max(d.saldo - d.abono, 0);
  if (saldo === 0 || !d.proximaCuota) return { saldo, cuotas: 0, valorCuota: 0, ultimaCuota: null };
  let cuotas: number;
  let valorCuota: number;
  if (d.modo === "plazo") {
    valorCuota = Math.min(d.valorCuota, saldo);
    // Como replanificar_cuotas: un sobrante menor que el número de cuotas es redondeo y va en la
    // última; si no, es una cuota más.
    cuotas = Math.floor(saldo / valorCuota);
    if (saldo % valorCuota >= Math.max(cuotas, 1)) cuotas += 1;
  } else {
    cuotas = Math.min(Math.max(d.restantes, 1), saldo);
    valorCuota = Math.floor(saldo / cuotas);
  }
  return { saldo, cuotas, valorCuota, ultimaCuota: sumarMeses(d.proximaCuota, cuotas - 1) };
}
