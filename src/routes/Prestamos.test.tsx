import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { ponerMovil } from "@/test/setup";
import { Prestamos } from "./Prestamos";

const prestamo = (extra: Record<string, unknown>) => ({
  fecha_acordada: null,
  no_recuperado: false,
  cobrado: 0,
  nota: null,
  bolsa_id: "efe",
  medio_id: null,
  canal_id: null,
  origen_nombre: "Efectivo",
  canal_nombre: null,
  cobros: 0,
  created_at: "2026-11-01T00:00:00Z",
  ...extra,
});

const tablas: Record<string, unknown> = {
  bolsas: [
    { id: "efe", nombre: "Efectivo" },
    { id: "neq", nombre: "Nequi" },
  ],
  saldos_bolsa: [
    { bolsa_id: "efe", saldo: 100_000 },
    { bolsa_id: "neq", saldo: 50_000 },
  ],
  uso_bolsas: [],
  formas_pago: [
    { id: "deb", nombre: "Débito / Transferencia", clase: "medio", clave_sistema: null },
    { id: "cre", nombre: "Crédito", clase: "medio", clave_sistema: "credito" },
  ],
  personas: [
    { id: "and", nombre: "Andrés" },
    { id: "lau", nombre: "Laura" },
  ],
  ingresos: [
    {
      id: "c1",
      fecha: "2026-11-20",
      valor: 50_000,
      bolsa_id: "neq",
      suma_presupuesto: true,
      bolsa: { nombre: "Nequi" },
    },
  ],
};

let prestamos: unknown[];
const rpc = vi.fn();

function falsoSupabase() {
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const consulta = (tabla: string) => {
    const datos = () => (tabla === "prestamos_lista" ? prestamos : tablas[tabla]);
    const cadena = Object.assign(ok(datos()), {
      eq: () => cadena,
      in: () => cadena,
      not: () => cadena,
      order: () => cadena,
    });
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation(() => ok("nuevo")),
  });
}

function abrir(ruta = "/prestamos") {
  const router = createMemoryRouter([{ path: "/prestamos", Component: Prestamos }], {
    initialEntries: [ruta],
  });
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const llamada = (nombre: string) => rpc.mock.calls.find(([n]) => n === nombre)?.[1];

const abrirMenu = async (nombre: string) =>
  fireEvent.pointerDown(await screen.findByRole("button", { name: nombre }), {
    button: 0,
    ctrlKey: false,
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-25T15:00:00Z") });
  prestamos = [
    prestamo({
      id: "p1",
      persona_id: "and",
      persona_nombre: "Andrés",
      monto: 200_000,
      fecha: "2026-11-10",
      fecha_acordada: "2026-12-15",
      cobrado: 50_000,
      saldo: 150_000,
      estado: "parcial",
      cobros: 1,
    }),
    prestamo({
      id: "p2",
      persona_id: "lau",
      persona_nombre: "Laura",
      monto: 80_000,
      fecha: "2026-11-24",
      saldo: 80_000,
      estado: "pendiente",
    }),
    prestamo({
      id: "p3",
      persona_id: "car",
      persona_nombre: "Carlos",
      monto: 30_000,
      fecha: "2026-10-02",
      no_recuperado: true,
      saldo: 30_000,
      estado: "no_recuperado",
    }),
  ];
  falsoSupabase();
});
afterEach(() => {
  vi.useRealTimers();
  ponerMovil(false);
});

describe("Préstamos que hago", () => {
  it("muestra lo que falta por cobrar de los abiertos y la tabla con su estado", async () => {
    abrir();
    expect(await screen.findByText("Por cobrar $230.000 · 2 abiertos")).toBeVisible();
    const filas = screen.getAllByRole("row").slice(1);
    expect(within(filas[0]!).getByText("Andrés")).toBeVisible();
    expect(within(filas[0]!).getByText("Acordado para el 15 dic")).toBeVisible();
    expect(within(filas[0]!).getByText("$150.000")).toBeVisible();
    expect(within(filas[0]!).getByText("Parcial")).toBeVisible();
    expect(within(filas[1]!).getByText("Ayer")).toBeVisible();
    expect(within(filas[2]!).getByText("No recuperado")).toBeVisible();
  });

  it("Registrar pago muestra el saldo que quedaría y envía la bolsa y «Suma al presupuesto»", async () => {
    abrir();
    await abrirMenu("Acciones de «Andrés»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Registrar pago" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar pago de Andrés" });
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "30.000" },
    });
    expect(within(dialogo).getByText("Quedaría un saldo de $120.000.")).toBeVisible();
    fireEvent.click(await within(dialogo).findByRole("radio", { name: /Nequi/ }));
    expect(within(dialogo).getByRole("checkbox", { name: "Suma al presupuesto" })).toBeChecked();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Registrar pago" }));
    await waitFor(() =>
      expect(llamada("registrar_cobro")).toEqual({
        p_prestamo_id: "p1",
        p_valor: 30_000,
        p_fecha: "2026-11-25",
        p_bolsa_id: "neq",
        p_suma_presupuesto: true,
      }),
    );
  });

  it("un pago mayor que el saldo no se envía", async () => {
    abrir();
    await abrirMenu("Acciones de «Laura»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Registrar pago" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar pago de Laura" });
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "90.000" },
    });
    fireEvent.click(within(dialogo).getByRole("radio", { name: /Ninguna bolsa/ }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Registrar pago" }));
    expect(
      await within(dialogo).findByText("El pago no puede ser mayor que el saldo."),
    ).toBeVisible();
    expect(llamada("registrar_cobro")).toBeUndefined();
  });

  it("Marcar como pagado abre el pago con el saldo completo y sin bolsa si así se elige", async () => {
    abrir();
    await abrirMenu("Acciones de «Laura»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Marcar como pagado" }));
    const dialogo = await screen.findByRole("dialog", { name: "Marcar como pagado · Laura" });
    expect(within(dialogo).getByLabelText("Valor recibido")).toHaveValue("80.000");
    expect(within(dialogo).getByText("El préstamo queda pagado.")).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("radio", { name: /Ninguna bolsa/ }));
    fireEvent.click(within(dialogo).getByRole("checkbox", { name: "Suma al presupuesto" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Registrar pago" }));
    await waitFor(() =>
      expect(llamada("registrar_cobro")).toEqual({
        p_prestamo_id: "p2",
        p_valor: 80_000,
        p_fecha: "2026-11-25",
        p_bolsa_id: undefined,
        p_suma_presupuesto: false,
      }),
    );
  });

  it("no recuperado pide confirmación y se deshace con «Volver a por cobrar»", async () => {
    abrir();
    await abrirMenu("Acciones de «Laura»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Marcar como no recuperado" }));
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Marcar el préstamo de Laura como no recuperado?",
    });
    expect(within(dialogo).getByText(/El saldo de \$80\.000 queda como pérdida/)).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Marcar como no recuperado" }));
    await waitFor(() =>
      expect(llamada("marcar_no_recuperado")).toEqual({
        p_prestamo_id: "p2",
        p_no_recuperado: true,
      }),
    );

    rpc.mockClear();
    await abrirMenu("Acciones de «Carlos»");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Registrar pago" })).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Volver a por cobrar" }));
    await waitFor(() =>
      expect(llamada("marcar_no_recuperado")).toEqual({
        p_prestamo_id: "p3",
        p_no_recuperado: false,
      }),
    );
  });

  it("eliminar explica que se quitan el préstamo y sus pagos y que la persona se conserva", async () => {
    abrir();
    await abrirMenu("Acciones de «Andrés»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Eliminar el préstamo de Andrés?",
    });
    expect(
      within(dialogo).getByText(
        "Se quitan el préstamo de $200.000 y su pago de $50.000; la bolsa y el presupuesto quedan como antes. La persona se conserva.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar préstamo" }));
    await waitFor(() => expect(llamada("eliminar_prestamo")).toEqual({ p_prestamo_id: "p1" }));
  });

  it("el detalle muestra el avance y los pagos recibidos", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Andrés/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Andrés" });
    expect(within(dialogo).getByText("Te han pagado $50.000 de $200.000.")).toBeVisible();
    expect(await within(dialogo).findByText("+$50.000")).toBeVisible();
    expect(within(dialogo).getByText("Nequi")).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Registrar pago" }));
    expect(await screen.findByRole("dialog", { name: "Registrar pago de Andrés" })).toBeVisible();
  });

  it("un pago recibido se corrige desde el detalle hasta el saldo más lo que ya era", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Andrés/ }));
    const detalle = await screen.findByRole("dialog", { name: "Andrés" });
    fireEvent.click(await within(detalle).findByRole("button", { name: /^Editar pago del/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar pago de Andrés" });
    expect(within(dialogo).getByLabelText("Valor recibido")).toHaveValue("50.000");
    expect(within(dialogo).getByLabelText("Fecha del pago")).toHaveValue("2026-11-20");
    expect(await within(dialogo).findByRole("radio", { name: /Nequi/ })).toBeChecked();
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "210.000" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    expect(
      await within(dialogo).findByText("El pago no puede ser mayor que el saldo."),
    ).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "200.000" },
    });
    expect(within(dialogo).getByText("El préstamo queda pagado.")).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("checkbox", { name: "Suma al presupuesto" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() =>
      expect(llamada("editar_cobro")).toEqual({
        p_ingreso_id: "c1",
        p_valor: 200_000,
        p_fecha: "2026-11-20",
        p_bolsa_id: "neq",
        p_suma_presupuesto: false,
      }),
    );
    expect(llamada("registrar_cobro")).toBeUndefined();
  });

  it("eliminar un pago avisa a cuánto vuelve el saldo", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Andrés/ }));
    const detalle = await screen.findByRole("dialog", { name: "Andrés" });
    fireEvent.click(await within(detalle).findByRole("button", { name: /^Eliminar pago del/ }));
    const dialogo = await screen.findByRole("alertdialog", { name: "¿Eliminar este pago?" });
    expect(
      within(dialogo).getByText("Se quita el pago de $50.000. El saldo vuelve a $200.000."),
    ).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar pago" }));
    await waitFor(() => expect(llamada("eliminar_cobro")).toEqual({ p_ingreso_id: "c1" }));
  });

  it("Nuevo préstamo a una persona escrita la crea al guardar y no ofrece Crédito", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo préstamo" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo préstamo" });
    const persona = within(dialogo).getByRole("combobox", { name: "Persona" });
    fireEvent.change(persona, { target: { value: "Marta" } });
    expect(await within(dialogo).findByRole("option", { name: "Crear «Marta»" })).toBeVisible();
    fireEvent.blur(persona);
    fireEvent.change(within(dialogo).getByLabelText("Valor prestado"), {
      target: { value: "80.000" },
    });
    expect(within(dialogo).queryByRole("radio", { name: "Crédito" })).toBeNull();
    fireEvent.click(await within(dialogo).findByRole("radio", { name: "Débito / Transferencia" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar préstamo" }));
    await waitFor(() =>
      expect(llamada("guardar_prestamo")).toEqual({
        p_id: undefined,
        p_valor: 80_000,
        p_fecha: "2026-11-25",
        p_persona_id: undefined,
        p_persona_nombre: "Marta",
        p_bolsa_id: undefined,
        p_medio_id: "deb",
        p_canal_id: undefined,
        p_fecha_acordada: undefined,
        p_nota: undefined,
      }),
    );
  });

  it("al escribir una persona que ya existe, se usa esa", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo préstamo" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo préstamo" });
    const persona = within(dialogo).getByRole("combobox", { name: "Persona" });
    fireEvent.change(persona, { target: { value: "andres" } });
    expect(await within(dialogo).findByRole("option", { name: "Andrés" })).toBeVisible();
    expect(within(dialogo).queryByRole("option", { name: /Crear/ })).toBeNull();
    fireEvent.blur(persona);
    expect(persona).toHaveValue("Andrés");
  });

  it("al editar, el valor no puede quedar por debajo de lo cobrado", async () => {
    abrir();
    await abrirMenu("Acciones de «Andrés»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar préstamo" });
    expect(
      within(dialogo).getByText("Ya te pagaron $50.000: el valor no puede ser menor."),
    ).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor prestado"), {
      target: { value: "40.000" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    expect(
      await within(dialogo).findByText("El valor no puede ser menor que lo que ya te pagaron."),
    ).toBeVisible();
    expect(llamada("guardar_prestamo")).toBeUndefined();
  });

  it("«Ver préstamo» desde Gastos o Ingresos abre su detalle", async () => {
    abrir("/prestamos?ver=p2");
    expect(await screen.findByRole("dialog", { name: "Laura" })).toBeVisible();
  });

  it("en móvil van en tarjetas con monto y saldo", async () => {
    ponerMovil(true);
    abrir();
    expect(await screen.findByText("Saldo $150.000")).toBeVisible();
    expect(screen.getByText("De $200.000")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("sin préstamos muestra el estado vacío con «Registrar préstamo»", async () => {
    prestamos = [];
    abrir();
    expect(await screen.findByText("No has prestado dinero")).toBeVisible();
    expect(screen.getByRole("button", { name: "Registrar préstamo" })).toBeVisible();
  });
});
