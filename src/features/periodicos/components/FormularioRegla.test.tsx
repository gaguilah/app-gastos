import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { crearClienteConsultas } from "@/datos/consultas";
import type { Regla } from "@/datos/periodicos";
import { supabase } from "@/datos/supabase";
import { FormularioRegla } from "./FormularioRegla";

const categoria = (id: string, nombre: string, tipo: string) => ({
  id,
  nombre,
  icono: "house",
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
    { periodo_id: "nov", fecha_inicio: "2026-11-01", fecha_fin: "2026-11-30", presupuesto: 0 },
  ],
  periodos: [{ id: "nov", cerrado_at: null, recerrado_at: null }],
  bolsas: [{ id: "efe", nombre: "Efectivo" }],
  saldos_bolsa: [{ bolsa_id: "efe", saldo: 35_000 }],
  uso_bolsas: [],
  categorias: [categoria("hog", "Hogar", "gasto"), categoria("sal", "Salario", "ingreso")],
  uso_categorias: [],
  formas_pago: [
    { id: "deb", nombre: "Débito", clase: "medio" },
    { id: "cre", nombre: "Crédito", clase: "medio" },
  ],
};

const rpc = vi.fn();

function falsoSupabase() {
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const consulta = (tabla: string) => {
    const cadena = Object.assign(ok(tablas[tabla]), {
      eq: () => cadena,
      not: () => cadena,
      in: () => cadena,
      neq: () => cadena,
      order: () => cadena,
      single: () => ok(tablas[tabla]),
    });
    return cadena;
  };
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation(() => ok("r-nueva")),
  });
}

const regla: Regla = {
  id: "r1",
  titulo: "Gimnasio",
  valor: 20_000,
  descripcion: null,
  categoriaId: "hog",
  subcategoriaId: null,
  categoriaNombre: "Hogar",
  categoriaIcono: "house",
  categoriaColor: "#0f766e",
  lugarId: null,
  lugarNombre: null,
  bolsaId: null,
  medioId: "deb",
  canalId: null,
  origenNombre: "Débito",
  canalNombre: null,
  frecuencia: "mensual",
  intervalo: 1,
  dia: 14,
  fechaInicio: "2026-10-14",
  repeticiones: 12,
  proximaFecha: "2026-12-14",
  pausada: false,
  hechas: 2,
  pendientes: 0,
  terminada: false,
};

const alCambiar = vi.fn();

function abrir(conRegla?: Regla) {
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <FormularioRegla abierta alCambiar={alCambiar} hoy="2026-11-25" regla={conRegla} />
    </QueryClientProvider>,
  );
  return screen.getByRole("dialog");
}

async function llenar(dialogo: HTMLElement) {
  fireEvent.change(within(dialogo).getByLabelText("Título"), { target: { value: "Arriendo" } });
  fireEvent.change(within(dialogo).getByLabelText("Valor"), { target: { value: "900.000" } });
  fireEvent.click(await within(dialogo).findByRole("radio", { name: /Hogar/ }));
  fireEvent.click(await within(dialogo).findByRole("radio", { name: "Débito" }));
}

const guardado = () => rpc.mock.calls.find(([nombre]) => nombre === "guardar_regla")?.[1];

beforeEach(() => {
  vi.clearAllMocks();
  falsoSupabase();
});

describe("Nueva regla", () => {
  it("por defecto es mensual desde hoy, indefinida, y describe la serie", async () => {
    const dialogo = abrir();
    expect(within(dialogo).getByRole("heading", { name: "Nueva regla" })).toBeVisible();
    expect(within(dialogo).getByRole("radio", { name: "Mensual" })).toBeChecked();
    expect(within(dialogo).getByRole("radio", { name: "Nunca" })).toBeChecked();
    expect(within(dialogo).getByLabelText("Inicia")).toHaveValue("2026-11-25");
    expect(within(dialogo).getByRole("status")).toHaveTextContent("Mensual, día 25");
    expect(within(dialogo).queryByRole("radio", { name: "Crédito" })).not.toBeInTheDocument();
  });

  it("guarda la regla con la serie elegida", async () => {
    const dialogo = abrir();
    await llenar(dialogo);
    fireEvent.change(within(dialogo).getByLabelText("Día del mes"), { target: { value: "1" } });
    expect(within(dialogo).getByRole("status")).toHaveTextContent("Mensual, día 1");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Crear regla" }));
    await waitFor(() => expect(alCambiar).toHaveBeenCalledWith(false));
    expect(guardado()).toMatchObject({
      p_titulo: "Arriendo",
      p_valor: 900_000,
      p_frecuencia: "mensual",
      p_intervalo: 1,
      p_dia: 1,
      p_fecha_inicio: "2026-11-25",
      p_medio_id: "deb",
      p_categoria_id: "hog",
      p_repeticiones: undefined,
      p_id: undefined,
    });
  });

  it("«Personalizada» pide cada cuántos y la unidad", async () => {
    const dialogo = abrir();
    await llenar(dialogo);
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Personalizada" }));
    fireEvent.change(within(dialogo).getByLabelText("Cada"), { target: { value: "3" } });
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Días" }));
    expect(within(dialogo).getByRole("status")).toHaveTextContent("Cada 3 días");
    expect(within(dialogo).queryByLabelText("Día del mes")).not.toBeInTheDocument();
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Tras N repeticiones" }));
    fireEvent.change(within(dialogo).getByLabelText("Número de repeticiones"), {
      target: { value: "10" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Crear regla" }));
    await waitFor(() => expect(guardado()).toBeDefined());
    expect(guardado()).toMatchObject({
      p_frecuencia: "cada_n_dias",
      p_intervalo: 3,
      p_dia: undefined,
      p_repeticiones: 10,
    });
  });

  it("marca lo que falta y no deja empezar antes del período en curso", async () => {
    const dialogo = abrir();
    await within(dialogo).findByRole("radio", { name: "Débito" });
    fireEvent.change(within(dialogo).getByLabelText("Inicia"), {
      target: { value: "2026-10-31" },
    });
    fireEvent.click(within(dialogo).getByRole("radio", { name: "Tras N repeticiones" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Crear regla" }));
    expect(
      await within(dialogo).findByText("Escribe un título para reconocer el gasto."),
    ).toBeVisible();
    expect(within(dialogo).getByText("Escribe el valor del gasto.")).toBeVisible();
    expect(
      within(dialogo).getByText("La fecha de inicio no puede ser anterior al período en curso."),
    ).toBeVisible();
    expect(within(dialogo).getByText("Escribe 1 o más repeticiones.")).toBeVisible();
    expect(within(dialogo).getByText("Elige una bolsa o un medio directo.")).toBeVisible();
    expect(guardado()).toBeUndefined();
  });
});

describe("Editar regla", () => {
  it("carga la regla, conserva su inicio anterior al período y guarda con su id", async () => {
    const dialogo = abrir(regla);
    expect(within(dialogo).getByRole("heading", { name: "Editar «Gimnasio»" })).toBeVisible();
    expect(within(dialogo).getByLabelText("Día del mes")).toHaveValue("14");
    expect(within(dialogo).getByLabelText("Número de repeticiones")).toHaveValue("12");
    expect(within(dialogo).getByText("Ya se generaron 2: no pueden ser menos.")).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor"), { target: { value: "25.000" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(guardado()).toBeDefined());
    expect(guardado()).toMatchObject({
      p_id: "r1",
      p_valor: 25_000,
      p_dia: 14,
      p_fecha_inicio: "2026-10-14",
      p_repeticiones: 12,
    });
  });
});
