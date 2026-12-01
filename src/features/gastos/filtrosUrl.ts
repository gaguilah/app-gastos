import {
  filtrosIniciales,
  opcionesPeriodo,
  ordenes,
  type Filtros,
  type OpcionPeriodo,
  type Orden,
} from "@/datos/gastos";

// Los filtros viven en la dirección (S7): sobreviven a recargar y al botón atrás.
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const entero = (texto: string | null) => {
  if (!texto || !/^\d+$/.test(texto)) return null;
  const n = Number(texto);
  return Number.isSafeInteger(n) ? n : null;
};
const fecha = (texto: string | null) => (texto && FECHA.test(texto) ? texto : null);

/** Lee los filtros de la URL; lo que no es válido se ignora. */
export function filtrosDeUrl(p: URLSearchParams): Filtros {
  const periodo = p.get("periodo");
  const orden = p.get("orden");
  const desde = fecha(p.get("desde"));
  const hasta = fecha(p.get("hasta"));
  const opcion = opcionesPeriodo.includes(periodo as OpcionPeriodo)
    ? (periodo as OpcionPeriodo)
    : "este";
  // Un rango sin sus dos fechas no sirve: vuelve a «Este período».
  const rango = opcion === "rango" && desde && hasta && desde <= hasta;
  return {
    ...filtrosIniciales,
    periodo: opcion === "rango" && !rango ? "este" : opcion,
    desde: rango ? desde : null,
    hasta: rango ? hasta : null,
    categorias: p.getAll("cat"),
    formas: p.getAll("forma"),
    lugarId: p.get("lugar") || null,
    montoMin: entero(p.get("min")),
    montoMax: entero(p.get("max")),
    texto: p.get("q") ?? "",
    orden: ordenes.includes(orden as Orden) ? (orden as Orden) : "fecha",
  };
}

/** Escribe solo lo que difiere de los filtros iniciales. */
export function filtrosAUrl(f: Filtros): URLSearchParams {
  const p = new URLSearchParams();
  if (f.periodo !== "este") p.set("periodo", f.periodo);
  if (f.periodo === "rango" && f.desde && f.hasta) {
    p.set("desde", f.desde);
    p.set("hasta", f.hasta);
  }
  f.categorias.forEach((c) => p.append("cat", c));
  f.formas.forEach((c) => p.append("forma", c));
  if (f.lugarId) p.set("lugar", f.lugarId);
  if (f.montoMin !== null) p.set("min", String(f.montoMin));
  if (f.montoMax !== null) p.set("max", String(f.montoMax));
  if (f.texto.trim()) p.set("q", f.texto);
  if (f.orden !== "fecha") p.set("orden", f.orden);
  return p;
}

/** Grupos de filtros activos además del período y la búsqueda («Este período · 2 filtros»). */
export const filtrosActivos = (f: Filtros) =>
  [
    f.categorias.length > 0,
    f.formas.length > 0,
    f.lugarId !== null,
    f.montoMin !== null || f.montoMax !== null,
  ].filter(Boolean).length;
