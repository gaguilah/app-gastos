import { describe, expect, it } from "vitest";
import {
  filasAcumulado,
  montoEje,
  nivelPresupuesto,
  filasExcel,
  nombreArchivo,
  porDiaRestante,
  porcentaje,
  promedioDiario,
  variacion,
} from "./reportes";

const sinEspacioDuro = (s: string) => s.replace(/\s/g, " ");

describe("montoEje", () => {
  it("abrevia millones y miles en español", () => {
    expect(sinEspacioDuro(montoEje(2_845_000, "es"))).toBe("$2,8 M");
    expect(sinEspacioDuro(montoEje(500_000, "es"))).toBe("$500 mil");
    expect(montoEje(0, "es")).toBe("$0");
  });
  it("usa la forma inglesa en inglés", () => {
    expect(montoEje(2_845_000, "en")).toBe("$2.8M");
    expect(montoEje(500_000, "en")).toBe("$500K");
  });
});

describe("porDiaRestante", () => {
  it("el día 15 de 30 reparte el disponible en 16 días, redondeando hacia abajo", () => {
    expect(porDiaRestante(1_215_500, 30, 15)).toBe(75_968);
  });
  it("sin disponible o con el período terminado da 0", () => {
    expect(porDiaRestante(-5_000, 30, 15)).toBe(0);
    expect(porDiaRestante(10_000, 30, 31)).toBe(0);
  });
});

describe("promedioDiario", () => {
  it("divide lo usado entre los días transcurridos", () => {
    expect(promedioDiario(1_984_500, 15)).toBe(132_300);
  });
  it("antes de empezar el período es 0", () => {
    expect(promedioDiario(0, 0)).toBe(0);
  });
});

describe("variacion", () => {
  it("da el cambio con un decimal", () => {
    expect(variacion(1_984_500, 1_742_000)).toBe(13.9);
    expect(variacion(50, 100)).toBe(-50);
  });
  it("sin período anterior no hay variación", () => {
    expect(variacion(100, 0)).toBeNull();
  });
});

describe("porcentaje", () => {
  it("redondea al entero y tolera total 0", () => {
    expect(porcentaje(780_000, 1_984_500)).toBe(39);
    expect(porcentaje(5, 0)).toBe(0);
  });
});

describe("filasAcumulado", () => {
  it("un día por fila; lo que falta queda en null", () => {
    const anterior = [1, 2, 3, 4].map((dia) => ({ dia, usado: dia * 2 }));
    expect(filasAcumulado(3, [{ dia: 1, usado: 10 }], anterior)).toEqual([
      { dia: 1, actual: 10, anterior: 2 },
      { dia: 2, actual: null, anterior: 4 },
      { dia: 3, actual: null, anterior: 6 },
    ]);
  });
  it("sin anterior, la columna queda vacía", () => {
    expect(filasAcumulado(1, [], null)).toEqual([{ dia: 1, actual: null, anterior: null }]);
  });
});

describe("nombreArchivo", () => {
  it("lleva el rango del período", () => {
    expect(nombreArchivo("gastos", "2026-12-01", "2026-12-31", "xlsx")).toBe(
      "gastos-2026-12-01_2026-12-31.xlsx",
    );
  });
});

describe("nivelPresupuesto", () => {
  it("normal bajo el 70 %, advertencia desde el 70 % y superado pasado el 100 %", () => {
    expect(nivelPresupuesto(69)).toBe("normal");
    expect(nivelPresupuesto(70)).toBe("advertencia");
    expect(nivelPresupuesto(100)).toBe("advertencia");
    expect(nivelPresupuesto(101)).toBe("superado");
  });
});

describe("filasExcel", () => {
  const gasto = {
    fecha: "2026-12-03",
    titulo: "Almuerzo",
    categoria: "Alimentación",
    subcategoria: "Restaurantes",
    lugar: "Crepes",
    origen: "Nequi",
    canal: null,
    valor: 35000,
    descripcion: null,
  };

  it("conserva el orden recibido, una columna por campo, y suma el total", () => {
    const { filas, total } = filasExcel([
      gasto,
      { ...gasto, fecha: "2026-12-01", titulo: "Taxi", valor: 12000, subcategoria: null },
    ]);
    expect(filas).toEqual([
      [
        "2026-12-03",
        "Almuerzo",
        "Alimentación",
        "Restaurantes",
        "Crepes",
        "Nequi",
        null,
        35000,
        null,
      ],
      ["2026-12-01", "Taxi", "Alimentación", null, "Crepes", "Nequi", null, 12000, null],
    ]);
    expect(total).toBe(47000);
  });

  it("sin gastos no hay filas y el total es cero", () => {
    expect(filasExcel([])).toEqual({ filas: [], total: 0 });
  });
});
