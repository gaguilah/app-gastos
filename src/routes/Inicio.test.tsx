import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { filtrosIniciales } from "@/datos/gastos";
import { claveReporte, leerReporte } from "@/datos/reportes";
import { Inicio } from "./Inicio";

// La caché llega llena: así la prueba no depende de Supabase y verifica solo lo que se muestra.
const HOY = "2026-12-15";
const rango = { desde: "2026-12-01", hasta: "2026-12-31" };

type Opciones = { gastos?: number; aportes?: number; disponible?: number; sinGastos?: boolean };

function abrir({
  gastos = 1_984_500,
  aportes = 100_000,
  disponible = 1_115_500,
  sinGastos = false,
}: Opciones = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const periodo = {
    id: "dic",
    inicio: "2026-12-01",
    fin: "2026-12-31",
    salario: 4_000_000,
    salarioPresupuesto: 3_200_000,
    ingresosPresupuesto: 0,
    presupuesto: 3_200_000,
    gastos,
    aportesPresupuesto: aportes,
    usado: gastos + aportes,
    disponible,
    cerrado: false,
    recerradoAt: null,
  };
  qc.setQueryData(["presupuesto"], {
    perfilId: "yo",
    diaInicio: 1,
    salarioBase: 0,
    presupuestoSalarioBase: 0,
    categoriaSalarioId: null,
    periodos: [periodo],
  });
  qc.setQueryData(
    claveReporte("dic", HOY),
    leerReporte({
      periodo: { id: "dic", fecha_inicio: "2026-12-01", fecha_fin: "2026-12-31", cerrado: false },
      dias_total: 31,
      dia_actual: 15,
      presupuesto: 3_200_000,
      gastos,
      aportes,
      usado: gastos + aportes,
      disponible,
      serie: [],
      anterior: null,
      categorias: sinGastos
        ? []
        : [{ nombre: "Hogar", icono: "house", color: null, cantidad: 2, total: gastos }],
      otras: null,
      metodos: [],
      lugares: [],
      para_cerrar: null,
    }),
  );
  qc.setQueryData(["gastos", "rango", "este", null, null], rango);
  const lista = sinGastos
    ? []
    : [
        { id: "g1", titulo: "Mercado", fecha: HOY, valor: 50_000, estado: "confirmado" },
        { id: "g2", titulo: "Netflix", fecha: HOY, valor: 26_900, estado: "pendiente" },
      ].map((g) => ({ ...g, categoriaNombre: "Hogar", origenNombre: "Nequi" }));
  qc.setQueryData(["gastos", "lista", rango, filtrosIniciales, { limite: 10, desplazamiento: 0 }], {
    gastos: lista,
    total: lista.length,
    confirmados: 1,
    suma: 50_000,
  });
  qc.setQueryData(["periodicos", "pendientes"], []);
  qc.setQueryData(["deudas", "pendientes"], []);
  qc.setQueryData(["ahorros", "pendientes"], []);
  qc.setQueryData(["bolsas"], [{ id: "b1", nombre: "Nequi", saldo: -8_600 }]);
  qc.setQueryData(["ahorros"], []);
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const kpi = (nombre: string) => screen.getByRole("heading", { name: nombre }).parentElement!;

describe("Inicio (Etapa 11, S4 a S6)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${HOY}T15:00:00Z`));
  });
  afterEach(() => vi.useRealTimers());

  it("las tarjetas KPI separan gastos y aportes y reparten el disponible por día", () => {
    abrir();
    expect(kpi("Presupuesto")).toHaveTextContent("$3.200.000");
    expect(kpi("Usado")).toHaveTextContent("$2.084.500");
    expect(kpi("Usado")).toHaveTextContent("Gastos $1.984.500 · Aportes $100.000");
    // 1.115.500 entre los 17 días que quedan, incluido hoy.
    expect(kpi("Disponible")).toHaveTextContent("Unos $65.617 por día hasta el 31");
    expect(kpi("Promedio diario")).toHaveTextContent("$138.966");
    expect(screen.getByText("Día 15 de 31 · quedan 16 días")).toBeInTheDocument();
  });

  it("sin aportes, «Usado» dice el porcentaje del presupuesto", () => {
    abrir({ aportes: 0, disponible: 1_215_500 });
    expect(kpi("Usado")).toHaveTextContent("62 % del presupuesto");
  });

  it("si se pasó del presupuesto, el disponible lo dice", () => {
    abrir({ gastos: 3_300_000, aportes: 0, disponible: -100_000 });
    expect(kpi("Disponible")).toHaveTextContent("Te pasaste por $100.000");
  });

  it("los últimos gastos muestran solo los confirmados, y las bolsas su saldo", () => {
    abrir();
    const ultimos = screen.getByRole("region", { name: "Últimos gastos" });
    expect(within(ultimos).getByText("Mercado")).toBeInTheDocument();
    expect(within(ultimos).queryByText("Netflix")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Bolsas" })).toHaveTextContent("−$8.600");
    expect(screen.getByRole("region", { name: "Top de categorías" })).toHaveTextContent("Hogar");
  });

  it("sin gastos en el período muestra el estado vacío con Registrar gasto", () => {
    abrir({ gastos: 0, aportes: 0, disponible: 3_200_000, sinGastos: true });
    expect(screen.getByText("Aún no hay gastos en este período")).toBeInTheDocument();
    expect(screen.getByText(/Tienes \$3\.200\.000 disponibles/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Registrar gasto" }).length).toBeGreaterThan(1);
  });
});
