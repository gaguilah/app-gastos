import type { Deuda } from "@/datos/deudas";

/** Estado con palabra (S19): Pagada, Cuota por confirmar o Al día. */
export const estadoDeuda = (d: Deuda) =>
  d.estado === "pagada" ? "pagada" : d.porConfirmar > 0 ? "por_confirmar" : "al_dia";

export const varianteDeuda = { pagada: "ok", por_confirmar: "pending", al_dia: "neutral" } as const;

/** «Tarjeta Visa · Portátil» (S9): la entidad y el título, sin repetir si son iguales. */
export const nombreDeuda = (d: { personaNombre: string; titulo: string }) =>
  d.titulo === d.personaNombre ? d.titulo : `${d.personaNombre} · ${d.titulo}`;
