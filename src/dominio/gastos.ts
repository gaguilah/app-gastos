// Presentación de la lista de gastos (DESIGN.md §3 · Listas): sin React ni Supabase.

/** Gastos agrupados por fecha, en el orden en que llegan, con el total de cada día en pantalla. */
export function agruparPorDia<T extends { fecha: string; valor: number }>(gastos: T[]) {
  const dias: { fecha: string; total: number; gastos: T[] }[] = [];
  for (const g of gastos) {
    const ultimo = dias.at(-1);
    if (ultimo?.fecha === g.fecha) {
      ultimo.gastos.push(g);
      ultimo.total += g.valor;
    } else {
      dias.push({ fecha: g.fecha, total: g.valor, gastos: [g] });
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
