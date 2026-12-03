import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { ponerMovil } from "@/test/setup";
import { Deudas } from "./Deudas";

const deuda = (extra: Record<string, unknown>) => ({
  afecta_presupuesto: true,
  nota: null,
  bolsa_id: null,
  medio_id: "deb",
  canal_id: null,
  origen_nombre: "Débito / Transferencia",
  canal_nombre: null,
  abonos: 0,
  por_confirmar: 0,
  created_at: "2026-11-01T00:00:00Z",
  ...extra,
});

const tablas: Record<string, unknown> = {
  perfiles: { id: "yo", dia_inicio: 1, salario_base: 0, presupuesto_salario_base: 0 },
  disponible_periodo: [
    { periodo_id: "nov", fecha_inicio: "2026-11-01", fecha_fin: "2026-11-30", presupuesto: 0 },
  ],
  periodos: [{ id: "nov", cerrado_at: null, recerrado_at: null }],
  bolsas: [{ id: "neq", nombre: "Nequi" }],
  saldos_bolsa: [{ bolsa_id: "neq", saldo: 500_000 }],
  uso_bolsas: [],
  formas_pago: [
    { id: "deb", nombre: "Débito / Transferencia", clase: "medio", clave_sistema: null },
    { id: "cre", nombre: "Crédito", clase: "medio", clave_sistema: "credito" },
  ],
  personas: [{ id: "bog", nombre: "Banco de Bogotá" }],
  cuotas_deuda: [
    {
      id: "q1",
      numero: 1,
      fecha: "2026-10-18",
      valor: 100_000,
      pagada_at: "x",
      gastos: [{ id: "g1", estado: "confirmado", valor: 100_000 }],
    },
    {
      id: "q2",
      numero: 2,
      fecha: "2026-11-18",
      valor: 100_000,
      pagada_at: null,
      gastos: [{ id: "g2", estado: "pendiente", valor: 100_000 }],
    },
    { id: "q3", numero: 3, fecha: "2026-12-18", valor: 100_000, pagada_at: null, gastos: [] },
  ],
  abonos_deuda: [{ id: "a1", fecha: "2026-11-05", valor: 200_000, modo: "plazo" }],
  ingresos: {
    id: "r1",
    valor: 1_000_000,
    bolsa_id: "neq",
    suma_presupuesto: false,
    bolsa: { nombre: "Nequi" },
  },
};

let deudas: unknown[];
let cuotas: unknown[];
const rpc = vi.fn();

function falsoSupabase() {
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const consulta = (tabla: string) => {
    const datos = () => (tabla === "deudas_lista" ? deudas : tablas[tabla]);
    const cadena = Object.assign(ok(datos()), {
      eq: () => cadena,
      in: () => cadena,
      not: () => cadena,
      order: () => cadena,
      limit: () => cadena,
      single: () => ok(datos()),
      maybeSingle: () => ok(datos()),
    });
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation((nombre: string) => {
      if (nombre === "cuotas_por_confirmar") return ok(cuotas);
      if (nombre === "advertencia_sobrante")
        return Object.assign(ok(false), { single: () => ok(false) });
      return ok("nueva");
    }),
  });
}

function abrir() {
  const router = createMemoryRouter([{ path: "/deudas", Component: Deudas }], {
    initialEntries: ["/deudas"],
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
  deudas = [
    deuda({
      id: "d1",
      tipo: "tarjeta",
      titulo: "Portátil",
      persona_id: "visa",
      persona_nombre: "Visa",
      fecha: "2026-10-03",
      total_pagar: 1_200_000,
      num_cuotas: 12,
      valor_cuota: 100_000,
      dia_pago: 18,
      pagado_cuotas: 100_000,
      cuotas_pagadas: 1,
      proxima_cuota: "2026-11-18",
      valor_proxima: 100_000,
      fecha_ultima_cuota: "2027-09-18",
      saldo: 1_100_000,
      estado: "activa",
      por_confirmar: 1,
    }),
    deuda({
      id: "d2",
      tipo: "credito",
      titulo: "Libre inversión",
      persona_id: "bog",
      persona_nombre: "Banco de Bogotá",
      fecha: "2025-01-10",
      total_pagar: 600_000,
      num_cuotas: 6,
      valor_cuota: 100_000,
      dia_pago: 10,
      pagado_cuotas: 600_000,
      cuotas_pagadas: 6,
      proxima_cuota: null,
      valor_proxima: null,
      fecha_ultima_cuota: "2025-07-10",
      saldo: 0,
      estado: "pagada",
    }),
  ];
  cuotas = [
    {
      id: "g2",
      titulo: "Portátil",
      fecha: "2026-11-18",
      valor: 100_000,
      deuda_id: "d1",
      numero: 2,
      num_cuotas: 12,
      persona_nombre: "Visa",
      bolsa_id: null,
      medio_id: "deb",
      canal_id: null,
      origen_nombre: "Débito / Transferencia",
      canal_nombre: null,
      afecta_presupuesto: true,
      saldo: 1_100_000,
    },
  ];
  falsoSupabase();
});
afterEach(() => {
  vi.useRealTimers();
  ponerMovil(false);
});

describe("Deudas", () => {
  it("muestra el saldo pendiente, las cuotas por confirmar y la tabla con su estado", async () => {
    abrir();
    expect(
      await screen.findByText("Saldo pendiente $1.100.000 · 1 cuota por confirmar"),
    ).toBeVisible();
    const pendientes = screen.getByRole("region", { name: "Cuotas por confirmar" });
    expect(within(pendientes).getByText("Cuota 2 de 12 · Visa")).toBeVisible();
    const filas = screen.getAllByRole("row").slice(1);
    expect(within(filas[0]!).getByText("Visa · Portátil")).toBeVisible();
    expect(within(filas[0]!).getByText("1 de 12 cuotas")).toBeVisible();
    expect(within(filas[0]!).getByText("Cuota por confirmar")).toBeVisible();
    expect(within(filas[1]!).getByText("Pagada")).toBeVisible();
    expect(screen.getByText(/nunca escribas el número/)).toBeVisible();
  });

  it("confirmar una cuota con otro valor avisa que se replanifica y lo envía", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar cuota" }));
    const dialogo = await screen.findByRole("dialog", { name: "Confirmar cuota de «Portátil»" });
    expect(
      await within(dialogo).findByText(
        "Cuenta como gasto del período 1 – 30 nov 2026. El saldo pendiente baja a $1.000.000.",
      ),
    ).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor pagado"), {
      target: { value: "150.000" },
    });
    expect(within(dialogo).getByText(/Las cuotas que faltan se ajustan/)).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cuota" }));
    await waitFor(() =>
      expect(llamada("confirmar_cuota")).toEqual({ p_gasto_id: "g2", p_valor: 150_000 }),
    );
  });

  it("confirmar desde otro origen solo esta vez lo envía con la cuota", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar cuota" }));
    const dialogo = await screen.findByRole("dialog", { name: "Confirmar cuota de «Portátil»" });
    fireEvent.click(
      within(dialogo).getByRole("checkbox", { name: "Pagar desde otro origen solo esta vez" }),
    );
    fireEvent.click(await within(dialogo).findByRole("radio", { name: /Nequi/ }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cuota" }));
    await waitFor(() =>
      expect(llamada("confirmar_cuota")).toEqual({
        p_gasto_id: "g2",
        p_bolsa_id: "neq",
        p_medio_id: undefined,
        p_canal_id: undefined,
      }),
    );
  });

  it("un abono que reduce el plazo muestra cómo queda y se envía con su modo", async () => {
    abrir();
    await abrirMenu("Acciones de «Visa · Portátil»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Abono extraordinario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Abono a Visa · Portátil" });
    fireEvent.change(within(dialogo).getByLabelText("Valor del abono"), {
      target: { value: "300.000" },
    });
    expect(
      within(dialogo).getByText(
        "El saldo baja a $800.000. Quedarían 8 cuotas de $100.000. La última cuota pasaría a jun 2027.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("radio", { name: /Reducir la cuota/ }));
    expect(within(dialogo).getByText(/Quedarían 11 cuotas de \$72\.727/)).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Registrar abono" }));
    await waitFor(() =>
      expect(llamada("registrar_abono")).toEqual({
        p_deuda_id: "d1",
        p_valor: 300_000,
        p_fecha: "2026-11-25",
        p_modo: "cuota",
        p_bolsa_id: undefined,
        p_medio_id: "deb",
        p_canal_id: undefined,
      }),
    );
  });

  it("una deuda pagada no ofrece abono ni editar", async () => {
    abrir();
    await abrirMenu("Acciones de «Banco de Bogotá · Libre inversión»");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Abono extraordinario" })).toBeNull();
    expect(within(menu).queryByRole("menuitem", { name: "Editar" })).toBeNull();
  });

  it("eliminar dice qué se conserva y qué se borra", async () => {
    abrir();
    await abrirMenu("Acciones de «Visa · Portátil»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Eliminar «Visa · Portátil»?",
    });
    expect(
      within(dialogo).getByText(
        "La cuota pagada y los abonos se conservan como gastos en el historial. Se borran las 11 cuotas que faltan.",
      ),
    ).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar deuda" }));
    await waitFor(() => expect(llamada("eliminar_deuda")).toEqual({ p_deuda_id: "d1" }));
  });

  it("el detalle muestra el avance y la lista de cuotas con su estado", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Visa · Portátil/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Visa · Portátil" });
    expect(
      within(dialogo).getByText("1 de 12 cuotas pagadas · 8 % · Última cuota estimada: sep 2027"),
    ).toBeVisible();
    const lista = within(await within(dialogo).findByRole("region", { name: "Cuotas" }));
    expect(lista.getAllByRole("listitem")).toHaveLength(3);
    expect(lista.getByText("Por confirmar")).toBeVisible();
    expect(lista.getByText("Próxima")).toBeVisible();
  });

  it("en el detalle se deshace la última cuota pagada y se elimina un abono", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Visa · Portátil/ }));
    const detalle = await screen.findByRole("dialog", { name: "Visa · Portátil" });
    const lista = within(await within(detalle).findByRole("region", { name: "Cuotas" }));
    expect(lista.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(lista.getByRole("button", { name: "Deshacer confirmación de la cuota 1" }));
    const deshacer = await screen.findByRole("alertdialog", {
      name: "¿Deshacer la cuota 1 de 12?",
    });
    expect(within(deshacer).getByText(/Se quita su gasto de \$100\.000/)).toBeVisible();
    fireEvent.click(within(deshacer).getByRole("button", { name: "Deshacer confirmación" }));
    await waitFor(() => expect(llamada("deshacer_cuota")).toEqual({ p_gasto_id: "g1" }));

    fireEvent.click(await screen.findByRole("button", { name: /^Visa · Portátil/ }));
    const otra = await screen.findByRole("dialog", { name: "Visa · Portátil" });
    expect(within(otra).queryByRole("region", { name: "Dinero recibido" })).toBeNull();
    const abonos = within(await within(otra).findByRole("region", { name: "Abonos" }));
    expect(abonos.getByText("$200.000")).toBeVisible();
    fireEvent.click(abonos.getByRole("button", { name: /^Eliminar abono del/ }));
    const eliminar = await screen.findByRole("alertdialog", { name: "¿Eliminar este abono?" });
    fireEvent.click(within(eliminar).getByRole("button", { name: "Eliminar abono" }));
    await waitFor(() => expect(llamada("eliminar_abono")).toEqual({ p_abono_id: "a1" }));
  });

  it("el dinero recibido de un crédito se corrige y se elimina desde el detalle", async () => {
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: /^Banco de Bogotá · Libre inversión/ }),
    );
    const detalle = await screen.findByRole("dialog", {
      name: "Banco de Bogotá · Libre inversión",
    });
    const recibido = within(
      await within(detalle).findByRole("region", { name: "Dinero recibido" }),
    );
    expect(recibido.getByText("+$1.000.000")).toBeVisible();
    expect(recibido.getByText("No sumó al presupuesto")).toBeVisible();
    fireEvent.click(recibido.getByRole("button", { name: "Editar dinero recibido" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar dinero recibido" });
    expect(within(dialogo).getByLabelText("Valor recibido")).toHaveValue("1.000.000");
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "900.000" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    await waitFor(() =>
      expect(llamada("guardar_recibido")).toEqual({
        p_deuda_id: "d2",
        p_valor: 900_000,
        p_bolsa_id: "neq",
        p_suma_presupuesto: false,
      }),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /^Banco de Bogotá · Libre inversión/ }),
    );
    const otra = await screen.findByRole("dialog", { name: "Banco de Bogotá · Libre inversión" });
    fireEvent.click(await within(otra).findByRole("button", { name: "Eliminar dinero recibido" }));
    const eliminar = await screen.findByRole("alertdialog", {
      name: "¿Eliminar el dinero recibido?",
    });
    expect(
      within(eliminar).getByText(
        "Se quita el ingreso de $1.000.000. La deuda y sus cuotas no cambian.",
      ),
    ).toBeVisible();
    fireEvent.click(within(eliminar).getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(llamada("eliminar_recibido")).toEqual({ p_deuda_id: "d2" }));
  });

  it("una tarjeta con 4 dígitos seguidos no se guarda", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nueva deuda" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva deuda" });
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Tarjeta de crédito" }));
    expect(within(dialogo).getByText(/nunca escribas el número/)).toBeVisible();
    fireEvent.change(within(dialogo).getByRole("combobox", { name: "Tarjeta" }), {
      target: { value: "Visa 4321" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar deuda" }));
    expect(
      await within(dialogo).findByText(
        "Sin 4 dígitos seguidos: no escribas números de tarjeta ni vencimientos.",
      ),
    ).toBeVisible();
    expect(llamada("guardar_deuda")).toBeUndefined();
  });

  it("un crédito nuevo sugiere la cuota y registra el dinero recibido", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nueva deuda" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva deuda" });
    const entidad = within(dialogo).getByRole("combobox", { name: "Entidad" });
    fireEvent.change(entidad, { target: { value: "banco de bogota" } });
    fireEvent.blur(entidad);
    expect(entidad).toHaveValue("Banco de Bogotá");
    fireEvent.change(within(dialogo).getByLabelText("Título"), {
      target: { value: "Libre inversión" },
    });
    fireEvent.change(within(dialogo).getByLabelText("Total a pagar"), {
      target: { value: "1.000.000" },
    });
    fireEvent.change(within(dialogo).getByLabelText("Número de cuotas"), {
      target: { value: "3" },
    });
    fireEvent.change(within(dialogo).getByLabelText("Día de pago"), { target: { value: "5" } });
    expect(
      within(dialogo).getByText(
        /3 cuotas de \$333\.333 el día 5 de cada mes; la última, de \$333\.334\./,
      ),
    ).toBeVisible();
    fireEvent.click(await within(dialogo).findByRole("radio", { name: "Débito / Transferencia" }));
    const medios = within(dialogo).getByRole("radiogroup", { name: "O un medio directo" });
    expect(within(medios).queryByRole("radio", { name: "Crédito" })).toBeNull();
    fireEvent.click(
      within(dialogo).getByRole("checkbox", { name: "Registrar el dinero que recibí" }),
    );
    fireEvent.change(within(dialogo).getByLabelText("Valor recibido"), {
      target: { value: "900.000" },
    });
    const entraA = within(dialogo).getByRole("group", { name: "Entra a" });
    fireEvent.click(within(entraA).getByRole("radio", { name: /Nequi/ }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar deuda" }));
    await waitFor(() =>
      expect(llamada("guardar_deuda")).toEqual({
        p_id: undefined,
        p_tipo: "credito",
        p_titulo: "Libre inversión",
        p_persona_id: "bog",
        p_persona_nombre: undefined,
        p_fecha: "2026-11-25",
        p_total: 1_000_000,
        p_num_cuotas: 3,
        p_valor_cuota: 333_333,
        p_dia_pago: 5,
        p_bolsa_id: undefined,
        p_medio_id: "deb",
        p_canal_id: undefined,
        p_afecta_presupuesto: true,
        p_nota: undefined,
        p_recibido_valor: 900_000,
        p_recibido_bolsa_id: "neq",
        p_recibido_suma: false,
      }),
    );
  });

  it("en móvil van en tarjetas con el avance y el saldo", async () => {
    ponerMovil(true);
    abrir();
    expect(await screen.findByText("Saldo $1.100.000")).toBeVisible();
    expect(screen.getByText("1 de 12 cuotas · $100.000")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("sin deudas muestra el estado vacío con «Registrar deuda»", async () => {
    deudas = [];
    cuotas = [];
    abrir();
    expect(await screen.findByText("No tienes deudas registradas")).toBeVisible();
    expect(screen.getByRole("button", { name: "Registrar deuda" })).toBeVisible();
  });
});
