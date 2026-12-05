import { render, screen, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { Session } from "@supabase/supabase-js";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { SesionContext } from "@/features/auth/contexto";
import { ponerMovil } from "@/test/setup";
import { crearRutas } from "./router";

function abrir(ruta: string) {
  const router = createMemoryRouter(crearRutas(), { initialEntries: [ruta] });
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <SesionContext
        value={{ cargando: false, sesion: { user: {} } as Session, recuperando: false }}
      >
        <RouterProvider router={router} />
      </SesionContext>
    </QueryClientProvider>,
  );
  return router;
}

// Sin reglas, pendientes, cuotas ni aportes, salvo que la prueba diga otra cosa.
let pendientes: unknown[] = [];
let cuotas: unknown[] = [];
let aportes: unknown[] = [];
beforeEach(() => {
  pendientes = [];
  cuotas = [];
  aportes = [];
  const consulta = (filas: () => unknown[]) => {
    const cadena: object = Object.assign(
      Promise.resolve().then(() => ({ data: filas(), error: null })),
      { order: () => cadena, eq: () => cadena, not: () => cadena },
    );
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({
      select: () => consulta(() => (tabla === "movimientos_bolsa" ? aportes : [])),
    })),
    rpc: vi.fn((nombre: string) =>
      Promise.resolve({
        data: nombre === "cuotas_por_confirmar" ? cuotas : pendientes,
        error: null,
      }),
    ),
  });
});

const pendiente = (id: string) => ({
  id,
  titulo: "Netflix",
  fecha: "2026-11-25",
  valor: 26_900,
  regla_id: "r1",
  regla_valor: 26_900,
  frecuencia: "mensual",
  categoria_nombre: "Suscripciones",
  categoria_icono: "repeat",
  categoria_color: null,
  lugar_nombre: null,
  origen_nombre: "Débito",
  canal_nombre: null,
});

// Los dos menús están en el DOM; el CSS muestra uno u otro según el tamaño (lo prueba la E2E).
const menus = () => screen.getAllByRole("navigation", { name: "Principal" });

describe("layout común", () => {
  it("el menú lateral tiene los 13 destinos del lienzo y marca el activo", async () => {
    abrir("/periodicos");
    await screen.findByRole("heading", { level: 1, name: "Gastos periódicos" });
    const lateral = within(menus()[0]!);
    expect(lateral.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Inicio",
      "Gastos",
      "Ingresos",
      "Bolsas",
      "Ahorros",
      "Categorías",
      "Reportes",
      "Presupuesto",
      "Periódicos",
      "Préstamos",
      "Deudas",
      "Listas",
      "Ajustes",
    ]);
    expect(lateral.getByRole("link", { name: "Periódicos" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Registrar gasto" })).toHaveAttribute(
      "href",
      "/gastos/nuevo",
    );
  });

  it("la barra inferior tiene Inicio, Gastos, Registrar, Reportes y Más", async () => {
    abrir("/");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    const inferior = within(menus()[1]!);
    expect(inferior.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Inicio",
      "Gastos",
      "Registrar",
      "Reportes",
      "Más",
    ]);
    expect(inferior.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
  });

  it("en la barra inferior, «Más» queda activo en los destinos de su lista", async () => {
    abrir("/periodicos");
    await screen.findByRole("heading", { level: 1, name: "Gastos periódicos" });
    expect(within(menus()[1]!).getByRole("link", { name: "Más" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("contador de pendientes (S14)", () => {
  it("«Periódicos», «Más» y la lista de «Más» muestran cuántos hay por confirmar", async () => {
    pendientes = [pendiente("p1"), pendiente("p2")];
    abrir("/");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    const [lateral, inferior] = menus();
    expect(
      await within(lateral!).findByRole("link", { name: /^Periódicos\s*2 por confirmar$/ }),
    ).toBeVisible();
    expect(within(inferior!).getByRole("link", { name: /^Más\s*2 por confirmar$/ })).toBeVisible();
  });

  it("«Deudas» cuenta solo las cuotas y «Más» suma las dos (Etapa 9, S14)", async () => {
    pendientes = [pendiente("p1")];
    cuotas = [{ id: "c1" }, { id: "c2" }];
    abrir("/");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    const [lateral, inferior] = menus();
    expect(
      await within(lateral!).findByRole("link", { name: /^Deudas\s*2 cuotas por confirmar$/ }),
    ).toBeVisible();
    expect(
      within(lateral!).getByRole("link", { name: /^Periódicos\s*1 por confirmar$/ }),
    ).toBeVisible();
    expect(within(inferior!).getByRole("link", { name: /^Más\s*3 por confirmar$/ })).toBeVisible();
  });

  it("«Ahorros» cuenta los aportes por confirmar y «Más» los suma (Etapa 9A)", async () => {
    pendientes = [pendiente("p1")];
    aportes = [{ id: "a1" }, { id: "a2" }];
    abrir("/");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    const [lateral, inferior] = menus();
    expect(
      await within(lateral!).findByRole("link", { name: /^Ahorros\s*2 aportes por confirmar$/ }),
    ).toBeVisible();
    expect(within(inferior!).getByRole("link", { name: /^Más\s*3 por confirmar$/ })).toBeVisible();
  });

  it("sin pendientes no muestra ningún número", async () => {
    abrir("/");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    expect(screen.queryByText(/por confirmar/)).not.toBeInTheDocument();
  });
});

describe("Más", () => {
  it("en móvil lista los 10 destinos de DESIGN.md §3", async () => {
    ponerMovil(true);
    abrir("/mas");
    const lista = within(await screen.findByRole("navigation", { name: "Más" }));
    expect(lista.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Ingresos",
      "Bolsas",
      "Ahorros",
      "Categorías",
      "Presupuesto y período",
      "Gastos periódicos",
      "Préstamos que hago",
      "Deudas",
      "Formas de pago, lugares y personas",
      "Ajustes",
    ]);
  });

  it("en tablet y computador lleva a Inicio", async () => {
    const router = abrir("/mas");
    await screen.findByRole("heading", { level: 1, name: "Inicio" });
    expect(router.state.location.pathname).toBe("/");
  });
});
