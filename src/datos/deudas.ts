import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { claveBolsas } from "./bolsas";
import { claveCierre } from "./cierre";
import { claveGastos } from "./gastos";
import { advertenciaSobrante, claveIngresos } from "./ingresos";
import { claveListas } from "./listas";
import { clavePresupuesto } from "./presupuesto";
import { supabase } from "./supabase";

/** Crédito (entidad tipo banco), tarjeta de crédito o persona (S9). */
export type TipoDeuda = "credito" | "tarjeta" | "persona";
export const tiposDeuda: TipoDeuda[] = ["credito", "tarjeta", "persona"];
/** Tipo de la persona o entidad en la base para cada tipo de deuda. */
export const tipoPersonaDe = { credito: "banco", tarjeta: "tarjeta", persona: "persona" } as const;

/** Deuda viva con su saldo y avance (vista deudas_lista, plan 3.8). Sin intereses. */
export type Deuda = {
  id: string;
  tipo: TipoDeuda;
  titulo: string;
  personaId: string;
  personaNombre: string;
  fecha: string;
  totalPagar: number;
  numCuotas: number;
  valorCuota: number;
  diaPago: number;
  afectaPresupuesto: boolean;
  nota: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  origenNombre: string | null;
  canalNombre: string | null;
  pagadoCuotas: number;
  abonos: number;
  cuotasPagadas: number;
  proximaCuota: string | null;
  valorProxima: number | null;
  fechaUltimaCuota: string | null;
  saldo: number;
  estado: "activa" | "pagada";
  porConfirmar: number;
};

/** Cuota de una deuda para el detalle (S21). */
export type Cuota = {
  id: string;
  numero: number;
  fecha: string;
  valor: number;
  estado: "pagada" | "por_confirmar" | "futura";
  /** Gasto de la cuota (confirmado o por confirmar); las pagadas antes de la app no tienen. */
  gastoId: string | null;
  /** Solo la última pagada desde la app se puede deshacer (S27). */
  deshacible: boolean;
};

/** Abono extraordinario de una deuda (S16, S28). */
export type Abono = { id: string; fecha: string; valor: number; modo: "plazo" | "cuota" | null };

/** Dinero recibido de un crédito o un préstamo de una persona (S13, S29). */
export type Recibido = {
  id: string;
  valor: number;
  bolsaId: string | null;
  bolsaNombre: string | null;
  sumaPresupuesto: boolean;
};

/** Gasto pendiente de una cuota (cuotas_por_confirmar, S14). */
export type CuotaPendiente = {
  id: string;
  titulo: string;
  fecha: string;
  valor: number;
  deudaId: string;
  numero: number;
  numCuotas: number;
  personaNombre: string;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  origenNombre: string | null;
  canalNombre: string | null;
  afectaPresupuesto: boolean;
  /** Saldo de la deuda antes de pagar esta cuota. */
  saldo: number;
};

export const claveDeudas = ["deudas"] as const;

/** Activas primero (las de próxima cuota más cercana arriba); pagadas al final (S19). */
export function useDeudas() {
  return useQuery({
    queryKey: [...claveDeudas, "lista"],
    queryFn: async (): Promise<Deuda[]> => {
      const { data, error } = await supabase
        .from("deudas_lista")
        .select("*")
        .order("proxima_cuota", { nullsFirst: false })
        .order("created_at");
      if (error) throw error;
      const deudas = data.map((d) => ({
        id: d.id,
        tipo: d.tipo as TipoDeuda,
        titulo: d.titulo ?? d.persona_nombre,
        personaId: d.persona_id,
        personaNombre: d.persona_nombre,
        fecha: d.fecha,
        totalPagar: d.total_pagar,
        numCuotas: d.num_cuotas,
        valorCuota: d.valor_cuota,
        diaPago: d.dia_pago,
        afectaPresupuesto: d.afecta_presupuesto,
        nota: d.nota,
        bolsaId: d.bolsa_id,
        medioId: d.medio_id,
        canalId: d.canal_id,
        origenNombre: d.origen_nombre,
        canalNombre: d.canal_nombre,
        pagadoCuotas: d.pagado_cuotas ?? 0,
        abonos: d.abonos ?? 0,
        cuotasPagadas: d.cuotas_pagadas ?? 0,
        proximaCuota: d.proxima_cuota,
        valorProxima: d.valor_proxima,
        fechaUltimaCuota: d.fecha_ultima_cuota,
        saldo: d.saldo ?? 0,
        estado: d.estado === "pagada" ? ("pagada" as const) : ("activa" as const),
        porConfirmar: d.por_confirmar ?? 0,
      }));
      return deudas.sort((a, b) => Number(a.estado === "pagada") - Number(b.estado === "pagada"));
    },
  });
}

/** Plan de cuotas de una deuda: pagadas, por confirmar y futuras (S21). */
export function useCuotas(deudaId: string | undefined) {
  return useQuery({
    queryKey: [...claveDeudas, "cuotas", deudaId],
    enabled: Boolean(deudaId),
    queryFn: async (): Promise<Cuota[]> => {
      const { data, error } = await supabase
        .from("cuotas_deuda")
        .select("id, numero, fecha, valor, pagada_at, gastos(id, estado, valor)")
        .eq("deuda_id", deudaId!)
        .order("numero");
      if (error) throw error;
      const ultimaPagada = Math.max(0, ...data.filter((c) => c.pagada_at).map((c) => c.numero));
      return data.map((c) => {
        const gasto = c.gastos[0];
        const confirmada = Boolean(c.pagada_at) && gasto?.estado === "confirmado";
        return {
          id: c.id,
          numero: c.numero,
          fecha: c.fecha,
          valor: confirmada ? gasto.valor : c.valor,
          estado: c.pagada_at ? "pagada" : gasto ? "por_confirmar" : "futura",
          gastoId: gasto?.id ?? null,
          deshacible: confirmada && c.numero === ultimaPagada,
        };
      });
    },
  });
}

/** Abonos de una deuda, del más antiguo al más nuevo (S28). */
export function useAbonos(deudaId: string | undefined) {
  return useQuery({
    queryKey: [...claveDeudas, "abonos", deudaId],
    enabled: Boolean(deudaId),
    queryFn: async (): Promise<Abono[]> => {
      const { data, error } = await supabase
        .from("abonos_deuda")
        .select("id, fecha, valor, modo")
        .eq("deuda_id", deudaId!)
        .order("fecha")
        .order("created_at");
      if (error) throw error;
      return data.map((a) => ({
        id: a.id,
        fecha: a.fecha,
        valor: a.valor,
        modo: a.modo === "plazo" || a.modo === "cuota" ? a.modo : null,
      }));
    },
  });
}

/** Dinero recibido de una deuda, o nulo si no tiene (S29). */
export function useRecibido(deudaId: string | undefined) {
  return useQuery({
    queryKey: [...claveDeudas, "recibido", deudaId],
    enabled: Boolean(deudaId),
    queryFn: async (): Promise<Recibido | null> => {
      const { data, error } = await supabase
        .from("ingresos")
        .select("id, valor, bolsa_id, suma_presupuesto, bolsa:bolsas(nombre)")
        .eq("deuda_id", deudaId!)
        .order("created_at")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (
        data && {
          id: data.id,
          valor: data.valor,
          bolsaId: data.bolsa_id,
          bolsaNombre: data.bolsa?.nombre ?? null,
          sumaPresupuesto: data.suma_presupuesto,
        }
      );
    },
  });
}

/** Cuotas por confirmar, de la más antigua a la más nueva. Su número va en el menú (S14). */
export function useCuotasPendientes() {
  return useQuery({
    queryKey: [...claveDeudas, "pendientes"],
    queryFn: async (): Promise<CuotaPendiente[]> => {
      const { data, error } = await supabase.rpc("cuotas_por_confirmar");
      if (error) throw error;
      return data.map((c) => ({
        id: c.id,
        titulo: c.titulo,
        fecha: c.fecha,
        valor: c.valor,
        deudaId: c.deuda_id,
        numero: c.numero,
        numCuotas: c.num_cuotas,
        personaNombre: c.persona_nombre,
        bolsaId: c.bolsa_id,
        medioId: c.medio_id,
        canalId: c.canal_id,
        origenNombre: c.origen_nombre,
        canalNombre: c.canal_nombre,
        afectaPresupuesto: c.afecta_presupuesto,
        saldo: c.saldo,
      }));
    },
  });
}

/** Número de cuotas por confirmar, para el ítem Deudas del menú (S14). */
export const useNumeroCuotasPendientes = () => useCuotasPendientes().data?.length ?? 0;

export type DatosDeuda = {
  tipo: TipoDeuda;
  titulo: string;
  /** Entidad elegida; si es nula, la base crea o reactiva la escrita (S9). */
  personaId: string | null;
  personaNombre: string | null;
  fecha: string;
  totalPagar: number;
  numCuotas: number;
  valorCuota: number;
  diaPago: number;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  afectaPresupuesto: boolean;
  nota: string | null;
  /** Solo al crear: cuotas pagadas antes de la app; nulo = las anteriores al período (S12). */
  cuotasPagadas: number | null;
  /** Solo al crear un crédito o préstamo de persona: dinero recibido (S13). */
  recibido: { valor: number; bolsaId: string | null; sumaPresupuesto: boolean } | null;
};

export type ModoAbono = "plazo" | "cuota";

export type DatosAbono = {
  deudaId: string;
  valor: number;
  fecha: string;
  modo: ModoAbono;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
};

/** Una deuda mueve gastos, bolsas, presupuesto, cierre, ingresos (dinero recibido) y entidades. */
function useMutacionDeudas<T, R>(accion: (datos: T) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSettled: () =>
      Promise.all(
        [
          claveDeudas,
          claveGastos,
          claveIngresos,
          claveBolsas,
          clavePresupuesto,
          claveCierre,
          claveListas,
        ].map((queryKey) => cliente.invalidateQueries({ queryKey })),
      ),
  });
}

const llamar = async (...args: Parameters<typeof supabase.rpc>) => {
  const { error } = await supabase.rpc(...args);
  if (error) throw error;
};

/** Registra una deuda, o la edita si trae id (S9 a S13, S18). Devuelve el id. */
export const useGuardarDeuda = () =>
  useMutacionDeudas(async ({ id, datos }: { id?: string; datos: DatosDeuda }) => {
    const { data, error } = await supabase.rpc("guardar_deuda", {
      p_id: id,
      p_tipo: datos.tipo,
      p_titulo: datos.titulo,
      p_persona_id: datos.personaId ?? undefined,
      p_persona_nombre: datos.personaNombre ?? undefined,
      p_fecha: datos.fecha,
      p_total: datos.totalPagar,
      p_num_cuotas: datos.numCuotas,
      p_valor_cuota: datos.valorCuota,
      p_dia_pago: datos.diaPago,
      p_bolsa_id: datos.bolsaId ?? undefined,
      p_medio_id: datos.medioId ?? undefined,
      p_canal_id: datos.canalId ?? undefined,
      p_afecta_presupuesto: datos.afectaPresupuesto,
      p_nota: datos.nota ?? undefined,
      ...(!id && datos.cuotasPagadas !== null && { p_cuotas_pagadas: datos.cuotasPagadas }),
      ...(!id &&
        datos.recibido && {
          p_recibido_valor: datos.recibido.valor,
          p_recibido_bolsa_id: datos.recibido.bolsaId ?? undefined,
          p_recibido_suma: datos.recibido.sumaPresupuesto,
        }),
    });
    if (error) throw error;
    return data;
  });

/**
 * Confirma una cuota con su valor (u otro) y su origen (u otro, solo esta vez) (S15). Devuelve si el
 * período de su fecha está cerrado y quedó con sobrante negativo.
 */
export const useConfirmarCuota = () =>
  useMutacionDeudas(
    async (d: {
      id: string;
      fecha: string;
      valor?: number;
      origen?: { bolsaId: string | null; medioId: string | null; canalId: string | null };
    }) => {
      await llamar("confirmar_cuota", {
        p_gasto_id: d.id,
        ...(d.valor !== undefined && { p_valor: d.valor }),
        ...(d.origen && {
          p_bolsa_id: d.origen.bolsaId ?? undefined,
          p_medio_id: d.origen.medioId ?? undefined,
          p_canal_id: d.origen.canalId ?? undefined,
        }),
      });
      return advertenciaSobrante(d.fecha);
    },
  );

/** Abono extraordinario que reduce el plazo o la cuota (S16). */
export const useRegistrarAbono = () =>
  useMutacionDeudas(async (d: DatosAbono) => {
    await llamar("registrar_abono", {
      p_deuda_id: d.deudaId,
      p_valor: d.valor,
      p_fecha: d.fecha,
      p_modo: d.modo,
      p_bolsa_id: d.bolsaId ?? undefined,
      p_medio_id: d.medioId ?? undefined,
      p_canal_id: d.canalId ?? undefined,
    });
    return advertenciaSobrante(d.fecha);
  });

export const useEliminarDeuda = () =>
  useMutacionDeudas((id: string) => llamar("eliminar_deuda", { p_deuda_id: id }));

/**
 * Deshace la confirmación de la última cuota pagada: vuelve a quedar por confirmar y las que faltan
 * se replanifican (S27). Devuelve si el período cerrado de su fecha quedó con sobrante negativo.
 */
export const useDeshacerCuota = () =>
  useMutacionDeudas(async (d: { gastoId: string; fecha: string }) => {
    await llamar("deshacer_cuota", { p_gasto_id: d.gastoId });
    return advertenciaSobrante(d.fecha);
  });

/**
 * Elimina un abono y su gasto, y replanifica las cuotas (S28). Desde Gastos llega el gasto del
 * abono en lugar del abono.
 */
export const useEliminarAbono = () =>
  useMutacionDeudas(async (d: { abonoId?: string; gastoId?: string; fecha: string }) => {
    let abonoId = d.abonoId;
    if (!abonoId && d.gastoId) {
      const { data, error } = await supabase
        .from("gastos")
        .select("abono_id")
        .eq("id", d.gastoId)
        .single();
      if (error) throw error;
      abonoId = data.abono_id ?? undefined;
    }
    if (!abonoId)
      throw Object.assign(new Error("deuda.abono_no_existe"), {
        code: "P0002",
        message: "deuda.abono_no_existe",
      });
    await llamar("eliminar_abono", { p_abono_id: abonoId });
    return advertenciaSobrante(d.fecha);
  });

/** Agrega o corrige el dinero recibido de una deuda (S29); su fecha es la de la deuda. */
export const useGuardarRecibido = () =>
  useMutacionDeudas(
    async (d: {
      deudaId: string;
      fecha: string;
      valor: number;
      bolsaId: string | null;
      sumaPresupuesto: boolean;
    }) => {
      await llamar("guardar_recibido", {
        p_deuda_id: d.deudaId,
        p_valor: d.valor,
        p_bolsa_id: d.bolsaId ?? undefined,
        p_suma_presupuesto: d.sumaPresupuesto,
      });
      return advertenciaSobrante(d.fecha);
    },
  );

/** Quita el dinero recibido de una deuda (S29). */
export const useEliminarRecibido = () =>
  useMutacionDeudas(async (d: { deudaId: string; fecha: string }) => {
    await llamar("eliminar_recibido", { p_deuda_id: d.deudaId });
    return advertenciaSobrante(d.fecha);
  });
