import { expect, test, type Locator, type Page } from "@playwright/test";
import { leerExcel, leerPdf, pesos } from "./apoyo/archivos";
import { clienteUsuario, hoyBogota, marca } from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

/** Gastos de hoy desde Débito, con títulos «<prefijo> n» y valores 1.000 + n. */
async function gastosDeHoy(prefijo: string, cantidad: number, categoria = "Transporte") {
  const db = await clienteUsuario();
  const cat = await db.from("categorias").select("id").eq("nombre", categoria).single();
  const debito = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
  const { error } = await db.from("gastos").insert(
    Array.from({ length: cantidad }, (_, i) => ({
      titulo: `${prefijo} ${i + 1}`,
      fecha: hoyBogota(),
      valor: 1_000 + i + 1,
      categoria_id: cat.data!.id,
      medio_id: debito.data!.id,
    })),
  );
  if (error) throw error;
  return cat.data!.id as string;
}

/** Suma el primer monto de cada fila de una lista de barras. */
async function sumaBarras(bloque: Locator) {
  // allInnerTexts no espera: primero, que la lista esté pintada. innerText separa el monto del
  // porcentaje con un salto de línea (textContent los pega: «$280.00090 %»).
  await expect(bloque.getByRole("listitem").first()).toBeVisible();
  const filas = await bloque.getByRole("listitem").allInnerTexts();
  return filas.reduce((suma, f) => suma + pesos(/[−-]?\$[\d.]+/.exec(f)?.[0] ?? "0"), 0);
}

async function descargar(page: Page, boton: string) {
  const [descarga] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: boton }).click(),
  ]);
  return descarga;
}

test.describe("Inicio y Reportes (Etapa 11)", () => {
  test("Inicio: disponible = presupuesto − usado, con lo del período en curso", async ({
    page,
  }) => {
    await gastosDeHoy(`Inicio ${marca()}`, 1);
    await iniciarSesion(page, "/");
    const kpi = page.getByRole("region", { name: "Resumen del período" });
    const cifra = (nombre: string) =>
      kpi
        .locator("div")
        .filter({ has: page.getByRole("heading", { name: nombre, exact: true }) })
        .locator("p")
        .first();
    await expect(cifra("Usado")).toContainText("$");
    const [presupuesto, usado, disponible] = await Promise.all(
      ["Presupuesto", "Usado", "Disponible"].map(async (n) => pesos(await cifra(n).innerText())),
    );
    expect(usado).toBeGreaterThan(0);
    expect(disponible).toBe(presupuesto! - usado!);
    await expect(page.getByRole("region", { name: "Últimos gastos" })).toBeVisible();
  });

  test("Reportes: categorías, métodos de pago y el Excel suman lo mismo; el PDF trae las secciones", async ({
    page,
  }) => {
    const prefijo = `Reporte ${marca()}`;
    await gastosDeHoy(prefijo, 2);
    await iniciarSesion(page, "/reportes");
    await expect(
      page.getByRole("heading", { level: 1, name: "Resumen del período" }),
    ).toBeVisible();

    // Categorías y métodos salen del mismo reporte en pantalla.
    const categorias = await sumaBarras(page.getByRole("region", { name: "Gasto por categoría" }));
    const metodos = await sumaBarras(page.getByRole("region", { name: "Métodos de pago" }));
    expect(categorias).toBeGreaterThan(0);
    expect(metodos).toBe(categorias);
    // Otras pruebas registran gastos en paralelo, así que el total del Excel no se compara con la
    // pantalla (esa igualdad la prueba pgTAP en reportes.test.sql): trae los gastos de esta prueba
    // y su total es la suma de sus filas.
    const excel = await leerExcel(await descargar(page, "Exportar a Excel"));
    expect(excel.titulos).toEqual(expect.arrayContaining([`${prefijo} 1`, `${prefijo} 2`]));
    expect(excel.valores.reduce((a, b) => a + b, 0)).toBe(excel.total);
    expect(excel.filasDatos).toBe(excel.valores.length);

    const pdf = await descargar(page, "Exportar a PDF");
    expect(pdf.suggestedFilename()).toMatch(/^reporte-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.pdf$/);
    const texto = await leerPdf(pdf);
    for (const seccion of [
      "Resumen del período",
      "Frente al período anterior",
      "Acumulado contra el presupuesto",
      "Gasto por categoría",
      "Métodos de pago",
      "Top de lugares",
    ])
      expect(texto).toContain(seccion);
  });

  test("Gastos: el Excel trae todo lo filtrado aunque ocupe más de una página", async ({
    page,
  }) => {
    const prefijo = `Excel ${marca()}`;
    const categoria = await gastosDeHoy(prefijo, 30);
    await iniciarSesion(page, `/gastos?q=${encodeURIComponent(prefijo)}&cat=${categoria}`);
    const esperado = Array.from({ length: 30 }, (_, i) => 1_000 + i + 1).reduce((a, b) => a + b);
    await expect(page.getByText(/· 30 gastos ·/)).toContainText(
      `$${new Intl.NumberFormat("es-CO").format(esperado)}`,
    );

    const descarga = await descargar(page, "Exportar a Excel");
    expect(descarga.suggestedFilename()).toMatch(
      /^gastos-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.xlsx$/,
    );
    const excel = await leerExcel(descarga);
    expect(excel.filasDatos).toBe(30);
    expect(excel.total).toBe(esperado);
  });
});
