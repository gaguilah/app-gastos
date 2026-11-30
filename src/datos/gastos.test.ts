import { esCredito } from "./gastos";

describe("esCredito", () => {
  it("reconoce Crédito escrito de cualquier forma, y nada más", () => {
    expect(esCredito("Crédito")).toBe(true);
    expect(esCredito(" CREDITO ")).toBe(true);
    expect(esCredito("Débito")).toBe(false);
    expect(esCredito("Crédito Visa")).toBe(false);
  });
});
