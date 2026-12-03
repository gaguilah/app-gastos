import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { ponerMovil } from "@/test/setup";
import { Periodicos } from "./Periodicos";

const regla = (extra: Record<string, unknown>) => ({
  descripcion: null,
  categoria_id: "hog",
  subcategoria_id: null,
  categoria_nombre: "Hogar",
  categoria_icono: "house",
  categoria_color: "#047857",
  lugar_id: null,
  lugar_nombre: null,
  bolsa_id: null,
  medio_id: "deb",
  canal_id: null,
  origen_nombre: "Débito",
  canal_nombre: null,
  intervalo: 1,
  dia: null,
  repeticiones: null,
  pausada: false,
  hechas: 0,
  pendientes: 0,
  terminada: false,
  ...extra,
});

const tablas: Record<string, unknown> = {
  perfiles: { id: "yo", dia_inicio: 1, salario_base: 0, presupuesto_salario_base: 0 },
  disponible_periodo: [
    { periodo_id: "nov", fecha_inicio: "2026-11-01", fecha_fin: "2026-11-30", presupuesto: 0 },
  ],
  periodos: [{ id: "nov", cerrado_at: null, recerrado_at: null }],
};

let reglas: unknown[];
let pendientes: unknown[];
const rpc = vi.fn();

function falsoSupabase() {
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const consulta = (tabla: string) => {
    const datos = () => (tabla === "reglas_periodicas_estado" ? reglas : tablas[tabla]);
    const cadena = Object.assign(ok(datos()), {
      eq: () => cadena,
      in: () => cadena,
      not: () => cadena,
      order: () => cadena,
      single: () => ok(datos()),
    });
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation((nombre: string) => {
      if (nombre === "pendientes_por_confirmar") return ok(pendientes);
      if (nombre === "advertencia_sobrante")
        return Object.assign(ok(false), { single: () => ok(false) });
      return ok(null);
    }),
  });
}

function abrir() {
  const router = createMemoryRouter([{ path: "/periodicos", Component: Periodicos }], {
    initialEntries: ["/periodicos"],
  });
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const llamada = (nombre: string) => rpc.mock.calls.find(([n]) => n === nombre)?.[1];

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-25T15:00:00Z") });
  reglas = [
    regla({
      id: "arr",
      titulo: "Arriendo",
      valor: 1_200_000,
      frecuencia: "mensual",
      dia: 1,
      fecha_inicio: "2026-11-01",
      proxima_fecha: "2026-12-01",
    }),
    regla({
      id: "ing",
      titulo: "Curso de inglés",
      valor: 85_000,
      frecuencia: "semanal",
      fecha_inicio: "2026-11-02",
      proxima_fecha: "2026-11-30",
      repeticiones: 12,
      hechas: 8,
    }),
    regla({
      id: "seg",
      titulo: "Seguro del carro",
      valor: 1_400_000,
      frecuencia: "anual",
      fecha_inicio: "2027-03-03",
      proxima_fecha: "2027-03-03",
      pausada: true,
    }),
  ];
  pendientes = [
    {
      id: "p1",
      titulo: "Gimnasio",
      fecha: "2026-11-24",
      valor: 120_000,
      regla_id: "gym",
      regla_valor: 120_000,
      frecuencia: "mensual",
      categoria_nombre: "Salud",
      categoria_icono: "heart-pulse",
      categoria_color: "#7c3aed",
      lugar_nombre: null,
      origen_nombre: "Débito",
      canal_nombre: null,
    },
  ];
  falsoSupabase();
});
afterEach(() => {
  vi.useRealTimers();
  ponerMovil(false);
});

const abrirMenu = async (nombre: string) =>
  fireEvent.pointerDown(await screen.findByRole("button", { name: nombre }), {
    button: 0,
    ctrlKey: false,
  });

describe("Gastos periódicos", () => {
  it("muestra el resumen, los pendientes y las reglas con su frecuencia, próximo y estado", async () => {
    abrir();
    expect(await screen.findByText("1 por confirmar · 2 reglas activas")).toBeVisible();
    const pendientesSec = screen.getByRole("region", { name: "Pendientes de confirmar" });
    expect(within(pendientesSec).getByText("Gimnasio")).toBeVisible();
    // Como las tarjetas de reglas: origen bajo el título, fecha y valor en la línea de abajo.
    expect(within(pendientesSec).getByText("Débito")).toBeVisible();
    expect(within(pendientesSec).getByText("Ayer")).toBeVisible();
    expect(within(pendientesSec).getByText("$120.000")).toBeVisible();
    const filas = screen.getAllByRole("row").slice(1);
    expect(within(filas[0]!).getByText("Mensual, día 1")).toBeVisible();
    expect(within(filas[0]!).getByText("1 dic")).toBeVisible();
    expect(within(filas[1]!).getByText("Semanal, lunes · 8 de 12")).toBeVisible();
    expect(within(filas[2]!).getByText("Anual, 3 de marzo")).toBeVisible();
    expect(within(filas[2]!).getByText("Pausada")).toBeVisible();
    expect(within(filas[2]!).getByText("—")).toBeVisible();
  });

  it("Confirmar registra el pendiente con el valor de la regla", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(llamada("confirmar_gasto_pendiente")).toEqual({
        p_gasto_id: "p1",
        p_en_adelante: false,
      }),
    );
  });

  it("Ajustar valor y confirmar envía el valor y «en adelante»", async () => {
    abrir();
    await abrirMenu("Acciones de «Gimnasio»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ajustar valor y confirmar" }));
    const dialogo = await screen.findByRole("dialog", { name: "Gimnasio" });
    expect(within(dialogo).getByText("Periódico mensual · Débito")).toBeVisible();
    expect(within(dialogo).getByText("La regla dice $120.000")).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor de esta vez"), {
      target: { value: "130.000" },
    });
    fireEvent.click(within(dialogo).getByRole("checkbox", { name: "Usar este valor en adelante" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar gasto" }));
    await waitFor(() =>
      expect(llamada("confirmar_gasto_pendiente")).toEqual({
        p_gasto_id: "p1",
        p_valor: 130_000,
        p_en_adelante: true,
      }),
    );
  });

  it("Omitir esta vez pide confirmación", async () => {
    abrir();
    await abrirMenu("Acciones de «Gimnasio»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Omitir esta vez" }));
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Omitir «Gimnasio» del Martes, 24 de noviembre de 2026?",
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Omitir esta vez" }));
    await waitFor(() => expect(llamada("omitir_gasto_pendiente")).toEqual({ p_gasto_id: "p1" }));
  });

  it("pausar, reanudar y eliminar una regla", async () => {
    abrir();
    await abrirMenu("Acciones de «Arriendo»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Pausar" }));
    const pausar = await screen.findByRole("alertdialog", { name: "¿Pausar «Arriendo»?" });
    fireEvent.click(within(pausar).getByRole("button", { name: "Pausar" }));
    await waitFor(() => expect(llamada("pausar_regla")).toEqual({ p_regla_id: "arr" }));

    await abrirMenu("Acciones de «Seguro del carro»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Reanudar" }));
    await waitFor(() => expect(llamada("reanudar_regla")).toEqual({ p_regla_id: "seg" }));

    await abrirMenu("Acciones de «Curso de inglés»");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    const eliminar = await screen.findByRole("alertdialog", {
      name: "¿Eliminar la regla «Curso de inglés»?",
    });
    expect(
      within(eliminar).getByText(/Los gastos ya confirmados se conservan en el historial/),
    ).toBeVisible();
    fireEvent.click(within(eliminar).getByRole("button", { name: "Eliminar regla" }));
    await waitFor(() => expect(llamada("eliminar_regla")).toEqual({ p_regla_id: "ing" }));
  });

  it("Nueva regla abre el formulario", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nueva regla" }));
    expect(await screen.findByRole("dialog", { name: "Nueva regla" })).toBeVisible();
  });

  it("en móvil, las reglas van en tarjetas con «Próximo»", async () => {
    ponerMovil(true);
    abrir();
    expect(await screen.findByText("Próximo: 1 dic")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("sin reglas ni pendientes muestra el estado vacío con «Crear regla»", async () => {
    reglas = [];
    pendientes = [];
    abrir();
    expect(await screen.findByText("Aún no tienes gastos periódicos")).toBeVisible();
    expect(screen.getByRole("button", { name: "Crear regla" })).toBeVisible();
  });
});
