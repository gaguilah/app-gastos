import { filtrosIniciales } from "@/datos/gastos";
import { filtrosActivos, filtrosAUrl, filtrosDeUrl } from "./filtrosUrl";

describe("filtros en la URL", () => {
  it("sin parámetros son los iniciales: este período, por fecha", () => {
    expect(filtrosDeUrl(new URLSearchParams())).toEqual(filtrosIniciales);
  });

  it("ida y vuelta conserva todos los filtros", () => {
    const f = {
      ...filtrosIniciales,
      periodo: "rango" as const,
      desde: "2026-10-01",
      hasta: "2026-11-15",
      categorias: ["ali", "tra"],
      formas: ["bre"],
      lugarId: "exi",
      montoMin: 20_000,
      montoMax: 50_000,
      texto: "café",
      orden: "valor" as const,
    };
    expect(filtrosDeUrl(filtrosAUrl(f))).toEqual(f);
    expect(filtrosAUrl(filtrosIniciales).toString()).toBe("");
  });

  it("ignora lo inválido: período desconocido, montos no enteros y rango incompleto", () => {
    const f = filtrosDeUrl(
      new URLSearchParams("periodo=rango&desde=2026-11-10&min=-5&max=1.5&orden=x"),
    );
    expect(f.periodo).toBe("este");
    expect(f.desde).toBeNull();
    expect(f.montoMin).toBeNull();
    expect(f.montoMax).toBeNull();
    expect(f.orden).toBe("fecha");
    expect(filtrosDeUrl(new URLSearchParams("periodo=siempre")).periodo).toBe("este");
  });

  it("cuenta los grupos activos, sin período ni búsqueda", () => {
    expect(filtrosActivos({ ...filtrosIniciales, texto: "x", periodo: "anio" })).toBe(0);
    expect(
      filtrosActivos({ ...filtrosIniciales, categorias: ["a", "b"], montoMax: 10, lugarId: "l" }),
    ).toBe(3);
  });
});
