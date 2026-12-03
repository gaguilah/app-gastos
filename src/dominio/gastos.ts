// Presentación de la lista de gastos (DESIGN.md §3 · Listas): sin React ni Supabase.

/**
 * Gastos agrupados por fecha, en el orden en que llegan, con el total de cada día en pantalla. Los
 * pendientes de una regla salen en su día pero no suman (Etapa 8, S10).
 */
export function agruparPorDia<T extends { fecha: string; valor: number; estado?: string }>(
  gastos: T[],
) {
  const dias: { fecha: string; total: number; gastos: T[] }[] = [];
  for (const g of gastos) {
    const valor = g.estado === "pendiente" ? 0 : g.valor;
    const ultimo = dias.at(-1);
    if (ultimo?.fecha === g.fecha) {
      ultimo.gastos.push(g);
      ultimo.total += valor;
    } else {
      dias.push({ fecha: g.fecha, total: valor, gastos: [g] });
    }
  }
  return dias;
}

/** «Lugar · Origen · Canal», sin las partes vacías (DESIGN.md §4 · Fila de movimiento). */
export const detalleGasto = (
  partes: { lugarNombre: string | null; origenNombre: string | null; canalNombre: string | null },
  sinLugar?: string,
) =>
  [partes.lugarNombre ?? sinLugar, partes.origenNombre, partes.canalNombre]
    .filter(Boolean)
    .join(" · ");
