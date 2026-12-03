import { descripcionSerie, diasQuincena, frecuenciaDe, opcionDe, usaDiaDelMes } from "./periodicos";

const serie = (frecuencia: Parameters<typeof descripcionSerie>[0]["frecuencia"], extra = {}) => ({
  frecuencia,
  intervalo: 1,
  dia: null,
  fechaInicio: "2026-12-07",
  ...extra,
});

describe("opciones del formulario", () => {
  it("«Personalizada» se vuelve cada N días, semanas o meses, y vuelve", () => {
    expect(frecuenciaDe("personalizada", "semanas")).toBe("cada_n_semanas");
    expect(frecuenciaDe("mensual", "semanas")).toBe("mensual");
    expect(opcionDe("cada_n_dias")).toEqual({ opcion: "personalizada", unidad: "dias" });
    expect(opcionDe("anual")).toEqual({ opcion: "anual", unidad: "meses" });
  });

  it("solo las de meses y la quincenal usan día del mes", () => {
    expect(usaDiaDelMes("mensual")).toBe(true);
    expect(usaDiaDelMes("quincenal")).toBe(true);
    expect(usaDiaDelMes("cada_n_meses")).toBe(true);
    expect(usaDiaDelMes("semanal")).toBe(false);
    expect(usaDiaDelMes("anual")).toBe(false);
  });
});

describe("diasQuincena (3.6)", () => {
  it("D y D+15, o D−15 y D si D+15 pasa de 31", () => {
    expect(diasQuincena(5)).toEqual([5, 20]);
    expect(diasQuincena(16)).toEqual([16, 31]);
    expect(diasQuincena(20)).toEqual([5, 20]);
    expect(diasQuincena(31)).toEqual([16, 31]);
  });
});

describe("descripcionSerie", () => {
  it("semanal usa el día de la semana del inicio", () => {
    expect(descripcionSerie(serie("semanal"), "es")).toEqual({
      clave: "periodicos.serie.semanal",
      valores: { diaSemana: "lunes" },
    });
    expect(descripcionSerie(serie("semanal"), "en").valores).toEqual({ diaSemana: "Monday" });
  });

  it("mensual usa el día guardado o el del inicio", () => {
    expect(descripcionSerie(serie("mensual", { dia: 1 }), "es").valores).toEqual({ dia: 1 });
    expect(descripcionSerie(serie("mensual"), "es").valores).toEqual({ dia: 7 });
  });

  it("quincenal da los dos días", () => {
    expect(descripcionSerie(serie("quincenal", { dia: 20 }), "es").valores).toEqual({
      a: 5,
      b: 20,
    });
  });

  it("anual da el día y el mes del inicio", () => {
    expect(descripcionSerie(serie("anual", { fechaInicio: "2027-03-03" }), "es").valores).toEqual({
      fecha: "3 de marzo",
    });
    expect(descripcionSerie(serie("anual", { fechaInicio: "2027-03-03" }), "en").valores).toEqual({
      fecha: "March 3",
    });
  });

  it("las personalizadas llevan el intervalo como count", () => {
    expect(descripcionSerie(serie("cada_n_dias", { intervalo: 3 }), "es")).toEqual({
      clave: "periodicos.serie.cada_n_dias",
      valores: { count: 3 },
    });
    expect(
      descripcionSerie(serie("cada_n_meses", { intervalo: 2, dia: 15 }), "es").valores,
    ).toEqual({ count: 2, dia: 15 });
  });
});
