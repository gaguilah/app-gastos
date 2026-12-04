import { expect, test, type Page } from "@playwright/test";
import {
  bolsaDePrueba,
  clienteUsuario,
  elegirAccion,
  esperarSaldo,
  hoyBogota,
  marca,
  mesAnterior,
  registro,
} from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

/** Marca sin dígitos: el nombre de una tarjeta y el título de una deuda no admiten 4 seguidos. */
const marcaLetras = () => marca().replace(/\d/g, (d) => "ghijklmnop"[Number(d)]!);

async function idDebito() {
  const db = await clienteUsuario();
  const { data, error } = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
  if (error) throw error;
  return data.id as string;
}

type Deuda = {
  tipo: "credito" | "tarjeta" | "persona";
  entidad: string;
  titulo: string;
  fecha: string;
  total: number;
  cuotas: number;
  valorCuota: number;
  dia: number;
};

/** Deuda creada como el usuario, pagada desde Débito y sin cuotas pagadas antes de la app. */
async function crearDeuda(d: Deuda) {
  const db = await clienteUsuario();
  const { data, error } = await db.rpc("guardar_deuda", {
    p_tipo: d.tipo,
    p_titulo: d.titulo,
    p_fecha: d.fecha,
    p_total: d.total,
    p_num_cuotas: d.cuotas,
    p_valor_cuota: d.valorCuota,
    p_dia_pago: d.dia,
    p_persona_nombre: d.entidad,
    p_medio_id: await idDebito(),
    p_cuotas_pagadas: 0,
  });
  if (error) throw error;
  return data as string;
}

/** Detalle de un préstamo o una deuda: se abre tocando su nombre en la lista. */
async function abrirDetalle(page: Page, nombre: string) {
  await page
    .getByRole("button", { name: new RegExp(`^${nombre}`) })
    .first()
    .click();
  const detalle = page.getByRole("dialog", { name: nombre });
  await expect(detalle).toBeVisible();
  return detalle;
}

const desborde = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("Préstamos que hago", () => {
  test("prestar → pago parcial → corregir el pago → eliminarlo", async ({ page }) => {
    const m = marca();
    const bolsa = `Efectivo ${m}`;
    const persona = `Andrés ${m}`;
    await bolsaDePrueba(bolsa, 100_000);
    await iniciarSesion(page, "/prestamos");

    await page.getByRole("button", { name: "Nuevo préstamo" }).first().click();
    const formulario = page.getByRole("dialog", { name: "Nuevo préstamo" });
    await formulario.getByRole("combobox", { name: "Persona" }).fill(persona);
    await formulario.getByLabel("Valor prestado").fill("80000");
    await formulario.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await formulario.getByRole("button", { name: "Guardar préstamo" }).click();
    await expect(formulario).toBeHidden();

    // Criterio de la spec: Efectivo con $100.000, presto $80.000 → queda en $20.000.
    await expect(registro(page, persona)).toContainText("Pendiente");
    await expect(registro(page, persona)).toContainText("$80.000");
    await esperarSaldo(page, bolsa, "$20.000");

    await page.goto("/prestamos");
    await (await elegirAccion(page, persona, "Registrar pago")).click();
    const pago = page.getByRole("dialog", { name: `Registrar pago de ${persona}` });
    await pago.getByLabel("Valor recibido").fill("30000");
    await expect(pago).toContainText("Quedaría un saldo de $50.000.");
    await pago.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await pago.getByRole("button", { name: "Registrar pago" }).click();
    await expect(pago).toBeHidden();
    await expect(registro(page, persona)).toContainText("Parcial");

    // S26: el pago se corrige desde el detalle; con el saldo completo el préstamo queda pagado.
    let detalle = await abrirDetalle(page, persona);
    await detalle.getByRole("button", { name: /^Editar pago del/ }).click();
    const editar = page.getByRole("dialog", { name: `Editar pago de ${persona}` });
    await editar.getByLabel("Valor recibido").fill("80000");
    await expect(editar).toContainText("El préstamo queda pagado.");
    await editar.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(editar).toBeHidden();
    await expect(registro(page, persona)).toContainText("Pagado");
    await esperarSaldo(page, bolsa, "$100.000");

    await page.goto("/prestamos");
    detalle = await abrirDetalle(page, persona);
    await detalle.getByRole("button", { name: /^Eliminar pago del/ }).click();
    const eliminar = page.getByRole("alertdialog", { name: "¿Eliminar este pago?" });
    await expect(eliminar).toContainText("El saldo vuelve a $80.000.");
    await eliminar.getByRole("button", { name: "Eliminar pago" }).click();
    await expect(eliminar).toBeHidden();
    await expect(registro(page, persona)).toContainText("Pendiente");
    await esperarSaldo(page, bolsa, "$20.000");
  });
});

test.describe("Deudas", () => {
  test("tarjeta: la cuota que llegó se confirma y se deshace", async ({ page }) => {
    const l = marcaLetras();
    const entidad = `Visa ${l}`;
    const titulo = `Portátil ${l}`;
    const nombre = `${entidad} · ${titulo}`;
    // Compra del mes pasado con pago el día 1: la cuota 1 (el 1 de este mes) ya llegó.
    await crearDeuda({
      tipo: "tarjeta",
      entidad,
      titulo,
      fecha: mesAnterior(20),
      total: 300_000,
      cuotas: 3,
      valorCuota: 100_000,
      dia: 1,
    });
    await iniciarSesion(page, "/deudas");

    const pendientes = page.getByRole("region", { name: "Cuotas por confirmar" });
    const cuota = pendientes.locator("li").filter({ hasText: titulo });
    await expect(cuota).toContainText("Cuota 1 de 3");
    await cuota.getByRole("button", { name: "Confirmar cuota" }).click();
    const confirmar = page.getByRole("dialog", { name: `Confirmar cuota de «${titulo}»` });
    await confirmar.getByRole("button", { name: "Confirmar cuota" }).click();
    await expect(confirmar).toBeHidden();
    await expect(cuota).toHaveCount(0);
    await expect(registro(page, nombre)).toContainText("$200.000");

    // S27: la última cuota pagada vuelve a quedar por confirmar.
    const detalle = await abrirDetalle(page, nombre);
    const cuotas = detalle.getByRole("region", { name: "Cuotas" });
    await expect(cuotas.getByRole("listitem")).toHaveCount(3);
    await cuotas.getByRole("button", { name: "Deshacer confirmación de la cuota 1" }).click();
    const deshacer = page.getByRole("alertdialog", { name: "¿Deshacer la cuota 1 de 3?" });
    await deshacer.getByRole("button", { name: "Deshacer confirmación" }).click();
    await expect(deshacer).toBeHidden();
    await expect(cuota).toContainText("$100.000");
    await expect(registro(page, nombre)).toContainText("$300.000");
  });

  test("crédito: un abono reduce el plazo y al eliminarlo vuelve el plan", async ({ page }) => {
    const l = marcaLetras();
    const entidad = `Banco ${l}`;
    const titulo = `Libre inversión ${l}`;
    const nombre = `${entidad} · ${titulo}`;
    const hoy = hoyBogota();
    // Pago el día de hoy: la primera cuota cae el mes que viene y no deja pendientes.
    await crearDeuda({
      tipo: "credito",
      entidad,
      titulo,
      fecha: hoy,
      total: 600_000,
      cuotas: 6,
      valorCuota: 100_000,
      dia: Number(hoy.slice(8)),
    });
    await iniciarSesion(page, "/deudas");

    await (await elegirAccion(page, nombre, "Abono extraordinario")).click();
    const abono = page.getByRole("dialog", { name: `Abono a ${nombre}` });
    await abono.getByLabel("Valor del abono").fill("200000");
    await expect(abono).toContainText("Quedarían 4 cuotas de $100.000.");
    await abono.getByRole("button", { name: "Registrar abono" }).click();
    await expect(abono).toBeHidden();
    await expect(registro(page, nombre)).toContainText("$400.000");

    // S28: eliminar el abono devuelve el saldo y las 6 cuotas.
    const detalle = await abrirDetalle(page, nombre);
    await expect(detalle.getByRole("region", { name: "Cuotas" }).getByRole("listitem")).toHaveCount(
      4,
    );
    await detalle
      .getByRole("region", { name: "Abonos" })
      .getByRole("button", { name: /^Eliminar abono del/ })
      .click();
    const eliminar = page.getByRole("alertdialog", { name: "¿Eliminar este abono?" });
    await eliminar.getByRole("button", { name: "Eliminar abono" }).click();
    await expect(eliminar).toBeHidden();
    await expect(registro(page, nombre)).toContainText("$600.000");
    const otra = await abrirDetalle(page, nombre);
    await expect(otra.getByRole("region", { name: "Cuotas" }).getByRole("listitem")).toHaveCount(6);
    await expect(otra.getByRole("region", { name: "Abonos" })).toHaveCount(0);
  });
});

/** Préstamo y deuda con un nombre de 60 caracteres y $999.999.999 (criterio «Sin desborde»). */
async function datosLargos() {
  const l = marcaLetras();
  const largo = `Persona con un nombre muy pero muy largo de prueba ${l}`
    .padEnd(60, "x")
    .slice(0, 60);
  const db = await clienteUsuario();
  const debito = await idDebito();
  const prestamo = await db.rpc("guardar_prestamo", {
    p_valor: 999_999_999,
    p_fecha: hoyBogota(),
    p_persona_nombre: largo,
    p_medio_id: debito,
  });
  if (prestamo.error) throw prestamo.error;
  const titulo = `Título de una deuda con un nombre bastante largo ${l}`
    .padEnd(60, "y")
    .slice(0, 60);
  await crearDeuda({
    tipo: "persona",
    entidad: largo,
    titulo,
    fecha: mesAnterior(20),
    total: 999_999_999,
    cuotas: 12,
    valorCuota: 83_333_333,
    dia: 1,
  });
  return { persona: largo, deuda: `${largo} · ${titulo}` };
}

/** Lista y detalle de Préstamos y Deudas sin nada que se salga de la pantalla a lo ancho (S24). */
async function revisarDesborde(page: Page) {
  const { persona, deuda } = await datosLargos();
  await iniciarSesion(page, "/prestamos");
  await expect(registro(page, persona)).toBeVisible();
  expect(await desborde(page)).toBeLessThanOrEqual(0);
  await abrirDetalle(page, persona);
  expect(await desborde(page)).toBeLessThanOrEqual(0);

  await page.goto("/deudas");
  await expect(registro(page, deuda)).toBeVisible();
  expect(await desborde(page)).toBeLessThanOrEqual(0);
  const detalle = await abrirDetalle(page, deuda);
  await expect(detalle.getByRole("region", { name: "Cuotas" })).toBeVisible();
  expect(await desborde(page)).toBeLessThanOrEqual(0);
}

test("Préstamos y Deudas no se salen de la pantalla a lo ancho", async ({ page }) => {
  await revisarDesborde(page);
});

// Los cuatro anchos de la spec, en Chromium de computador (los demás proyectos ya usan su tamaño).
for (const ancho of [360, 390, 768, 1280]) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 900 } });
    test("Préstamos y Deudas no se salen de la pantalla a lo ancho", async ({ page }, info) => {
      test.skip(info.project.name !== "computador", "solo en el proyecto de computador");
      await revisarDesborde(page);
    });
  });
}
