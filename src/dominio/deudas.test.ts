import { proyectarAbono, valorCuotaSugerido } from "./deudas";

describe("valorCuotaSugerido", () => {
  it("divide el total entre las cuotas hacia abajo (la última lleva la diferencia)", () => {
    expect(valorCuotaSugerido(1200000, 12)).toBe(100000);
    expect(valorCuotaSugerido(1000000, 3)).toBe(333333);
  });

  it("sin total o sin cuotas no sugiere nada", () => {
    expect(valorCuotaSugerido(0, 12)).toBeNull();
    expect(valorCuotaSugerido(1000, 0)).toBeNull();
  });
});

describe("proyectarAbono", () => {
  const base = { saldo: 1000000, valorCuota: 100000, restantes: 10, proximaCuota: "2026-12-10" };

  it("reducir el plazo: misma cuota, menos cuotas, la última lleva la diferencia", () => {
    expect(proyectarAbono({ ...base, abono: 300000, modo: "plazo" })).toEqual({
      saldo: 700000,
      cuotas: 7,
      valorCuota: 100000,
      ultimaCuota: "2027-06-10",
    });
    expect(proyectarAbono({ ...base, abono: 250000, modo: "plazo" })).toMatchObject({
      cuotas: 8,
      ultimaCuota: "2027-07-10",
    });
  });

  it("reducir el plazo no deja una cuota de $1 por el redondeo del plan", () => {
    expect(
      proyectarAbono({ ...base, saldo: 1000000, valorCuota: 333333, abono: 333333, modo: "plazo" }),
    ).toMatchObject({ saldo: 666667, cuotas: 2, valorCuota: 333333 });
  });

  it("reducir la cuota: mismas cuotas, menor valor hacia abajo", () => {
    expect(proyectarAbono({ ...base, abono: 300000, modo: "cuota" })).toEqual({
      saldo: 700000,
      cuotas: 10,
      valorCuota: 70000,
      ultimaCuota: "2027-09-10",
    });
  });

  it("abonar todo el saldo deja la deuda sin cuotas", () => {
    expect(proyectarAbono({ ...base, abono: 1000000, modo: "plazo" })).toEqual({
      saldo: 0,
      cuotas: 0,
      valorCuota: 0,
      ultimaCuota: null,
    });
  });

  it("el día 31 cae en el último día de los meses cortos", () => {
    expect(
      proyectarAbono({
        saldo: 400000,
        valorCuota: 100000,
        restantes: 4,
        proximaCuota: "2027-01-31",
        abono: 100000,
        modo: "plazo",
      }).ultimaCuota,
    ).toBe("2027-03-31");
    expect(
      proyectarAbono({
        saldo: 300000,
        valorCuota: 100000,
        restantes: 3,
        proximaCuota: "2027-01-31",
        abono: 100000,
        modo: "plazo",
      }).ultimaCuota,
    ).toBe("2027-02-28");
  });
});
