import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { CampoLugar, type ValorLugar } from "./CampoLugar";

const resultado = <T,>(data: T) => Promise.resolve({ data, error: null });

function falsoSupabase() {
  Object.assign(supabase, {
    rpc: vi.fn(() =>
      resultado([
        { id: "l1", nombre: "Éxito Calle 80" },
        { id: "l2", nombre: "Éxito Unicentro" },
      ]),
    ),
    from: vi.fn(() => ({
      select: () => ({ in: () => resultado([{ lugar_id: "l1", usos: 12 }]) }),
    })),
  });
}

function abrir() {
  const alCambiar = vi.fn();
  function Prueba() {
    const [valor, setValor] = useState<ValorLugar>({ id: null, nombre: "" });
    return (
      <CampoLugar
        etiqueta="Lugar"
        valor={valor}
        alCambiar={(v) => {
          alCambiar(v);
          setValor(v);
        }}
      />
    );
  }
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <Prueba />
    </QueryClientProvider>,
  );
  return alCambiar;
}

describe("CampoLugar", () => {
  beforeEach(falsoSupabase);

  it("sugiere lugares parecidos con su número de gastos y ofrece crear el escrito", async () => {
    abrir();
    fireEvent.change(screen.getByRole("combobox", { name: "Lugar" }), {
      target: { value: "exito" },
    });
    expect(await screen.findByRole("option", { name: /Éxito Calle 80/ })).toHaveTextContent(
      "12 gastos",
    );
    expect(screen.getByRole("option", { name: /Éxito Unicentro/ })).toHaveTextContent("0 gastos");
    expect(screen.getByRole("option", { name: "Crear «exito»" })).toBeInTheDocument();
  });

  it("no ofrece crear un nombre que ya existe escrito de otra forma", async () => {
    abrir();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "  EXITO calle 80" } });
    await screen.findByRole("option", { name: /Éxito Calle 80/ });
    expect(screen.queryByRole("option", { name: /Crear/ })).not.toBeInTheDocument();
  });

  it("elegir una sugerencia entrega su id; escribir lo borra", async () => {
    const alCambiar = abrir();
    const campo = screen.getByRole("combobox");
    fireEvent.change(campo, { target: { value: "exito" } });
    fireEvent.mouseDown(await screen.findByRole("option", { name: /Éxito Calle 80/ }));
    expect(alCambiar).toHaveBeenLastCalledWith({ id: "l1", nombre: "Éxito Calle 80" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.change(campo, { target: { value: "Éxito Calle 8" } });
    expect(alCambiar).toHaveBeenLastCalledWith({ id: null, nombre: "Éxito Calle 8" });
  });

  it("con el teclado: flechas para moverse y Enter para elegir", async () => {
    const alCambiar = abrir();
    const campo = screen.getByRole("combobox");
    fireEvent.change(campo, { target: { value: "exito" } });
    await screen.findByRole("option", { name: /Éxito Calle 80/ });
    fireEvent.keyDown(campo, { key: "ArrowDown" });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(alCambiar).toHaveBeenLastCalledWith({ id: "l2", nombre: "Éxito Unicentro" });
  });
});
