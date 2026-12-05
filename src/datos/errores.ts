// Errores de la base de datos traducidos a claves de i18n. Nunca se muestra el texto crudo.
// Las funciones de las Etapas 3, 5, 6, 6A, 7, 8 y 9 lanzan P0001 (regla) o P0002 (no existe) con una clave.

/** Claves que lanzan las funciones SQL y que tienen texto en errores.servidor. */
const clavesServidor = [
  "lugar.nombre_vacio",
  "lugar.no_existe",
  "persona.nombre_vacio",
  "persona.tipo_invalido",
  "persona.no_existe",
  "forma_pago.no_existe",
  "categoria.no_existe",
  "categoria.sistema",
  "unir.mismo",
  "unir.tipo_distinto",
  "unir.clase_distinta",
  "duplicado.entidad_invalida",
  "duplicado.no_existe",
  "bolsa.no_existe",
  "bolsa.nombre_repetido",
  "bolsa.en_uso_por_reglas",
  "movimiento.valor_invalido",
  "traslado.misma_bolsa",
  "periodo.dia_invalido",
  "periodo.no_existe",
  "periodo.abierto",
  "salario.con_bolsa",
  "salario.monto_invalido",
  "salario.duplicado",
  "ingreso.no_existe",
  "sobrante.origen_invalido",
  "sobrante.destino_invalido",
  "sobrante.insuficiente",
  "destino.no_existe",
  "ajuste.saldo_invalido",
  "meta.no_existe",
  "meta.monto_invalido",
  "meta.fecha_invalida",
  "meta.saldo_insuficiente",
  "aporte.meta_negativa",
  "aporte.fecha_invalida",
  "meta.destino_requerido",
  "aporte.origen_invalido",
  "aporte.afecta_desde_bolsa",
  "aporte.no_existe",
  "retiro.no_existe",
  "retiro.fecha_invalida",
  "pendiente.ya_confirmado",
  "pendiente.no_pendiente",
  "pendiente.no_omitible",
  "regla.no_existe",
  "regla.terminada",
  "regla.titulo_vacio",
  "regla.valor_invalido",
  "regla.frecuencia_invalida",
  "regla.intervalo_invalido",
  "regla.dia_invalido",
  "regla.repeticiones_invalidas",
  "regla.inicio_invalido",
  "regla.origen_invalido",
  "regla.canal_invalido",
  "regla.categoria_invalida",
  "gasto.pendiente",
  "gasto.titulo_vacio",
  "gasto.valor_invalido",
  "gasto.fecha_invalida",
  "gasto.origen_invalido",
  "gasto.canal_invalido",
  "gasto.categoria_invalida",
  "gasto.no_existe",
  "gasto.de_otro_modulo",
  "gasto.es_ajuste",
  "filtro.periodo_invalido",
  "prestamo.no_existe",
  "prestamo.valor_invalido",
  "prestamo.monto_menor_cobrado",
  "prestamo.fecha_invalida",
  "prestamo.fecha_acordada_invalida",
  "prestamo.origen_invalido",
  "prestamo.canal_invalido",
  "prestamo.persona_invalida",
  "prestamo.persona_vacia",
  "prestamo.persona_otro_tipo",
  "prestamo.no_recuperado",
  "prestamo.pago_excede_saldo",
  "prestamo.fecha_pago_invalida",
  "prestamo.bolsa_invalida",
  "prestamo.ya_pagado",
  "deuda.no_existe",
  "deuda.tipo_invalido",
  "deuda.titulo_vacio",
  "deuda.digitos",
  "deuda.fecha_invalida",
  "deuda.total_invalido",
  "deuda.cuotas_invalidas",
  "deuda.valor_cuota_invalido",
  "deuda.dia_invalido",
  "deuda.cuotas_exceden_total",
  "deuda.total_menor_pagado",
  "deuda.origen_invalido",
  "deuda.canal_invalido",
  "deuda.persona_invalida",
  "deuda.persona_vacia",
  "deuda.persona_otro_tipo",
  "deuda.cuotas_pagadas_invalidas",
  "deuda.recibido_tarjeta",
  "deuda.recibido_invalido",
  "deuda.bolsa_invalida",
  "deuda.pago_excede_saldo",
  "deuda.abono_invalido",
  "deuda.abono_excede_saldo",
  "deuda.fecha_abono_invalida",
  "deuda.modo_invalido",
  "prestamo.pago_no_existe",
  "deuda.cuota_no_confirmada",
  "deuda.no_ultima_cuota",
  "deuda.cuota_anterior_pendiente",
  "deuda.abono_no_existe",
  "deuda.recibido_no_existe",
  "persona.digitos_tarjeta",
] as const;

type ErrorPostgrest = { code?: unknown; message?: unknown };

function esErrorPostgrest(error: unknown): error is ErrorPostgrest {
  return typeof error === "object" && error !== null && "code" in error;
}

export function claveErrorDatos(error: unknown): string {
  if (error instanceof TypeError) return "errores.sinRed";
  if (!esErrorPostgrest(error)) return "errores.desconocido";
  const { code, message } = error;
  if ((code === "P0001" || code === "P0002") && typeof message === "string") {
    const clave = clavesServidor.find((c) => c === message);
    if (clave) return `errores.servidor.${clave.replace(".", "_")}`;
  }
  if (code === "23505") return "errores.nombreRepetido";
  // personas_nombre_check rechaza 13 o más dígitos seguidos: nunca números de tarjeta (3.8).
  if (
    code === "23514" &&
    typeof message === "string" &&
    message.includes("personas_nombre_check")
  ) {
    return "errores.numeroTarjeta";
  }
  // Sin 4 dígitos seguidos en una tarjeta ni en el título o la nota de una deuda (Etapa 9, S10).
  if (code === "23514" && typeof message === "string") {
    if (message.includes("personas_tarjeta_digitos_check"))
      return "errores.servidor.persona_digitos_tarjeta";
    if (/deudas_(titulo|nota)_digitos_check/.test(message)) return "errores.servidor.deuda_digitos";
  }
  if (code === "23514") return "errores.datoInvalido";
  if (code === "42501") return "errores.sinPermiso";
  return "errores.desconocido";
}

export const clavesErrorServidor = clavesServidor.map(
  (c) => `errores.servidor.${c.replace(".", "_")}`,
);

/** Nombre normalizado repetido (restricción única): la pantalla puede ofrecer unir. */
export const esNombreRepetido = (error: unknown) =>
  esErrorPostgrest(error) && error.code === "23505";
