import { useQuery } from "@tanstack/react-query";
import { clavePresupuesto } from "./presupuesto";
import type { GastoExcel } from "@/dominio/reportes";
import { supabase } from "./supabase";

// Reporte de un período (Etapa 11, S9): todo lo calcula reporte_periodo en SQL.

export type PuntoSerie = { dia: number; usado: number };

export type CategoriaReporte = {
  nombre: string;
  icono: string | null;
  color: string | null;
  cantidad: number;
  total: number;
};

export type Reporte = {
  periodo: { id: string; inicio: string; fin: string; cerrado: boolean };
  diasTotal: number;
  /** Días transcurridos, incluido hoy (0 si no ha empezado; todos si ya terminó). */
  diaActual: number;
  presupuesto: number;
  /** Gastos confirmados que afectan el presupuesto (S2). */
  gastos: number;
  /** Aportes a ahorros que afectan el presupuesto (S3). */
  aportes: number;
  usado: number;
  disponible: number;
  /** Usado acumulado por día, hasta hoy. */
  serie: PuntoSerie[];
  anterior: {
    id: string;
    inicio: string;
    fin: string;
    diasTotal: number;
    presupuesto: number;
    usado: number;
    /** Usado hasta el mismo número de día que hoy en este período. */
    usadoAlDia: number;
    serie: PuntoSerie[];
  } | null;
  /** Las cinco mayores; el resto va en `otras`. */
  categorias: CategoriaReporte[];
  otras: { cantidad: number; total: number } | null;
  metodos: { nombre: string; total: number }[];
  lugares: { nombre: string; categoria: string; cantidad: number; total: number }[];
  /** Solo en el período en curso (S7). */
  paraCerrar: {
    prestamos: {
      persona: string;
      fechaAcordada: string | null;
      cobrado: number;
      saldo: number;
      estado: "pendiente" | "parcial";
    }[];
    cuotas: { titulo: string; numero: number; de: number; fecha: string; valor: number }[];
  } | null;
};

type Fila = Record<string, unknown>;
const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);
const serie = (v: unknown): PuntoSerie[] =>
  lista(v).map((x) => ({ dia: Number(x.dia), usado: Number(x.usado) }));

/** Convierte el JSON de la base de datos (snake_case) al tipo de la app. */
export function leerReporte(j: Fila): Reporte {
  const p = j.periodo as Fila;
  const a = j.anterior as Fila | null;
  const o = j.otras as Fila | null;
  const c = j.para_cerrar as Fila | null;
  return {
    periodo: {
      id: String(p.id),
      inicio: String(p.fecha_inicio),
      fin: String(p.fecha_fin),
      cerrado: Boolean(p.cerrado),
    },
    diasTotal: Number(j.dias_total),
    diaActual: Number(j.dia_actual),
    presupuesto: Number(j.presupuesto),
    gastos: Number(j.gastos),
    aportes: Number(j.aportes),
    usado: Number(j.usado),
    disponible: Number(j.disponible),
    serie: serie(j.serie),
    anterior: a && {
      id: String(a.id),
      inicio: String(a.fecha_inicio),
      fin: String(a.fecha_fin),
      diasTotal: Number(a.dias_total),
      presupuesto: Number(a.presupuesto),
      usado: Number(a.usado),
      usadoAlDia: Number(a.usado_al_dia),
      serie: serie(a.serie),
    },
    categorias: lista(j.categorias).map((x) => ({
      nombre: String(x.nombre),
      icono: (x.icono as string | null) ?? null,
      color: (x.color as string | null) ?? null,
      cantidad: Number(x.cantidad),
      total: Number(x.total),
    })),
    otras: o && { cantidad: Number(o.cantidad), total: Number(o.total) },
    metodos: lista(j.metodos).map((x) => ({ nombre: String(x.nombre), total: Number(x.total) })),
    lugares: lista(j.lugares).map((x) => ({
      nombre: String(x.nombre),
      categoria: String(x.categoria),
      cantidad: Number(x.cantidad),
      total: Number(x.total),
    })),
    paraCerrar: c && {
      prestamos: lista(c.prestamos).map((x) => ({
        persona: String(x.persona),
        fechaAcordada: (x.fecha_acordada as string | null) ?? null,
        cobrado: Number(x.cobrado),
        saldo: Number(x.saldo),
        estado: x.estado as "pendiente" | "parcial",
      })),
      cuotas: lista(c.cuotas).map((x) => ({
        titulo: String(x.titulo),
        numero: Number(x.numero),
        de: Number(x.de),
        fecha: String(x.fecha),
        valor: Number(x.valor),
      })),
    },
  };
}

/** Bajo la clave del presupuesto: todo lo que cambia el dinero ya la invalida. */
export const claveReporte = (periodoId: string | undefined, hoy: string) =>
  [...clavePresupuesto, "reporte", periodoId, hoy] as const;

export function useReporte(periodoId: string | undefined, hoy: string) {
  return useQuery({
    queryKey: claveReporte(periodoId, hoy),
    enabled: Boolean(periodoId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("reporte_periodo", {
        p_periodo_id: periodoId!,
        p_hoy: hoy,
      });
      if (error) throw error;
      if (!data) throw new Error("reporte.no_encontrado");
      return leerReporte(data as Fila);
    },
  });
}

/** Gastos del período que suma el reporte, para el Excel de Reportes (S10). */
export async function gastosReporte(periodoId: string): Promise<GastoExcel[]> {
  const { data, error } = await supabase.rpc("gastos_reporte", { p_periodo_id: periodoId });
  if (error) throw error;
  return data.map((g) => ({
    fecha: g.fecha,
    titulo: g.titulo,
    categoria: g.categoria_nombre,
    subcategoria: g.subcategoria_nombre,
    lugar: g.lugar_nombre,
    origen: g.origen_nombre,
    canal: g.canal_nombre,
    valor: g.valor,
    descripcion: g.descripcion,
  }));
}
