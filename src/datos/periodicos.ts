import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { claveBolsas } from "./bolsas";
import { claveCierre } from "./cierre";
import { claveGastos } from "./gastos";
import { advertenciaSobrante } from "./ingresos";
import { claveListas } from "./listas";
import { clavePresupuesto } from "./presupuesto";
import { supabase } from "./supabase";

/** Frecuencias de una regla (3.6, S2). Las «cada_n_*» usan el intervalo. */
export const frecuencias = [
  "diaria",
  "semanal",
  "quincenal",
  "mensual",
  "bimestral",
  "trimestral",
  "anual",
  "cada_n_dias",
  "cada_n_semanas",
  "cada_n_meses",
] as const;
export type Frecuencia = (typeof frecuencias)[number];

/** Datos que describen la serie de fechas de una regla. */
export type Serie = {
  frecuencia: Frecuencia;
  intervalo: number;
  /** Día del mes en las frecuencias de meses y la quincenal; nulo en las demás. */
  dia: number | null;
  fechaInicio: string;
  /** Nulo = indefinida (S3). */
  repeticiones: number | null;
};

/** Regla viva con su avance (vista reglas_periodicas_estado). */
export type Regla = Serie & {
  id: string;
  titulo: string;
  valor: number;
  descripcion: string | null;
  categoriaId: string;
  subcategoriaId: string | null;
  categoriaNombre: string;
  categoriaIcono: string | null;
  categoriaColor: string | null;
  lugarId: string | null;
  lugarNombre: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  origenNombre: string | null;
  canalNombre: string | null;
  proximaFecha: string;
  pausada: boolean;
  /** Gastos generados (confirmados, pendientes y omitidos): «8 de 12». */
  hechas: number;
  pendientes: number;
  terminada: boolean;
};

/** Gasto pendiente de confirmar de una regla (pendientes_por_confirmar). */
export type Pendiente = {
  id: string;
  titulo: string;
  fecha: string;
  valor: number;
  reglaId: string;
  /** Valor de la regla hoy, para «La regla dice $X» (S8). */
  valorRegla: number;
  frecuencia: Frecuencia;
  categoriaNombre: string;
  categoriaIcono: string | null;
  categoriaColor: string | null;
  lugarNombre: string | null;
  origenNombre: string | null;
  canalNombre: string | null;
};

export const clavePeriodicos = ["periodicos"] as const;

const comoFrecuencia = (f: string) => f as Frecuencia;

/** Reglas activas primero por próxima fecha; pausadas y terminadas al final (S3, S15). */
export function useReglas() {
  return useQuery({
    queryKey: [...clavePeriodicos, "reglas"],
    queryFn: async (): Promise<Regla[]> => {
      const { data, error } = await supabase
        .from("reglas_periodicas_estado")
        .select("*")
        .order("proxima_fecha")
        .order("titulo");
      if (error) throw error;
      const reglas = data.map((r) => ({
        id: r.id!,
        titulo: r.titulo!,
        valor: r.valor!,
        descripcion: r.descripcion,
        categoriaId: r.categoria_id!,
        subcategoriaId: r.subcategoria_id,
        categoriaNombre: r.categoria_nombre!,
        categoriaIcono: r.categoria_icono,
        categoriaColor: r.categoria_color,
        lugarId: r.lugar_id,
        lugarNombre: r.lugar_nombre,
        bolsaId: r.bolsa_id,
        medioId: r.medio_id,
        canalId: r.canal_id,
        origenNombre: r.origen_nombre,
        canalNombre: r.canal_nombre,
        frecuencia: comoFrecuencia(r.frecuencia!),
        intervalo: r.intervalo!,
        dia: r.dia,
        fechaInicio: r.fecha_inicio!,
        repeticiones: r.repeticiones,
        proximaFecha: r.proxima_fecha!,
        pausada: r.pausada!,
        hechas: r.hechas ?? 0,
        pendientes: r.pendientes ?? 0,
        terminada: r.terminada ?? false,
      }));
      const orden = (r: Regla) => (r.terminada ? 2 : r.pausada ? 1 : 0);
      return reglas.sort((a, b) => orden(a) - orden(b));
    },
  });
}

/** Pendientes de confirmar, del más antiguo al más nuevo. Su número va en el menú (S14). */
export function usePendientes() {
  return useQuery({
    queryKey: [...clavePeriodicos, "pendientes"],
    queryFn: async (): Promise<Pendiente[]> => {
      const { data, error } = await supabase.rpc("pendientes_por_confirmar");
      if (error) throw error;
      return data.map((p) => ({
        id: p.id,
        titulo: p.titulo,
        fecha: p.fecha,
        valor: p.valor,
        reglaId: p.regla_id,
        valorRegla: p.regla_valor,
        frecuencia: comoFrecuencia(p.frecuencia),
        categoriaNombre: p.categoria_nombre,
        categoriaIcono: p.categoria_icono,
        categoriaColor: p.categoria_color,
        lugarNombre: p.lugar_nombre,
        origenNombre: p.origen_nombre,
        canalNombre: p.canal_nombre,
      }));
    },
  });
}

export type DatosRegla = Serie & {
  titulo: string;
  valor: number;
  categoriaId: string;
  subcategoriaId: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  descripcion: string | null;
  /** Lugar elegido; si es nulo y hay nombre, la base lo crea o reactiva (S5). */
  lugarId: string | null;
  lugarNombre: string | null;
};

/**
 * Mutación de periódicos. Confirmar u omitir cambia gastos, bolsas, presupuesto y cierre; guardar
 * puede crear un lugar y un pendiente.
 */
function useMutacionPeriodicos<T, R>(accion: (datos: T) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSettled: () =>
      Promise.all(
        [clavePeriodicos, claveGastos, claveBolsas, clavePresupuesto, claveCierre, claveListas].map(
          (queryKey) => cliente.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

const llamar = async (...args: Parameters<typeof supabase.rpc>) => {
  const { error } = await supabase.rpc(...args);
  if (error) throw error;
};

/** Crea una regla, o la edita si trae id (S5, S6). Devuelve el id. */
export const useGuardarRegla = () =>
  useMutacionPeriodicos(async ({ id, datos }: { id?: string; datos: DatosRegla }) => {
    const { data, error } = await supabase.rpc("guardar_regla", {
      p_id: id,
      p_titulo: datos.titulo,
      p_valor: datos.valor,
      p_categoria_id: datos.categoriaId,
      p_subcategoria_id: datos.subcategoriaId ?? undefined,
      p_bolsa_id: datos.bolsaId ?? undefined,
      p_medio_id: datos.medioId ?? undefined,
      p_canal_id: datos.canalId ?? undefined,
      p_descripcion: datos.descripcion ?? undefined,
      p_lugar_id: datos.lugarId ?? undefined,
      p_lugar_nombre: datos.lugarNombre ?? undefined,
      p_frecuencia: datos.frecuencia,
      p_intervalo: datos.intervalo,
      p_dia: datos.dia ?? undefined,
      p_fecha_inicio: datos.fechaInicio,
      p_repeticiones: datos.repeticiones ?? undefined,
    });
    if (error) throw error;
    return data;
  });

export const usePausarRegla = () =>
  useMutacionPeriodicos((id: string) => llamar("pausar_regla", { p_regla_id: id }));

export const useReanudarRegla = () =>
  useMutacionPeriodicos((id: string) => llamar("reanudar_regla", { p_regla_id: id }));

export const useEliminarRegla = () =>
  useMutacionPeriodicos((id: string) => llamar("eliminar_regla", { p_regla_id: id }));

/**
 * Confirma un pendiente, con el valor ajustado si se envía, y en adelante si se pide (S8). Devuelve
 * si el período de su fecha está cerrado y quedó con sobrante negativo.
 */
export const useConfirmarPendiente = () =>
  useMutacionPeriodicos(
    async (d: { id: string; fecha: string; valor?: number; enAdelante?: boolean }) => {
      await llamar("confirmar_gasto_pendiente", {
        p_gasto_id: d.id,
        ...(d.valor !== undefined && { p_valor: d.valor }),
        p_en_adelante: d.enAdelante ?? false,
      });
      return advertenciaSobrante(d.fecha);
    },
  );

export const useOmitirPendiente = () =>
  useMutacionPeriodicos((id: string) => llamar("omitir_gasto_pendiente", { p_gasto_id: id }));
