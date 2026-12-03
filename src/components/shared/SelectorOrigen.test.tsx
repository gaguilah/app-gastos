import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { SelectorOrigen, type ValorOrigen } from "./SelectorOrigen";

const resultado = <T,>(data: T) => Promise.resolve({ data, error: null });

function falsoSupabase() {
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => {
      if (tabla === "formas_pago")
        return {
          select: () => ({
            eq: () => ({
              in: () =>
                resultado([
                  { id: "m1", nombre: "Débito", clase: "medio" },
                  { id: "m2", nombre: "Crédito", clase: "medio", clave_sistema: "credito" },
                  { id: "m3", nombre: "Transferencia", clase: "medio" },
                  { id: "c1", nombre: "Bre-B", clase: "canal" },
                  { id: "f1", nombre: "Efectivo", clase: "bolsa" },
                ]),
            }),
          }),
        };
      if (tabla === "saldos_bolsa")
        return { select: () => resultado([{ bolsa_id: "b1", saldo: 35000 }]) };
      if (tabla === "uso_bolsas") return { select: () => resultado([]) };
      return {
        select: () => ({
          not: () => ({ eq: () => resultado([{ id: "b1", nombre: "Efectivo" }]) }),
        }),
      };
    }),
  });
}

const vacio: ValorOrigen = { bolsaId: null, medioId: null, canalId: null };

function abrir(valor: ValorOrigen = vacio, salida?: number) {
  const alCambiar = vi.fn();
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <SelectorOrigen valor={valor} alCambiar={alCambiar} salida={salida} />
    </QueryClientProvider>,
  );
  return alCambiar;
}

describe("SelectorOrigen", () => {
  beforeEach(falsoSupabase);

  it("ofrece bolsas con saldo y medios directos, sin Crédito (S1)", async () => {
    abrir();
    expect(await screen.findByRole("radio", { name: /Efectivo/ })).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: "Débito" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Transferencia" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Crédito" })).not.toBeInTheDocument();
  });

  it("elegir un medio quita la bolsa y al revés; el canal se conserva", async () => {
    const alCambiar = abrir({ bolsaId: "b1", medioId: null, canalId: "c1" });
    fireEvent.click(await screen.findByRole("radio", { name: "Débito" }));
    expect(alCambiar).toHaveBeenLastCalledWith({ bolsaId: null, medioId: "m1", canalId: "c1" });
  });

  it("el canal es opcional: «Ninguno» lo quita", async () => {
    const alCambiar = abrir({ bolsaId: null, medioId: "m1", canalId: "c1" });
    fireEvent.click(await screen.findByRole("radio", { name: "Ninguno" }));
    expect(alCambiar).toHaveBeenLastCalledWith({ bolsaId: null, medioId: "m1", canalId: null });
  });

  it("avisa si la bolsa elegida queda en negativo", async () => {
    abrir({ bolsaId: "b1", medioId: null, canalId: null }, 48000);
    expect(await screen.findByText(/Efectivo quedaría en −\$13\.000/)).toBeInTheDocument();
  });
});
