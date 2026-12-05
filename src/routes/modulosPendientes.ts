/** Módulos del menú que muestran cuántos pendientes tienen. */
export const modulosConPendientes = ["/periodicos", "/deudas", "/ahorros"] as const;
export type ModuloConPendientes = (typeof modulosConPendientes)[number];

export const esModuloConPendientes = (ruta: string): ruta is ModuloConPendientes =>
  (modulosConPendientes as readonly string[]).includes(ruta);
