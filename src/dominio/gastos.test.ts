import { agruparPorDia, detalleGasto } from "./gastos";

describe("agruparPorDia", () => {
  it("agrupa los días consecutivos con su total y conserva el orden", () => {
    const dias = agruparPorDia([
      { fecha: "2026-11-25", valor: 28_000 },
      { fecha: "2026-11-25", valor: 14_500 },
      { fecha: "2026-11-24", valor: 186_400 },
    ]);
    expect(dias.map((d) => [d.fecha, d.total, d.gastos.length])).toEqual([
      ["2026-11-25", 42_500, 2],
      ["2026-11-24", 186_400, 1],
    ]);
  });

  it("los pendientes salen en su día pero no suman en el total (S10)", () => {
    const dias = agruparPorDia([
      { fecha: "2026-11-25", valor: 28_000, estado: "confirmado" },
      { fecha: "2026-11-25", valor: 120_000, estado: "pendiente" },
      { fecha: "2026-11-24", valor: 85_000, estado: "pendiente" },
    ]);
    expect(dias.map((d) => [d.fecha, d.total, d.gastos.length])).toEqual([
      ["2026-11-25", 28_000, 2],
      ["2026-11-24", 0, 1],
    ]);
  });

  it("sin gastos no hay días", () => {
    expect(agruparPorDia([])).toEqual([]);
  });
});

describe("detalleGasto", () => {
  it("une lugar, origen y canal sin las partes vacías", () => {
    expect(
      detalleGasto({ lugarNombre: "La Puerta Falsa", origenNombre: "Nequi", canalNombre: "Bre-B" }),
    ).toBe("La Puerta Falsa · Nequi · Bre-B");
    expect(detalleGasto({ lugarNombre: null, origenNombre: "Efectivo", canalNombre: null })).toBe(
      "Efectivo",
    );
    expect(
      detalleGasto({ lugarNombre: null, origenNombre: "Efectivo", canalNombre: null }, "Sin lugar"),
    ).toBe("Sin lugar · Efectivo");
  });
});
