import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import {
  DialogoAjustarPendiente,
  DialogoOmitirPendiente,
} from "@/components/shared/DialogosPendiente";
import { useConfirmarRapido, type DatosPendiente } from "@/components/shared/pendiente";
import type { Gasto } from "@/datos/gastos";
import { useCuotasPendientes, type CuotaPendiente } from "@/datos/deudas";
import { usePendientes } from "@/datos/periodicos";
import { DialogoDetalleGasto } from "@/features/gastos/components/DialogoDetalleGasto";
import { DialogoEliminarGasto } from "@/features/gastos/components/DialogoEliminarGasto";
import { DialogoConfirmarCuota } from "@/features/deudas/components/DialogoConfirmarCuota";
import { FormularioDeuda, type InicialDeuda } from "@/features/deudas/components/FormularioDeuda";
import { useConfirmarCuotaRapido } from "@/features/deudas/confirmar";
import { FormularioGasto } from "@/features/gastos/components/FormularioGasto";
import {
  DialogoDeshacerCuota,
  DialogoEliminarAbono,
} from "@/features/deudas/components/DialogosCorreccion";
import {
  FormularioPrestamo,
  type InicialPrestamo,
} from "@/features/prestamos/components/FormularioPrestamo";
import type { AccionGasto } from "@/features/gastos/components/ListaGastos";

type Abierta =
  | { accion: "nuevo" }
  | { accion: "prestamo"; inicial: InicialPrestamo }
  | { accion: "tarjeta"; inicial: InicialDeuda }
  | { accion: "cuota"; cuota: CuotaPendiente }
  | { accion: Exclude<AccionGasto, "confirmar" | "ver_modulo">; gasto: Gasto }
  | null;

type Opciones = {
  hoy: string;
  /** Con «Registrar» abierto desde la dirección (/gastos/nuevo). */
  nuevoPorRuta?: boolean;
  /** Al cerrar una ventana (por ejemplo, para salir de /gastos/nuevo). */
  alCerrar?: () => void;
};

/**
 * Acciones de un gasto y sus ventanas (formulario, detalle, eliminar, pendientes, cuotas,
 * préstamo o tarjeta desde el formulario). Las usan Gastos e Inicio (Etapa 11, S5).
 */
export function useAccionesGasto({ hoy, nuevoPorRuta = false, alCerrar }: Opciones) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState<Abierta>(null);
  // El valor de la regla hoy sale de la lista de pendientes («La regla dice $X», S8).
  const pendientes = usePendientes();
  const { confirmar } = useConfirmarRapido();
  // Las cuotas pendientes se confirman con su función propia (Etapa 9, S14 y S15).
  const cuotas = useCuotasPendientes();
  const confirmarCuota = useConfirmarCuotaRapido();
  const cuotaDe = (g: Gasto) => cuotas.data?.find((c) => c.id === g.id);

  const comoPendiente = (g: Gasto): DatosPendiente => ({
    id: g.id,
    titulo: g.titulo,
    fecha: g.fecha,
    valor: g.valor,
    frecuencia: g.reglaFrecuencia,
    origenNombre: g.origenNombre,
    valorRegla: pendientes.data?.find((p) => p.id === g.id)?.valorRegla,
  });

  const elegir = (accion: AccionGasto, gasto: Gasto) => {
    if (accion === "ver_modulo") {
      const destino = gasto.prestamoId
        ? `/prestamos?ver=${gasto.prestamoId}`
        : `/deudas?ver=${gasto.deudaId}`;
      return void navigate(destino);
    }
    const cuota = gasto.deudaId ? cuotaDe(gasto) : undefined;
    if (gasto.deudaId && gasto.estado === "pendiente") {
      // Sin la lista de cuotas (cargando o con error) no se puede confirmar: se avisa.
      if (!cuota) return void toast.error(t("deudas.avisos.noConfirmada"));
      return accion === "confirmar"
        ? confirmarCuota(cuota)
        : setAbierta({ accion: "cuota", cuota });
    }
    if (accion === "confirmar") return confirmar(comoPendiente(gasto));
    setAbierta({ accion, gasto });
  };

  const ventana: Abierta = nuevoPorRuta && !abierta ? { accion: "nuevo" } : abierta;
  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    alCerrar?.();
  };

  const ventanas: ReactNode = (
    <>
      {ventana?.accion === "nuevo" && (
        <FormularioGasto
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          modo="nuevo"
          alEsPrestamo={(inicial) => setAbierta({ accion: "prestamo", inicial })}
          alEsTarjeta={({ valor, fecha, titulo }) =>
            setAbierta({
              accion: "tarjeta",
              inicial: { tipo: "tarjeta", total: valor, fecha, titulo },
            })
          }
        />
      )}
      {ventana?.accion === "tarjeta" && (
        <FormularioDeuda abierta alCambiar={cerrar} hoy={hoy} inicial={ventana.inicial} />
      )}
      {ventana?.accion === "prestamo" && (
        <FormularioPrestamo abierta alCambiar={cerrar} hoy={hoy} inicial={ventana.inicial} />
      )}
      {(ventana?.accion === "editar" || ventana?.accion === "duplicar") && (
        <FormularioGasto
          key={`${ventana.accion}-${ventana.gasto.id}`}
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          modo={ventana.accion}
          gasto={ventana.gasto}
          alEliminar={
            ventana.accion === "editar"
              ? () => setAbierta({ accion: "eliminar", gasto: ventana.gasto })
              : undefined
          }
        />
      )}
      {ventana?.accion === "detalle" && (
        <DialogoDetalleGasto
          abierta
          alCambiar={cerrar}
          gasto={ventana.gasto}
          alEditar={() => setAbierta({ accion: "editar", gasto: ventana.gasto })}
          alDuplicar={() => setAbierta({ accion: "duplicar", gasto: ventana.gasto })}
        />
      )}
      {ventana?.accion === "eliminar" && (
        <DialogoEliminarGasto abierta alCambiar={cerrar} gasto={ventana.gasto} />
      )}
      {ventana?.accion === "ajustar" && (
        <DialogoAjustarPendiente
          abierta
          alCambiar={cerrar}
          pendiente={comoPendiente(ventana.gasto)}
        />
      )}
      {ventana?.accion === "cuota" && (
        <DialogoConfirmarCuota abierta alCambiar={cerrar} cuota={ventana.cuota} />
      )}
      {ventana?.accion === "omitir" && (
        <DialogoOmitirPendiente
          abierta
          alCambiar={cerrar}
          pendiente={comoPendiente(ventana.gasto)}
        />
      )}
      {ventana?.accion === "deshacer_cuota" && (
        <DialogoDeshacerCuota
          abierta
          alCambiar={cerrar}
          cuota={{
            gastoId: ventana.gasto.id,
            numero: ventana.gasto.cuotaNumero ?? 0,
            numCuotas: ventana.gasto.numCuotas ?? 0,
            fecha: ventana.gasto.fecha,
            valor: ventana.gasto.valor,
          }}
        />
      )}
      {ventana?.accion === "eliminar_abono" && (
        <DialogoEliminarAbono
          abierta
          alCambiar={cerrar}
          abono={{
            gastoId: ventana.gasto.id,
            fecha: ventana.gasto.fecha,
            valor: ventana.gasto.valor,
          }}
        />
      )}
    </>
  );

  return { elegir, registrar: () => setAbierta({ accion: "nuevo" }), ventanas };
}
