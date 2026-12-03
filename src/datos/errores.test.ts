import { claveErrorDatos, clavesErrorServidor } from "./errores";
import i18n from "@/i18n";

describe("claveErrorDatos", () => {
  it("una clave conocida de una función SQL da su texto propio", () => {
    expect(claveErrorDatos({ code: "P0001", message: "categoria.sistema" })).toBe(
      "errores.servidor.categoria_sistema",
    );
    expect(claveErrorDatos({ code: "P0002", message: "lugar.no_existe" })).toBe(
      "errores.servidor.lugar_no_existe",
    );
  });

  it("un nombre normalizado repetido da el mensaje de nombre repetido", () => {
    expect(claveErrorDatos({ code: "23505", message: "duplicate key" })).toBe(
      "errores.nombreRepetido",
    );
  });

  it("un número de tarjeta en el nombre de una persona dice que no se guardan", () => {
    const mensaje =
      'new row for relation "personas" violates check constraint "personas_nombre_check"';
    expect(claveErrorDatos({ code: "23514", message: mensaje })).toBe("errores.numeroTarjeta");
    expect(claveErrorDatos({ code: "23514", message: "otra regla" })).toBe("errores.datoInvalido");
  });

  it("4 dígitos seguidos en una tarjeta o en una deuda dicen que no se guardan datos de tarjetas", () => {
    const tarjeta =
      'new row for relation "personas" violates check constraint "personas_tarjeta_digitos_check"';
    const deuda =
      'new row for relation "deudas" violates check constraint "deudas_nota_digitos_check"';
    expect(claveErrorDatos({ code: "23514", message: tarjeta })).toBe(
      "errores.servidor.persona_digitos_tarjeta",
    );
    expect(claveErrorDatos({ code: "23514", message: deuda })).toBe(
      "errores.servidor.deuda_digitos",
    );
  });

  it("sin red", () => {
    expect(claveErrorDatos(new TypeError("Failed to fetch"))).toBe("errores.sinRed");
  });

  it("un texto desconocido del servidor nunca se muestra crudo", () => {
    expect(claveErrorDatos({ code: "P0001", message: "otra cosa" })).toBe("errores.desconocido");
    expect(claveErrorDatos({ code: "XX000", message: "boom" })).toBe("errores.desconocido");
    expect(claveErrorDatos("raro")).toBe("errores.desconocido");
  });
});

describe("las claves de error de datos existen en los dos idiomas", () => {
  it.each([
    ...clavesErrorServidor,
    "errores.sinRed",
    "errores.desconocido",
    "errores.nombreRepetido",
    "errores.datoInvalido",
    "errores.numeroTarjeta",
    "errores.sinPermiso",
  ])("%s", (clave) => {
    expect(i18n.exists(clave, { lng: "es" })).toBe(true);
    expect(i18n.exists(clave, { lng: "en" })).toBe(true);
  });
});
