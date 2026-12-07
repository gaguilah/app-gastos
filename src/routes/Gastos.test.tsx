import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast } from "sonner";
import { crearClienteConsultas } from "@/datos/consultas";
import { supabase } from "@/datos/supabase";
import { ponerMovil } from "@/test/setup";
import { Gastos } from "./Gastos";

const descargarExcel = vi.fn();
vi.mock("@/lib/excel", () => ({ descargarExcel: (o: unknown) => descargarExcel(o) }));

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
    { id: "cre", nombre: "Crédito", clase: "medio", clave_sistema: "credito" },
    { id: "bre", nombre: "Bre-B", clase: "canal" },
  ],
  uso_lugares: [],
  uso_formas_pago: [],
  lugares: [{ id: "pf", nombre: "La Puerta Falsa" }],
  personas: [],
  uso_personas: [],
};

const fila = (extra: Record<string, unknown>) => ({
  descripcion: null,
  created_at: "2026-11-25T14:00:00Z",
  categoria_id: "ali",
  subcategoria_id: null,
  categoria_nombre: "Alimentación",
  subcategoria_nombre: null,
  categoria_icono: "utensils",
  categoria_color: "#0f766e",
  lugar_id: null,
  lugar_nombre: null,
  bolsa_id: null,
  medio_id: "deb",
  canal_id: null,
  origen_nombre: "Débito",
  canal_nombre: null,
  es_ajuste: false,
  de_otro_modulo: false,
  estado: "confirmado",
  regla_id: null,
  regla_frecuencia: null,
  total_filas: 3,
  total_gastos: 3,
  total_valor: 228_900,
  ...extra,
});

let filas: unknown[];
let pendientes: unknown[] = [];
let cuotas: unknown[] = [];
const disponibleInicial = tablas.disponible_periodo;
const rpc = vi.fn();
let advertencia = false;

function datosLista() {
  filas = [
    fila({
      id: "g1",
      titulo: "Almuerzo",
      fecha: "2026-11-25",
      valor: 28_000,
      lugar_id: "pf",
      lugar_nombre: "La Puerta Falsa",
      bolsa_id: "neq",
      medio_id: null,
      origen_nombre: "Nequi",
      canal_id: "bre",
      canal_nombre: "Bre-B",
    }),
    fila({
      id: "g2",
      titulo: "Taxi al centro",
      fecha: "2026-11-25",
      valor: 14_500,
      categoria_nombre: "Transporte",
      bolsa_id: "efe",
      medio_id: null,
      origen_nombre: "Efectivo",
    }),
    fila({
      id: "g3",
      titulo: "Conteo de Efectivo",
      fecha: "2026-11-24",
      valor: 186_400,
      es_ajuste: true,
      bolsa_id: "efe",
      medio_id: null,
      origen_nombre: "Efectivo",
    }),
  ];
}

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
  const respuesta = (data: unknown) => Object.assign(ok(data), { single: () => ok(data) });
  Object.assign(supabase, {
    from: vi.fn((tabla: string) => ({ select: () => consulta(tabla) })),
    rpc: rpc.mockImplementation((nombre: string) => {
      if (nombre === "sugerir_lugares") return respuesta([{ id: "exi", nombre: "Éxito Calle 80" }]);
      if (nombre === "advertencia_sobrante") return respuesta(advertencia);
      if (nombre === "rango_filtro") return respuesta({ desde: "2026-11-01", hasta: "2026-11-30" });
      if (nombre === "buscar_gastos") return respuesta(filas);
      if (nombre === "eliminar_gasto") return respuesta(null);
      if (nombre === "pendientes_por_confirmar") return respuesta(pendientes);
      if (nombre === "cuotas_por_confirmar") return respuesta(cuotas);
      if (nombre === "confirmar_cuota") return respuesta(null);
      if (nombre === "confirmar_gasto_pendiente" || nombre === "omitir_gasto_pendiente")
        return respuesta(null);
      return respuesta("g-nuevo");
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
  pendientes = [];
  cuotas = [];
  datosLista();
  tablas.disponible_periodo = disponibleInicial;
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

  it("«¿Es un préstamo?» pasa al formulario de préstamo con el valor, la fecha y el origen", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo, { fecha: "2026-11-20", valor: "80.000" });
    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "¿Es un préstamo que hiciste? Regístralo en Préstamos",
      }),
    );
    const prestamo = await screen.findByRole("dialog", { name: "Nuevo préstamo" });
    expect(within(prestamo).getByLabelText("Valor prestado")).toHaveValue("80.000");
    expect(within(prestamo).getByLabelText("Fecha del préstamo")).toHaveValue("2026-11-20");
    expect(await within(prestamo).findByRole("radio", { name: "Débito" })).toBeChecked();
    expect(screen.queryByRole("dialog", { name: "Nuevo gasto" })).not.toBeInTheDocument();
  });

  it("«¿Pagaste con tarjeta de crédito?» abre una deuda de tarjeta con el valor, la fecha y el título", async () => {
    abrir();
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    await llenar(dialogo, { fecha: "2026-11-20", valor: "1.200.000" });
    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "¿Pagaste con tarjeta de crédito? Regístralo como deuda",
      }),
    );
    const deuda = await screen.findByRole("dialog", { name: "Nueva deuda" });
    expect(within(deuda).getByRole("radio", { name: "Tarjeta de crédito" })).toBeChecked();
    expect(within(deuda).getByLabelText("Total a pagar")).toHaveValue("1.200.000");
    expect(within(deuda).getByLabelText("Fecha de la compra")).toHaveValue("2026-11-20");
    expect(within(deuda).getByLabelText("Título")).toHaveValue("Almuerzo");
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

const abrirMenu = async (nombre: string) =>
  fireEvent.pointerDown(await screen.findByRole("button", { name: `Acciones de «${nombre}»` }), {
    button: 0,
    ctrlKey: false,
  });

describe("Lista de gastos", () => {
  it("en el móvil: tarjetas por día con su total y «lugar · origen · canal»", async () => {
    ponerMovil(true);
    abrir("/gastos");
    const hoy = await screen.findByRole("region", { name: "Hoy" });
    expect(within(hoy).getByText("$42.500")).toBeVisible();
    expect(within(hoy).getByText("La Puerta Falsa · Nequi · Bre-B")).toBeVisible();
    expect(within(hoy).getByText("Efectivo")).toBeVisible();
    expect(screen.getByRole("region", { name: "Ayer" })).toHaveTextContent("Ajuste de saldo");
    expect(screen.getByText("1 – 30 nov 2026 · 3 gastos · $228.900")).toBeVisible();
    expect(rpc).toHaveBeenCalledWith(
      "buscar_gastos",
      expect.objectContaining({ p_desde: "2026-11-01", p_hasta: "2026-11-30", p_limite: 50 }),
    );
  });

  it("en computador: tabla paginada que se ordena por valor", async () => {
    abrir("/gastos");
    const fila = (await screen.findByText("Almuerzo")).closest("tr")!;
    expect(within(fila).getByText("Nequi · Bre-B")).toBeVisible();
    expect(within(fila).getByText("La Puerta Falsa")).toBeVisible();
    expect(screen.getByText("Mostrando 3 de 3 gastos")).toBeVisible();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Ordenar por valor" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith(
        "buscar_gastos",
        expect.objectContaining({ p_orden: "valor", p_limite: 25, p_desplazamiento: 0 }),
      ),
    );
  });

  it("«Exportar a Excel» trae todas las páginas con los filtros y solo los confirmados", async () => {
    const lista = filas;
    const tanda = Array.from({ length: 200 }, (_, i) =>
      fila({ id: `t${i}`, titulo: `Gasto ${i}`, fecha: "2026-11-20", valor: 1_000 }),
    );
    const resto = [
      fila({
        id: "p",
        titulo: "Pendiente",
        fecha: "2026-11-19",
        valor: 9_000,
        estado: "pendiente",
      }),
      fila({ id: "u", titulo: "Último", fecha: "2026-11-18", valor: 2_000 }),
    ];
    const base = rpc.getMockImplementation()!;
    rpc.mockImplementation((nombre: string, args?: Record<string, unknown>) => {
      if (nombre === "buscar_gastos")
        filas = args?.p_limite !== 200 ? lista : args.p_desplazamiento === 0 ? tanda : resto;
      return base(nombre, args);
    });
    abrir("/gastos?q=a");
    fireEvent.click(await screen.findByRole("button", { name: "Exportar a Excel" }));
    await waitFor(() => expect(descargarExcel).toHaveBeenCalled());
    const llamadas = rpc.mock.calls.filter(([n, a]) => n === "buscar_gastos" && a.p_limite === 200);
    expect(llamadas.map(([, a]) => [a.p_desplazamiento, a.p_texto])).toEqual([
      [0, "a"],
      [200, "a"],
    ]);
    const { gastos, nombre } = descargarExcel.mock.calls[0]![0] as {
      gastos: { titulo: string; origen: string }[];
      nombre: string;
    };
    expect(gastos).toHaveLength(201);
    expect(gastos.at(-1)).toMatchObject({ titulo: "Último", origen: "Débito" });
    expect(nombre).toBe("gastos-2026-11-01_2026-11-30.xlsx");
  });

  it("vacío: invita a registrar", async () => {
    filas = [];
    abrir("/gastos");
    expect(await screen.findByText("Aún no hay gastos en este período")).toBeVisible();
  });

  it("un ajuste de saldo no se edita ni se duplica, pero sí se elimina", async () => {
    abrir("/gastos");
    await abrirMenu("Conteo de Efectivo");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: /Editar/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(within(menu).getByRole("menuitem", { name: /Eliminar/ })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("ver detalle y de ahí editar con los datos del gasto", async () => {
    abrir("/gastos");
    await abrirMenu("Almuerzo");
    fireEvent.click(await screen.findByRole("menuitem", { name: /Ver detalle/ }));
    const detalle = await screen.findByRole("dialog", { name: "Detalle del gasto" });
    expect(within(detalle).getByText("Miércoles, 25 de noviembre de 2026")).toBeVisible();
    fireEvent.click(within(detalle).getByRole("button", { name: "Editar" }));
    const formulario = await screen.findByRole("dialog", { name: "Editar gasto" });
    expect(within(formulario).getByLabelText("Título")).toHaveValue("Almuerzo");
    expect(within(formulario).getByRole("combobox", { name: "Lugar" })).toHaveValue(
      "La Puerta Falsa",
    );
  });

  it("duplicar copia el gasto con la fecha de hoy", async () => {
    abrir("/gastos");
    await abrirMenu("Taxi al centro");
    fireEvent.click(await screen.findByRole("menuitem", { name: /Duplicar/ }));
    const formulario = await screen.findByRole("dialog", { name: "Nuevo gasto" });
    expect(within(formulario).getByLabelText("Título")).toHaveValue("Taxi al centro");
    expect(within(formulario).getByLabelText("Fecha")).toHaveValue("2026-11-25");
    fireEvent.click(within(formulario).getByRole("button", { name: "Guardar gasto" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith(
        "guardar_gasto",
        expect.objectContaining({ p_id: undefined, p_titulo: "Taxi al centro", p_bolsa_id: "efe" }),
      ),
    );
  });

  it("eliminar dice cuánto sube el disponible y qué se conserva", async () => {
    tablas.disponible_periodo = [
      {
        periodo_id: "nov",
        fecha_inicio: "2026-11-01",
        fecha_fin: "2026-11-30",
        presupuesto: 1_000_000,
        disponible: 500_000,
      },
    ];
    abrir("/gastos");
    await abrirMenu("Almuerzo");
    fireEvent.click(await screen.findByRole("menuitem", { name: /Eliminar/ }));
    const dialogo = await screen.findByRole("alertdialog", { name: "¿Eliminar «Almuerzo»?" });
    await waitFor(() =>
      expect(dialogo).toHaveTextContent(
        "El gasto de $28.000 sale del período y el disponible sube a $528.000. Nequi vuelve a $440.300. El lugar «La Puerta Falsa» y la categoría se conservan.",
      ),
    );
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar gasto" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("eliminar_gasto", { p_id: "g1" }));
  });
});

describe("Pendientes de una regla (Etapa 8, S10, S11)", () => {
  /** Lista con un pendiente hoy y un gasto ya confirmado de otra regla. */
  function conPendiente() {
    const comunes = { total_filas: 4, total_gastos: 3, total_valor: 228_900 };
    filas = [
      fila({
        id: "p1",
        titulo: "Gimnasio",
        fecha: "2026-11-25",
        valor: 120_000,
        estado: "pendiente",
        regla_id: "gim",
        regla_frecuencia: "mensual",
        ...comunes,
      }),
      ...filas.map((f) => ({ ...(f as object), ...comunes })),
    ];
    (filas[1] as Record<string, unknown>).regla_id = "alm";
    (filas[1] as Record<string, unknown>).regla_frecuencia = "semanal";
    pendientes = [
      {
        id: "p1",
        titulo: "Gimnasio",
        fecha: "2026-11-25",
        valor: 120_000,
        regla_id: "gim",
        regla_valor: 125_000,
        frecuencia: "mensual",
        categoria_nombre: "Alimentación",
        categoria_icono: "utensils",
        categoria_color: "#0f766e",
        lugar_nombre: null,
        origen_nombre: "Débito",
        canal_nombre: null,
      },
    ];
  }

  it("sale en su día con la insignia y no suma en el total del día ni del resumen", async () => {
    conPendiente();
    ponerMovil(true);
    abrir("/gastos");
    const hoy = await screen.findByRole("region", { name: "Hoy" });
    expect(within(hoy).getByText("Gimnasio")).toBeVisible();
    expect(within(hoy).getByText("Pendiente")).toBeVisible();
    expect(within(hoy).getByText("$42.500")).toBeVisible();
    expect(screen.getByText("1 – 30 nov 2026 · 3 gastos · $228.900")).toBeVisible();
  });

  it("su menú es Confirmar, Ajustar u Omitir, sin editar ni duplicar", async () => {
    conPendiente();
    abrir("/gastos");
    await abrirMenu("Gimnasio");
    const menu = await screen.findByRole("menu");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((m) => m.textContent),
    ).toEqual(["Confirmar", "Ajustar valor y confirmar", "Omitir esta vez"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Confirmar" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("confirmar_gasto_pendiente", {
        p_gasto_id: "p1",
        p_en_adelante: false,
      }),
    );
  });

  it("ajustar muestra lo que dice la regla y confirma con el valor nuevo", async () => {
    conPendiente();
    abrir("/gastos");
    await abrirMenu("Gimnasio");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ajustar valor y confirmar" }));
    const dialogo = await screen.findByRole("dialog", { name: "Gimnasio" });
    expect(within(dialogo).getByText("Periódico mensual · Débito")).toBeVisible();
    expect(await within(dialogo).findByText("La regla dice $125.000")).toBeVisible();
    fireEvent.change(within(dialogo).getByLabelText("Valor de esta vez"), {
      target: { value: "130.000" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar gasto" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("confirmar_gasto_pendiente", {
        p_gasto_id: "p1",
        p_valor: 130_000,
        p_en_adelante: false,
      }),
    );
  });

  it("omitir pide confirmación", async () => {
    conPendiente();
    abrir("/gastos");
    await abrirMenu("Gimnasio");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Omitir esta vez" }));
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Omitir «Gimnasio» del Miércoles, 25 de noviembre de 2026?",
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Omitir esta vez" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("omitir_gasto_pendiente", { p_gasto_id: "p1" }),
    );
  });

  it("un gasto ya confirmado de una regla dice de cuál viene y se puede editar", async () => {
    conPendiente();
    abrir("/gastos");
    await abrirMenu("Almuerzo");
    fireEvent.click(await screen.findByRole("menuitem", { name: /Ver detalle/ }));
    const detalle = await screen.findByRole("dialog", { name: "Detalle del gasto" });
    expect(within(detalle).getByText("Alimentación · Periódico semanal")).toBeVisible();
    expect(within(detalle).getByRole("button", { name: "Editar" })).toBeVisible();
  });
});

describe("Filtros y búsqueda", () => {
  const ultimaBusqueda = () =>
    rpc.mock.calls.filter(([nombre]) => nombre === "buscar_gastos").at(-1)?.[1] as Record<
      string,
      unknown
    >;

  it("lee los filtros de la dirección y los manda a la búsqueda", async () => {
    abrir("/gastos?periodo=anterior&cat=ali&forma=deb&lugar=pf&min=1000&q=taxi");
    expect(
      await screen.findByRole("button", { name: "Período anterior · 4 filtros" }),
    ).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Buscar por título o lugar" })).toHaveValue(
      "taxi",
    );
    await waitFor(() =>
      expect(ultimaBusqueda()).toMatchObject({
        p_categorias: ["ali"],
        p_formas: ["deb"],
        p_lugar: "pf",
        p_monto_min: 1000,
        p_texto: "taxi",
      }),
    );
    expect(rpc).toHaveBeenCalledWith("rango_filtro", { p_opcion: "anterior" });
  });

  it("el panel aplica categoría y forma de pago y cuenta lo que mostrará", async () => {
    const router = abrir("/gastos");
    fireEvent.click(await screen.findByRole("button", { name: "Este período" }));
    const panel = screen.getByRole("region", { name: "Filtros" });
    fireEvent.click(await within(panel).findByRole("button", { name: "Transporte" }));
    fireEvent.click(await within(panel).findByRole("button", { name: "Débito" }));
    expect(within(panel).getByRole("button", { name: "Transporte" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(panel).queryByRole("button", { name: "Salario" })).toBeNull();
    fireEvent.click(await within(panel).findByRole("button", { name: "Ver 3 gastos" }));
    await waitFor(() => expect(router.state.location.search).toBe("?cat=tra&forma=deb"));
    expect(screen.queryByRole("region", { name: "Filtros" })).toBeNull();
    expect(screen.getByRole("button", { name: "Este período · 2 filtros" })).toBeVisible();
  });

  it("un rango personalizado pide sus dos fechas en orden", async () => {
    abrir("/gastos");
    fireEvent.click(await screen.findByRole("button", { name: "Este período" }));
    const panel = screen.getByRole("region", { name: "Filtros" });
    fireEvent.click(within(panel).getByRole("button", { name: "Rango personalizado" }));
    expect(within(panel).getByRole("button", { name: "Aplicar filtros" })).toBeDisabled();
    fireEvent.change(within(panel).getByLabelText("Desde"), { target: { value: "2026-11-20" } });
    fireEvent.change(within(panel).getByLabelText("Hasta"), { target: { value: "2026-11-10" } });
    expect(
      within(panel).getByText("La fecha final debe ser igual o posterior a la inicial."),
    ).toBeVisible();
    expect(within(panel).getByRole("button", { name: "Aplicar filtros" })).toBeDisabled();
  });

  it("la búsqueda espera a que se deje de escribir", async () => {
    const router = abrir("/gastos");
    const buscar = await screen.findByRole("searchbox", { name: "Buscar por título o lugar" });
    fireEvent.change(buscar, { target: { value: "taxi" } });
    await waitFor(() => expect(router.state.location.search).toBe("?q=taxi"));
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ p_texto: "taxi" }));
  });

  it("sin resultados con filtros: ofrece quitarlos", async () => {
    filas = [];
    const router = abrir("/gastos?cat=ali");
    expect(await screen.findByText("No hay gastos con estos filtros")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("en el móvil los filtros se abren en una hoja", async () => {
    ponerMovil(true);
    abrir("/gastos");
    fireEvent.click(await screen.findByRole("button", { name: "Este período" }));
    const hoja = await screen.findByRole("dialog", { name: "Filtros" });
    expect(within(hoja).getByRole("button", { name: "Limpiar" })).toBeVisible();
  });
});

describe("Préstamos y cuotas en Gastos (Etapa 9, S8 y S14)", () => {
  const comunes = { total_filas: 2, total_gastos: 2, total_valor: 180_000 };
  beforeEach(() => {
    filas = [
      fila({
        id: "gp",
        titulo: "Préstamo a Andrés",
        fecha: "2026-11-25",
        valor: 80_000,
        de_otro_modulo: true,
        prestamo_id: "pr1",
        ...comunes,
      }),
      fila({
        id: "gq",
        titulo: "Libre inversión",
        fecha: "2026-11-10",
        valor: 300_000,
        de_otro_modulo: true,
        deuda_id: "d2",
        cuota_numero: 4,
        num_cuotas: 24,
        entidad_nombre: "Banco Uno",
        ...comunes,
      }),
      fila({
        id: "ga",
        titulo: "Abono vehículo",
        fecha: "2026-11-09",
        valor: 500_000,
        de_otro_modulo: true,
        deuda_id: "d3",
        ...comunes,
      }),
      fila({
        id: "gc",
        titulo: "Portátil",
        fecha: "2026-11-24",
        valor: 100_000,
        estado: "pendiente",
        de_otro_modulo: true,
        deuda_id: "d1",
        cuota_numero: 2,
        num_cuotas: 12,
        entidad_nombre: "Visa",
        ...comunes,
      }),
    ];
    cuotas = [
      {
        id: "gc",
        titulo: "Portátil",
        fecha: "2026-11-24",
        valor: 100_000,
        deuda_id: "d1",
        numero: 2,
        num_cuotas: 12,
        persona_nombre: "Visa",
        bolsa_id: null,
        medio_id: "deb",
        canal_id: null,
        origen_nombre: "Débito",
        canal_nombre: null,
        afecta_presupuesto: true,
        saldo: 1_100_000,
      },
    ];
  });

  function abrirCon() {
    const router = createMemoryRouter(
      [
        { path: "/gastos", Component: Gastos },
        { path: "/prestamos", Component: () => null },
      ],
      { initialEntries: ["/gastos"] },
    );
    render(
      <QueryClientProvider client={crearClienteConsultas()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    return router;
  }

  it("el gasto de un préstamo lleva la insignia y solo ofrece «Ver préstamo»", async () => {
    const router = abrirCon();
    expect(await screen.findByText("Préstamo")).toBeVisible();
    await abrirMenu("Préstamo a Andrés");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: /Editar/ })).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Ver préstamo" }));
    await waitFor(() => expect(router.state.location.search).toBe("?ver=pr1"));
  });

  it("una cuota pendiente dice de cuál es y se confirma o se ajusta, sin «Omitir»", async () => {
    abrirCon();
    expect(await screen.findByText("Cuota 2 de 12 · Visa")).toBeVisible();
    await abrirMenu("Portátil");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: /Omitir/ })).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Ajustar valor y confirmar" }));
    const dialogo = await screen.findByRole("dialog", { name: "Confirmar cuota de «Portátil»" });
    fireEvent.change(within(dialogo).getByLabelText("Valor pagado"), {
      target: { value: "120.000" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cuota" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("confirmar_cuota", { p_gasto_id: "gc", p_valor: 120_000 }),
    );
  });

  it("una cuota pagada se deshace desde Gastos y un abono se elimina", async () => {
    abrirCon();
    await abrirMenu("Libre inversión");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Ver deuda" })).toBeVisible();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Deshacer confirmación" }));
    const deshacer = await screen.findByRole("alertdialog", {
      name: "¿Deshacer la cuota 4 de 24?",
    });
    fireEvent.click(within(deshacer).getByRole("button", { name: "Deshacer confirmación" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("deshacer_cuota", { p_gasto_id: "gq" }));

    await abrirMenu("Abono vehículo");
    const otro = await screen.findByRole("menu");
    expect(within(otro).queryByRole("menuitem", { name: "Deshacer confirmación" })).toBeNull();
    fireEvent.click(within(otro).getByRole("menuitem", { name: "Eliminar abono" }));
    const eliminar = await screen.findByRole("alertdialog", { name: "¿Eliminar este abono?" });
    expect(within(eliminar).getByText(/Se quita el abono de \$500\.000/)).toBeVisible();
  });
});
