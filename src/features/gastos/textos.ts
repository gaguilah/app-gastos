import type { Gasto } from "@/datos/gastos";

/** Motivo por el que un gasto no se edita aquí (S11), o nada si se puede. */
export function bloqueoEdicion(g: Gasto) {
  if (g.deOtroModulo) return "gastos.bloqueo.otroModulo";
  if (g.esAjuste) return "gastos.bloqueo.ajuste";
  return null;
}
