import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GastoExcel } from "@/dominio/reportes";
import { claveBolsas } from "./bolsas";
import { claveCierre } from "./cierre";
import { advertenciaSobrante } from "./ingresos";
import { claveListas } from "./listas";
import type { Frecuencia } from "./periodicos";
import { clavePeriodicos } from "./periodicos";
import { clavePresupuesto } from "./presupuesto";
import { supabase } from "./supabase";

/** Fila de la lista de gastos (función buscar_gastos). */
export type Gasto = {
  id: string;
  titulo: string;
  fecha: string;
  valor: number;
  descripcion: string | null;
  creadoEn: string;
  categoriaId: string;
  subcategoriaId: string | null;
  /** Copias del momento en que se guardó (historial inmutable, 3.11). */
  categoriaNombre: string;
  subcategoriaNombre: string | null;
  categoriaIcono: string | null;
  categoriaColor: string | null;
  lugarId: string | null;
  lugarNombre: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  /** Nombre de la bolsa o del medio directo. */
  origenNombre: string | null;
  canalNombre: string | null;
  /** Ajuste de saldo: se ve y se elimina, pero no se edita (S11). */
  esAjuste: boolean;
  /** De un préstamo, una cuota o un abono: se cambia desde su módulo (Etapa 9, S8). */
  deOtroModulo: boolean;
  /** Un pendiente no cuenta en los totales: se confirma, se ajusta o se omite (Etapa 8, S10). */
  estado: "confirmado" | "pendiente";
  /** Regla periódica que lo generó, para «Periódico mensual». */
  reglaId: string | null;
  reglaFrecuencia: Frecuencia | null;
  /** Préstamo que lo generó: insignia «Préstamo» y «Ver préstamo» (S8). */
  prestamoId: string | null;
  /** Deuda de la cuota o del abono; con número de cuota, «Cuota 9 de 24 · Banco» (S14). */
  deudaId: string | null;
  cuotaNumero: number | null;
  numCuotas: number | null;
  entidadNombre: string | null;
};

export const opcionesPeriodo = ["este", "anterior", "ultimos3", "anio", "rango"] as const;
export type OpcionPeriodo = (typeof opcionesPeriodo)[number];
export const ordenes = ["fecha", "fecha_asc", "valor", "valor_asc"] as const;
export type Orden = (typeof ordenes)[number];

/** Filtros de la lista (3.13). Vacío o nulo = sin ese filtro. */
export type Filtros = {
  periodo: OpcionPeriodo;
  /** Solo con periodo = "rango" (AAAA-MM-DD). */
  desde: string | null;
  hasta: string | null;
  categorias: string[];
  /** Ids de formas de pago: de bolsa, medio o canal (S4). */
  formas: string[];
  lugarId: string | null;
  montoMin: number | null;
  montoMax: number | null;
  texto: string;
  orden: Orden;
};

export const filtrosIniciales: Filtros = {
  periodo: "este",
  desde: null,
  hasta: null,
  categorias: [],
  formas: [],
  lugarId: null,
  montoMin: null,
  montoMax: null,
  texto: "",
  orden: "fecha",
};

export type Rango = { desde: string; hasta: string };

export const claveGastos = ["gastos"] as const;

/** Fechas del filtro de período (S3); el rango personalizado no consulta la base. */
export function useRangoFiltro(filtros: Pick<Filtros, "periodo" | "desde" | "hasta">) {
  const { periodo, desde, hasta } = filtros;
  return useQuery({
    queryKey: [...claveGastos, "rango", periodo, desde, hasta],
    enabled: periodo !== "rango" || Boolean(desde && hasta),
    queryFn: async (): Promise<Rango> => {
      if (periodo === "rango") return { desde: desde!, hasta: hasta! };
      const { data, error } = await supabase.rpc("rango_filtro", { p_opcion: periodo }).single();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * total cuenta todas las filas (para paginar); confirmados y suma, solo los confirmados: los
 * pendientes no cuentan en «N gastos · $total» (Etapa 8, S10).
 */
export type PaginaGastos = { gastos: Gasto[]; total: number; confirmados: number; suma: number };

/** Una página de buscar_gastos: filas y los totales de todo lo filtrado (S8). */
async function buscarGastos(
  rango: Rango,
  filtros: Filtros,
  pagina: { limite: number; desplazamiento: number },
): Promise<PaginaGastos> {
  const { data, error } = await supabase.rpc("buscar_gastos", {
    p_desde: rango.desde,
    p_hasta: rango.hasta,
    p_categorias: filtros.categorias.length ? filtros.categorias : undefined,
    p_formas: filtros.formas.length ? filtros.formas : undefined,
    p_lugar: filtros.lugarId ?? undefined,
    p_monto_min: filtros.montoMin ?? undefined,
    p_monto_max: filtros.montoMax ?? undefined,
    p_texto: filtros.texto.trim() || undefined,
    p_orden: filtros.orden,
    p_limite: pagina.limite,
    p_desplazamiento: pagina.desplazamiento,
  });
  if (error) throw error;
  return {
    gastos: data.map((g) => ({
      id: g.id,
      titulo: g.titulo,
      fecha: g.fecha,
      valor: g.valor,
      descripcion: g.descripcion,
      creadoEn: g.created_at,
      categoriaId: g.categoria_id,
      subcategoriaId: g.subcategoria_id,
      categoriaNombre: g.categoria_nombre,
      subcategoriaNombre: g.subcategoria_nombre,
      categoriaIcono: g.categoria_icono,
      categoriaColor: g.categoria_color,
      lugarId: g.lugar_id,
      lugarNombre: g.lugar_nombre,
      bolsaId: g.bolsa_id,
      medioId: g.medio_id,
      canalId: g.canal_id,
      origenNombre: g.origen_nombre,
      canalNombre: g.canal_nombre,
      esAjuste: g.es_ajuste,
      deOtroModulo: g.de_otro_modulo,
      estado: g.estado === "pendiente" ? ("pendiente" as const) : ("confirmado" as const),
      reglaId: g.regla_id,
      reglaFrecuencia: g.regla_frecuencia as Frecuencia | null,
      prestamoId: g.prestamo_id,
      deudaId: g.deuda_id,
      cuotaNumero: g.cuota_numero,
      numCuotas: g.num_cuotas,
      entidadNombre: g.entidad_nombre,
    })),
    total: data[0]?.total_filas ?? 0,
    confirmados: data[0]?.total_gastos ?? 0,
    suma: data[0]?.total_valor ?? 0,
  };
}

/** Una página de gastos filtrados, con el conteo y la suma de todo lo filtrado (S8). */
export function useGastos(
  rango: Rango | undefined,
  filtros: Filtros,
  pagina: { limite: number; desplazamiento: number },
) {
  return useQuery({
    queryKey: [...claveGastos, "lista", rango, filtros, pagina],
    enabled: Boolean(rango),
    placeholderData: keepPreviousData,
    queryFn: () => buscarGastos(rango!, filtros, pagina),
  });
}

/** Máximo de filas por llamada que acepta buscar_gastos. */
const tandaExportar = 200;

/**
 * Todos los gastos confirmados con los filtros activos, en el orden de la lista, para el Excel
 * (Etapa 11, S10): recorre todas las páginas; los pendientes no cuentan en la suma de la lista.
 */
export async function gastosParaExcel(rango: Rango, filtros: Filtros): Promise<GastoExcel[]> {
  const filas: Gasto[] = [];
  for (let desplazamiento = 0; ; desplazamiento += tandaExportar) {
    const pagina = await buscarGastos(rango, filtros, { limite: tandaExportar, desplazamiento });
    filas.push(...pagina.gastos);
    if (pagina.gastos.length < tandaExportar) break;
  }
  return filas
    .filter((g) => g.estado === "confirmado")
    .map((g) => ({
      fecha: g.fecha,
      titulo: g.titulo,
      categoria: g.categoriaNombre,
      subcategoria: g.subcategoriaNombre,
      lugar: g.lugarNombre,
      origen: g.origenNombre,
      canal: g.canalNombre,
      valor: g.valor,
      descripcion: g.descripcion,
    }));
}

export type FormaPago = { id: string; nombre: string };

/**
 * Formas de pago activas por clase, por nombre: medios directos y canales para el formulario, y las
 * de las bolsas para el filtro (S4). El saldo de las bolsas va con useBolsas. «Crédito» (clave
 * `credito`) nunca es origen: una compra con tarjeta es una deuda (3.3, Etapa 9 S22).
 */
export function useFormasGasto() {
  return useQuery({
    queryKey: [...claveListas, "medios-canales"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("formas_pago")
        .select("id, nombre, clase, clave_sistema")
        .eq("archivada", false)
        .in("clase", ["medio", "canal", "bolsa"]);
      if (error) throw error;
      const porNombre = (a: FormaPago, b: FormaPago) =>
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
      const de = (clase: string) =>
        data
          .filter((f) => f.clase === clase && f.clave_sistema !== "credito")
          .map(({ id, nombre }) => ({ id, nombre }))
          .sort(porNombre);
      return { medios: de("medio"), canales: de("canal"), bolsas: de("bolsa") };
    },
  });
}

export type LugarSugerido = { id: string; nombre: string; usos: number };

/** Lugares parecidos a lo escrito, los más usados primero, con su número de gastos (3.9). */
export function useSugerirLugares(texto: string) {
  const limpio = texto.trim();
  return useQuery({
    queryKey: [...claveListas, "sugerir-lugares", limpio],
    enabled: limpio.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<LugarSugerido[]> => {
      const { data, error } = await supabase.rpc("sugerir_lugares", { p_texto: limpio });
      if (error) throw error;
      if (!data.length) return [];
      const usos = await supabase
        .from("uso_lugares")
        .select("lugar_id, usos")
        .in(
          "lugar_id",
          data.map((l) => l.id),
        );
      if (usos.error) throw usos.error;
      const usosDe = new Map(usos.data.map((u) => [u.lugar_id, u.usos ?? 0]));
      return data.map((l) => ({ ...l, usos: usosDe.get(l.id) ?? 0 }));
    },
  });
}

export type DatosGasto = {
  titulo: string;
  fecha: string;
  valor: number;
  categoriaId: string;
  subcategoriaId: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  descripcion: string | null;
  /** Lugar elegido; si es nulo y hay nombre, la base lo crea o reactiva (S14). */
  lugarId: string | null;
  lugarNombre: string | null;
};

/**
 * Mutación de gastos: cambian la lista, el disponible, las bolsas, el cierre, los lugares y el avance
 * de una regla periódica si el gasto salió de una.
 */
function useMutacionGastos<T, R>(accion: (datos: T) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSettled: () =>
      Promise.all(
        [claveGastos, claveBolsas, clavePresupuesto, claveCierre, claveListas, clavePeriodicos].map(
          (queryKey) => cliente.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

/** Revisa los períodos de las fechas tocadas: true si alguno cerrado quedó con sobrante negativo. */
async function advertenciaEn(fechas: (string | undefined)[]) {
  const unicas = [...new Set(fechas.filter((f): f is string => Boolean(f)))];
  return (await Promise.all(unicas.map(advertenciaSobrante))).some(Boolean);
}

/**
 * Crea un gasto, o lo edita si trae id. Devuelve el id y si quedó un sobrante negativo en un
 * período cerrado (S13), revisando también la fecha anterior si cambió de período.
 */
export const useGuardarGasto = () =>
  useMutacionGastos(
    async ({
      id,
      datos,
      fechaAnterior,
    }: {
      id?: string;
      datos: DatosGasto;
      fechaAnterior?: string;
    }) => {
      const { data, error } = await supabase.rpc("guardar_gasto", {
        p_id: id,
        p_titulo: datos.titulo,
        p_fecha: datos.fecha,
        p_valor: datos.valor,
        p_categoria_id: datos.categoriaId,
        p_subcategoria_id: datos.subcategoriaId ?? undefined,
        p_bolsa_id: datos.bolsaId ?? undefined,
        p_medio_id: datos.medioId ?? undefined,
        p_canal_id: datos.canalId ?? undefined,
        p_descripcion: datos.descripcion ?? undefined,
        p_lugar_id: datos.lugarId ?? undefined,
        p_lugar_nombre: datos.lugarNombre ?? undefined,
      });
      if (error) throw error;
      return { id: data, advertencia: await advertenciaEn([datos.fecha, fechaAnterior]) };
    },
  );

/** Elimina un gasto; devuelve si dejó un sobrante negativo en un período cerrado. */
export const useEliminarGasto = () =>
  useMutacionGastos(async ({ id, fecha }: { id: string; fecha: string }) => {
    const { error } = await supabase.rpc("eliminar_gasto", { p_id: id });
    if (error) throw error;
    return advertenciaEn([fecha]);
  });
