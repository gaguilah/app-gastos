import { normalizarParaComparar } from "./texto";

describe("normalizarParaComparar", () => {
  it("quita tildes, mayúsculas y espacios extra como normalizar_nombre", () => {
    expect(normalizarParaComparar("  ÉXITO   Calle 80 ")).toBe("exito calle 80");
    expect(normalizarParaComparar("Crédito")).toBe("credito");
    expect(normalizarParaComparar("Ñame")).toBe("name");
  });
});
