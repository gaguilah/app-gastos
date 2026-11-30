import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast } from "sonner";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { Gastos } from "./Gastos";

const categoria = (id: string, nombre: string, tipo: string) => ({
  id,
  nombre,
  icono: "utensils",
  color: "#0f766e",
  tipo,
  clave_sistema: null,
  padre_id: null,
});

const tablas: Record<string, unknown> = {
  perfiles: {
    id: "yo",
    dia_inicio: 1,
    salario_base: 0,
    presupuesto_salario_base: 0,
    categoria_salario_id: null,
  },
  disponible_periodo: [
    { periodo_id: "oct", fecha_inicio: "2026-10-01", fecha_fin: "2026-10-31", presupuesto: 0 },
    { periodo_id: "nov", fecha_inicio: "2026-11-01", fecha_fin: "2026-11-30", presupuesto: 0 },
  ],
  periodos: [
    { id: "oct", cerrado_at: "2026-11-01T05:00:00Z", recerrado_at: null },
    { id: "nov", cerrado_at: null, recerrado_at: null },
  ],
  bolsas: [
    { id: "efe", nombre: "Efectivo" },
    { id: "neq", nombre: "Nequi" },
  ],
  saldos_bolsa: [
    { bolsa_id: "efe", saldo: 35_000 },
    { bolsa_id: "neq", saldo: 412_300 },
  ],
  uso_bolsas: [],
  categorias: [
    categoria("ali", "Alimentación", "gasto"),
    categoria("tra", "Transporte", "gasto"),
    categoria("sal", "Salario", "ingreso"),
    categoria("pre", "Préstamo realizado", "prestamo"),
  ],
  uso_categorias: [],
  formas_pago: [
    { id: "deb", nombre: "Débito", clase: "medio" },
    { id: "cre", nombre: "Crédito", clase: "medio" },
    { id: "bre", nombre: "Bre-B", clase: "canal" },
  ],
  uso_lugares: [],
};

const rpc = vi.fn();
let advertencia = false;

function falsoSupabase() {
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const consulta = (tabla: string) => {
    const cadena = Object.assign(ok(tablas[tabla]), {
      eq: () => cadena,
      not: () => cadena,
      in: () => cadena,
      order: () => cadena,
      single: () => ok(tablas[tabla]),
    });
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation((nombre: string) => {
      if (nombre === "sugerir_lugares") return ok([{ id: "exi", nombre: "Éxito Calle 80" }]);
      if (nombre === "advertencia_sobrante") return ok(advertencia);
      return ok("g-nuevo");
    }),
  });
}

function abrir(ruta = "/gastos/nuevo") {
  const router = createMemoryRouter(
    [
      { path: "/gastos", Component: Gastos },
      { path: "/gastos/nuevo", Component: Gastos },
      { path: "/presupuesto/:periodoId", Component: () => null },
    ],
    { initialEntries: [ruta] },
  );
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

async function llenar(dialogo: HTMLElement, { fecha = "2026-11-25", valor = "48.000" } = {}) {
  fireEvent.change(within(dialogo).getByLabelText("Valor"), { target: { value: valor } });
  fireEvent.change(within(dialogo).getByLabelText("Título"), { target: { value: "Almuerzo" } });
  fireEvent.change(within(dialogo).getByLabelText("Fecha"), { target: { value: fecha } });
  fireEvent.click(await within(dialogo).findByRole("radio", { name: /Alimentación/ }));
  fireEvent.click(await within(dialogo).findByRole("radio", { name: "Débito" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  advertencia = false;
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-25T15:00:00Z") });
  falsoSupabase();
});
afterEach(() => vi.useRealTimers());

describe("Registrar gasto", () => {
  it("/gastos/nuevo abre el formulario con la fecha de hoy y solo categorías de gasto", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    expect(within(dialogo).getByLabelText("Fecha")).toHaveValue("2026-11-25");
    expect(await within(dialogo).findByRole("radio", { name: /Alimentación/ })).toBeVisible();
    expect(within(dialogo).queryByRole("radio", { name: /Salario/ })).not.toBeInTheDocument();
    expect(within(dialogo).queryByRole("radio", { name: /Préstamo/ })).not.toBeInTheDocument();
    expect(await within(dialogo).findByRole("radio", { name: "Débito" })).toBeVisible();
    expect(within(dialogo).queryByRole("radio", { name: "Crédito" })).not.toBeInTheDocument();
  });

  it("marca todo lo que falta y no guarda", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar gasto" }));
    expect(await within(dialogo).findByText("Escribe el valor del gasto.")).toBeVisible();
    expect(within(dialogo).getByText("Escribe un título para reconocer el gasto.")).toBeVisible();
    expect(within(dialogo).getByText("Elige una bolsa o un medio directo.")).toBeVisible();
    expect(within(dialogo).getByText("Elige una categoría.")).toBeVisible();
    expect(rpc).not.toHaveBeenCalledWith("guardar_gasto", expect.anything());
  });

  it("rechaza una fecha futura", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo, { fecha: "2026-11-26" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar gasto" }));
    expect(await within(dialogo).findByText("La fecha no puede ser futura.")).toBeVisible();
  });

  it("guarda con un lugar nuevo y el canal, y vuelve a /gastos", async () => {
    const exito = vi.spyOn(toast, "success");
    const router = abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo);
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Bre-B" }));
    fireEvent.change(within(dialogo).getByRole("combobox", { name: "Lugar" }), {
      target: { value: "Corrientazo La 45" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar gasto" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("guardar_gasto", {
        p_id: undefined,
        p_titulo: "Almuerzo",
        p_fecha: "2026-11-25",
        p_valor: 48_000,
        p_categoria_id: "ali",
        p_subcategoria_id: undefined,
        p_bolsa_id: undefined,
        p_medio_id: "deb",
        p_canal_id: "bre",
        p_descripcion: undefined,
        p_lugar_id: undefined,
        p_lugar_nombre: "Corrientazo La 45",
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe("/gastos"));
    expect(exito).toHaveBeenCalledWith("Gasto guardado.");
  });

  it("avisa antes de guardar si la bolsa queda en negativo, y deja guardar", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo);
    fireEvent.click(await within(dialogo).findByRole("radio", { name: /Efectivo/ }));
    expect(within(dialogo).getByText(/Efectivo quedaría en −\$13\.000/)).toBeVisible();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar gasto" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith(
        "guardar_gasto",
        expect.objectContaining({ p_bolsa_id: "efe", p_medio_id: undefined }),
      ),
    );
  });

  it("un gasto atrasado que deja el sobrante negativo avisa con enlace al cierre", async () => {
    advertencia = true;
    const advertir = vi.spyOn(toast, "warning");
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo, { fecha: "2026-10-30" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar gasto" }));
    await waitFor(() =>
      expect(advertir).toHaveBeenCalledWith(
        "Quedó guardado, pero el cierre de ese período quedó con un sobrante negativo.",
        { action: expect.objectContaining({ label: "Ver cierre" }) },
      ),
    );
    expect(rpc).toHaveBeenCalledWith("advertencia_sobrante", { p_fecha: "2026-10-30" });
  });
});
