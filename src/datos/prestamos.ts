import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { claveBolsas } from "./bolsas";
import { claveCierre } from "./cierre";
import { claveGastos } from "./gastos";
import { advertenciaSobrante, claveIngresos } from "./ingresos";
import { claveListas } from "./listas";
import { clavePresupuesto } from "./presupuesto";
import { supabase } from "./supabase";

export type EstadoPrestamo = "pendiente" | "parcial" | "pagado" | "no_recuperado";

/** Préstamo que hice, con su estado derivado (vista prestamos_lista, plan 3.7). */
export type Prestamo = {
  id: string;
  personaId: string;
  personaNombre: string;
  monto: number;
  fecha: string;
  fechaAcordada: string | null;
  noRecuperado: boolean;
  cobrado: number;
  saldo: number;
  estado: EstadoPrestamo;
  nota: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  origenNombre: string | null;
  canalNombre: string | null;
  cobros: number;
};

/** Pago recibido de un préstamo (un ingreso Cobro de préstamo, S3). */
export type Cobro = {
  id: string;
  fecha: string;
  valor: number;
  bolsaId: string | null;
  bolsaNombre: string | null;
  sumaPresupuesto: boolean;
};

export const clavePrestamos = ["prestamos"] as const;

const ordenEstado: Record<EstadoPrestamo, number> = {
  pendiente: 0,
  parcial: 0,
  pagado: 1,
  no_recuperado: 2,
};

/** Abiertos primero (los más antiguos arriba); pagados y no recuperados al final. */
export function usePrestamos() {
  return useQuery({
    queryKey: [...clavePrestamos, "lista"],
    queryFn: async (): Promise<Prestamo[]> => {
      const { data, error } = await supabase
        .from("prestamos_lista")
        .select("*")
        .order("fecha")
        .order("created_at");
      if (error) throw error;
      const prestamos = data.map((p) => ({
        id: p.id!,
        personaId: p.persona_id!,
        personaNombre: p.persona_nombre!,
        monto: p.monto!,
        fecha: p.fecha!,
        fechaAcordada: p.fecha_acordada,
        noRecuperado: p.no_recuperado!,
        cobrado: p.cobrado ?? 0,
        saldo: p.saldo ?? 0,
        estado: p.estado as EstadoPrestamo,
        nota: p.nota,
        bolsaId: p.bolsa_id,
        medioId: p.medio_id,
        canalId: p.canal_id,
        origenNombre: p.origen_nombre,
        canalNombre: p.canal_nombre,
        cobros: p.cobros ?? 0,
      }));
      return prestamos.sort((a, b) => ordenEstado[a.estado] - ordenEstado[b.estado]);
    },
  });
}

/** Pagos de un préstamo, del más antiguo al más nuevo, para su detalle. */
export function useCobros(prestamoId: string | undefined) {
  return useQuery({
    queryKey: [...clavePrestamos, "cobros", prestamoId],
    enabled: Boolean(prestamoId),
    queryFn: async (): Promise<Cobro[]> => {
      const { data, error } = await supabase
        .from("ingresos")
        .select("id, fecha, valor, bolsa_id, suma_presupuesto, bolsa:bolsas(nombre)")
        .eq("prestamo_id", prestamoId!)
        .order("fecha")
        .order("created_at");
      if (error) throw error;
      return data.map((c) => ({
        id: c.id,
        fecha: c.fecha,
        valor: c.valor,
        bolsaId: c.bolsa_id,
        bolsaNombre: c.bolsa?.nombre ?? null,
        sumaPresupuesto: c.suma_presupuesto,
      }));
    },
  });
}

export type DatosPrestamo = {
  valor: number;
  fecha: string;
  /** Persona elegida; si es nula, la base crea o reactiva la escrita (S1). */
  personaId: string | null;
  personaNombre: string | null;
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
  fechaAcordada: string | null;
  nota: string | null;
};

export type DatosCobro = {
  prestamoId: string;
  valor: number;
  fecha: string;
  bolsaId: string | null;
  sumaPresupuesto: boolean;
};

/** Un préstamo mueve su gasto, la bolsa, el presupuesto, el cierre, los ingresos y las personas. */
function useMutacionPrestamos<T, R>(accion: (datos: T) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSettled: () =>
      Promise.all(
        [
          clavePrestamos,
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

/** Registra un préstamo, o lo edita si trae id (S1, S6). Devuelve el id. */
export const useGuardarPrestamo = () =>
  useMutacionPrestamos(async ({ id, datos }: { id?: string; datos: DatosPrestamo }) => {
    const { data, error } = await supabase.rpc("guardar_prestamo", {
      p_id: id,
      p_valor: datos.valor,
      p_fecha: datos.fecha,
      p_persona_id: datos.personaId ?? undefined,
      p_persona_nombre: datos.personaNombre ?? undefined,
      p_bolsa_id: datos.bolsaId ?? undefined,
      p_medio_id: datos.medioId ?? undefined,
      p_canal_id: datos.canalId ?? undefined,
      p_fecha_acordada: datos.fechaAcordada ?? undefined,
      p_nota: datos.nota ?? undefined,
    });
    if (error) throw error;
    return data;
  });

/** Registra un pago (S3); «Marcar como pagado» lo usa con el saldo completo (S4). */
export const useRegistrarCobro = () =>
  useMutacionPrestamos((d: DatosCobro) =>
    llamar("registrar_cobro", {
      p_prestamo_id: d.prestamoId,
      p_valor: d.valor,
      p_fecha: d.fecha,
      p_bolsa_id: d.bolsaId ?? undefined,
      p_suma_presupuesto: d.sumaPresupuesto,
    }),
  );

/** Marca o desmarca «No recuperado» (S5). */
export const useMarcarNoRecuperado = () =>
  useMutacionPrestamos((d: { id: string; noRecuperado: boolean }) =>
    llamar("marcar_no_recuperado", { p_prestamo_id: d.id, p_no_recuperado: d.noRecuperado }),
  );

export const useEliminarPrestamo = () =>
  useMutacionPrestamos((id: string) => llamar("eliminar_prestamo", { p_prestamo_id: id }));

/**
 * Corrige un pago recibido (S26). Devuelve si el período cerrado de su fecha (o de la que tenía)
 * quedó con sobrante negativo.
 */
export const useEditarCobro = () =>
  useMutacionPrestamos(
    async (d: Omit<DatosCobro, "prestamoId"> & { id: string; fechaAnterior: string }) => {
      await llamar("editar_cobro", {
        p_ingreso_id: d.id,
        p_valor: d.valor,
        p_fecha: d.fecha,
        p_bolsa_id: d.bolsaId ?? undefined,
        p_suma_presupuesto: d.sumaPresupuesto,
      });
      const fechas = [...new Set([d.fecha, d.fechaAnterior])];
      return (await Promise.all(fechas.map(advertenciaSobrante))).some(Boolean);
    },
  );

/** Quita un pago recibido; el saldo del préstamo vuelve a subir (S26). */
export const useEliminarCobro = () =>
  useMutacionPrestamos(async (d: { id: string; fecha: string }) => {
    await llamar("eliminar_cobro", { p_ingreso_id: d.id });
    return advertenciaSobrante(d.fecha);
  });
