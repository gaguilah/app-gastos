import { expect, test, type Locator, type Page } from "@playwright/test";
import { bolsaDePrueba, clienteUsuario, esperarSaldo, hoyBogota, marca } from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

type Regla = { titulo: string; valor: number; bolsaId?: string; inicio?: string; lugar?: string };

/** Primer día del mes que viene: una regla que empieza ahí no crea pendientes. */
function mesQueViene(dia = 5) {
  const [anio, mes] = hoyBogota().split("-").map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, dia)).toISOString().slice(0, 10);
}

/** Regla mensual creada como el usuario; con inicio hoy deja su pendiente de hoy (S4). */
async function crearRegla({ titulo, valor, bolsaId, inicio = hoyBogota(), lugar }: Regla) {
  const db = await clienteUsuario();
  const categoria = await db.from("categorias").select("id").eq("nombre", "Hogar").single();
  const debito = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
  const { data, error } = await db.rpc("guardar_regla", {
    p_titulo: titulo,
    p_valor: valor,
    p_categoria_id: categoria.data!.id,
    ...(bolsaId ? { p_bolsa_id: bolsaId } : { p_medio_id: debito.data!.id }),
    p_frecuencia: "mensual",
    p_dia: Number(inicio.slice(8)),
    p_fecha_inicio: inicio,
    ...(lugar && { p_lugar_nombre: lugar }),
  });
  if (error) throw error;
  return data as string;
}

const pendientes = (page: Page) => page.getByRole("region", { name: "Pendientes de confirmar" });
const reglas = (page: Page) => page.getByRole("region", { name: "Reglas" });
/** Tarjeta (móvil y tablet) o fila (computador) dentro de un bloque, por su título exacto. */
const fila = (bloque: Locator, titulo: string) =>
  bloque.locator("tr, li").filter({ has: bloque.page().getByText(titulo, { exact: true }) });

/** Elige una acción del menú ⋮ dentro de un bloque: menú flotante u hoja inferior. */
async function accion(bloque: Locator, titulo: string, nombre: string) {
  const page = bloque.page();
  await bloque.getByRole("button", { name: `Acciones de «${titulo}»` }).click();
  await page
    .getByRole("menuitem", { name: nombre })
    .or(page.getByRole("dialog", { name: titulo }).getByRole("button", { name: nombre }))
    .click();
}

/** Busca el gasto en /gastos para no depender de lo que registren otras pruebas en paralelo. */
async function buscarEnGastos(page: Page, titulo: string) {
  await page.goto("/gastos");
  await page.getByRole("searchbox", { name: "Buscar por título o lugar" }).fill(titulo);
  const gasto = page.locator("tr, li").filter({ has: page.getByText(titulo, { exact: true }) });
  await expect(gasto).toBeVisible();
  return gasto;
}

test.describe("Gastos periódicos", () => {
  test("crear → generar → confirmar: la bolsa baja y el gasto deja de ser pendiente", async ({
    page,
  }) => {
    const m = marca();
    const bolsa = `Efectivo ${m}`;
    const titulo = `Gimnasio ${m}`;
    await bolsaDePrueba(bolsa, 100_000);
    await iniciarSesion(page, "/periodicos");

    await page.getByRole("button", { name: "Nueva regla" }).first().click();
    const formulario = page.getByRole("dialog", { name: "Nueva regla" });
    await formulario.getByLabel("Título").fill(titulo);
    await formulario.getByLabel("Valor").fill("20000");
    await formulario.getByText("Hogar", { exact: true }).click();
    await formulario.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await formulario.getByRole("button", { name: "Crear regla" }).click();
    await expect(formulario).toBeHidden();

    // El pendiente de hoy sale en Periódicos y en Gastos con su insignia, sin tocar el saldo.
    await expect(fila(pendientes(page), titulo)).toContainText("$20.000");
    await expect(fila(reglas(page), titulo)).toContainText("Activa");
    await expect(await buscarEnGastos(page, titulo)).toContainText("Pendiente");
    await esperarSaldo(page, bolsa, "$100.000");

    await page.goto("/periodicos");
    await fila(pendientes(page), titulo).getByRole("button", { name: "Confirmar" }).click();
    await expect(fila(pendientes(page), titulo)).toHaveCount(0);
    await expect(await buscarEnGastos(page, titulo)).not.toContainText("Pendiente");
    await esperarSaldo(page, bolsa, "$80.000");
  });

  test("ajustar el valor y usarlo en adelante cambia la regla", async ({ page }) => {
    const m = marca();
    const bolsa = `Nequi ${m}`;
    const titulo = `Internet ${m}`;
    const bolsaId = await bolsaDePrueba(bolsa, 200_000);
    await crearRegla({ titulo, valor: 95_000, bolsaId });
    await iniciarSesion(page, "/periodicos");

    await accion(pendientes(page), titulo, "Ajustar valor y confirmar");
    await expect(page.getByText("La regla dice $95.000")).toBeVisible();
    await page.getByLabel("Valor de esta vez").fill("99000");
    await page.getByRole("checkbox", { name: "Usar este valor en adelante" }).check();
    await page.getByRole("button", { name: "Confirmar gasto" }).click();

    await expect(fila(pendientes(page), titulo)).toHaveCount(0);
    await expect(fila(reglas(page), titulo)).toContainText("$99.000");
    await esperarSaldo(page, bolsa, "$101.000");
  });

  test("omitir esta vez: desaparece, el saldo no cambia y la regla sigue", async ({ page }) => {
    const m = marca();
    const bolsa = `Daviplata ${m}`;
    const titulo = `Netflix ${m}`;
    const bolsaId = await bolsaDePrueba(bolsa, 50_000);
    await crearRegla({ titulo, valor: 44_900, bolsaId });
    await iniciarSesion(page, "/periodicos");

    await accion(pendientes(page), titulo, "Omitir esta vez");
    const dialogo = page.getByRole("alertdialog");
    await expect(dialogo).toContainText(`¿Omitir «${titulo}» del`);
    await dialogo.getByRole("button", { name: "Omitir esta vez" }).click();

    await expect(fila(pendientes(page), titulo)).toHaveCount(0);
    await expect(fila(reglas(page), titulo)).toContainText("Activa");
    await page.goto("/gastos");
    await page.getByRole("searchbox", { name: "Buscar por título o lugar" }).fill(titulo);
    await expect(page.getByText(titulo, { exact: true })).toHaveCount(0);
    await esperarSaldo(page, bolsa, "$50.000");
  });

  test("pausar, reanudar y eliminar una regla con un gasto confirmado", async ({ page }) => {
    const m = marca();
    const titulo = `Club ${m}`;
    const regla = await crearRegla({ titulo, valor: 40_000 });
    const db = await clienteUsuario();
    const pendiente = await db.from("gastos").select("id").eq("regla_id", regla).single();
    const confirmado = await db.rpc("confirmar_gasto_pendiente", {
      p_gasto_id: pendiente.data!.id,
    });
    if (confirmado.error) throw confirmado.error;
    await iniciarSesion(page, "/periodicos");

    await accion(reglas(page), titulo, "Pausar");
    const pausar = page.getByRole("alertdialog", { name: `¿Pausar «${titulo}»?` });
    await pausar.getByRole("button", { name: "Pausar" }).click();
    await expect(fila(reglas(page), titulo)).toContainText("Pausada");

    await accion(reglas(page), titulo, "Reanudar");
    await expect(fila(reglas(page), titulo)).toContainText("Activa");

    await accion(reglas(page), titulo, "Eliminar");
    const eliminar = page.getByRole("alertdialog", { name: `¿Eliminar la regla «${titulo}»?` });
    await eliminar.getByRole("button", { name: "Eliminar regla" }).click();
    await expect(fila(reglas(page), titulo)).toHaveCount(0);
    // El gasto ya confirmado se conserva en el historial (S13).
    await expect(await buscarEnGastos(page, titulo)).toContainText("$40.000");
  });

  test("las tarjetas de reglas no se salen de la pantalla a lo ancho", async ({ page }) => {
    const m = marca();
    await crearRegla({
      titulo: `Arriendo ${m}`,
      valor: 1_450_000,
      inicio: mesQueViene(),
      lugar: `Inmobiliaria con un nombre bastante largo ${m}`,
    });
    await iniciarSesion(page, "/periodicos");
    await expect(fila(reglas(page), `Arriendo ${m}`)).toBeVisible();
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(desborde).toBeLessThanOrEqual(0);
  });
});
