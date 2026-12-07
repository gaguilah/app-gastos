import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { claveReporte, leerReporte } from "@/datos/reportes";
import { Reportes } from "./Reportes";

// La caché llega llena: la prueba verifica lo que se muestra, no a Supabase.
const HOY = "2026-12-15";

const periodo = (id: string, inicio: string, fin: string, cerrado: boolean) => ({
  id,
  inicio,
  fin,
  salario: 0,
  salarioPresupuesto: 0,
  ingresosPresupuesto: 0,
  presupuesto: 1_000_000,
  gastos: 0,
  aportesPresupuesto: 0,
  usado: 0,
  disponible: 0,
  cerrado,
  recerradoAt: null,
});

const base = {
  periodo: { id: "dic", fecha_inicio: "2026-12-01", fecha_fin: "2026-12-31", cerrado: false },
  dias_total: 31,
  dia_actual: 15,
  presupuesto: 1_000_000,
  gastos: 310_000,
  aportes: 40_000,
  usado: 350_000,
  disponible: 650_000,
  serie: [{ dia: 1, usado: 50_000 }],
  anterior: {
    id: "nov",
    fecha_inicio: "2026-11-01",
    fecha_fin: "2026-11-30",
    dias_total: 30,
    presupuesto: 1_000_000,
    usado: 950_000,
    usado_al_dia: 280_000,
    serie: [{ dia: 1, usado: 10_000 }],
  },
  categorias: [{ nombre: "Cat A", icono: "house", color: null, cantidad: 2, total: 280_000 }],
  otras: { cantidad: 2, total: 30_000 },
  metodos: [{ nombre: "Débito", total: 310_000 }],
  lugares: [{ nombre: "Lugar 1", categoria: "Cat A", cantidad: 2, total: 80_000 }],
  para_cerrar: {
    prestamos: [
      { persona: "Ana", fecha_acordada: null, cobrado: 30_000, saldo: 70_000, estado: "parcial" },
    ],
    cuotas: [],
  },
};

function abrir(reporte: Record<string, unknown> = base) {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(["presupuesto"], {
    perfilId: "yo",
    diaInicio: 1,
    salarioBase: 0,
    presupuestoSalarioBase: 0,
    categoriaSalarioId: null,
    periodos: [
      periodo("dic", "2026-12-01", "2026-12-31", false),
      periodo("nov", "2026-11-01", "2026-11-30", true),
    ],
  });
  qc.setQueryData(claveReporte("dic", HOY), leerReporte(reporte));
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Reportes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const region = (nombre: string) => screen.getByRole("region", { name: nombre });

describe("Reportes (Etapa 11, S7 y S8)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${HOY}T15:00:00Z`));
  });
  afterEach(() => vi.useRealTimers());

  it("muestra el período en curso con su día y el selector de períodos", () => {
    abrir();
    expect(screen.getByText("Día 15 de 31 · cierra el 31 dic")).toBeInTheDocument();
    expect(screen.getByLabelText("Período")).toHaveDisplayValue("1 – 31 dic 2026");
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("compara contra el anterior hasta el mismo día y dice cómo cerró", () => {
    abrir();
    const comparacion = region("Frente al período anterior");
    expect(comparacion).toHaveTextContent("dic, al día 15$350.000");
    expect(comparacion).toHaveTextContent("nov, al día 15$280.000");
    expect(comparacion).toHaveTextContent("+25 % · $70.000 más");
    expect(comparacion).toHaveTextContent("nov cerró en $950.000");
    expect(within(comparacion).getByText("Advertencia · 95 %")).toBeInTheDocument();
  });

  it("las categorías incluyen «Otras» y los porcentajes salen del total de gastos", () => {
    abrir();
    const categorias = region("Gasto por categoría");
    expect(categorias).toHaveTextContent("Cat A$280.00090 %");
    expect(categorias).toHaveTextContent("Otras (2)$30.00010 %");
    expect(region("Métodos de pago")).toHaveTextContent("Débito$310.000100 %");
    expect(region("Top de lugares")).toHaveTextContent("Lugar 1");
  });

  it("«Para cerrar el período» lista los préstamos por cobrar", () => {
    abrir();
    const cerrar = region("Para cerrar el período");
    expect(cerrar).toHaveTextContent("Préstamos por cobrar$70.000");
    expect(cerrar).toHaveTextContent("Sin fecha acordada · pagó $30.000");
    expect(cerrar).not.toHaveTextContent("Cuotas de deuda pendientes");
  });

  it("sin período anterior ni «Para cerrar», lo dice o no lo muestra", () => {
    abrir({ ...base, anterior: null, para_cerrar: null });
    expect(region("Frente al período anterior")).toHaveTextContent(
      "No hay un período anterior con qué comparar.",
    );
    expect(screen.queryByRole("region", { name: "Para cerrar el período" })).toBeNull();
  });

  it("sin nada usado en el período muestra el estado vacío", () => {
    abrir({ ...base, gastos: 0, aportes: 0, usado: 0, categorias: [], otras: null, metodos: [] });
    expect(screen.getByText("Todavía no hay nada que resumir")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Registrar gasto" })).toHaveAttribute(
      "href",
      "/gastos/nuevo",
    );
  });
});
