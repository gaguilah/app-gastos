import type { EstadoPrestamo, Prestamo } from "@/datos/prestamos";

/** Insignia de cada estado: los abiertos en pendiente, el pagado en ok (DESIGN.md §4). */
export const varianteEstado: Record<EstadoPrestamo, "pending" | "ok" | "neutral"> = {
  pendiente: "pending",
  parcial: "pending",
  pagado: "ok",
  no_recuperado: "neutral",
};

/** Abierto: aún se le pueden registrar pagos (S3 y S5). */
export const estaAbierto = (p: Prestamo) => p.estado === "pendiente" || p.estado === "parcial";
