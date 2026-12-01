import { expect, test, type Page } from "@playwright/test";
import {
  bolsaDePrueba,
  clienteUsuario,
  elegirAccion,
  esperarSaldo,
  hoyBogota,
  marca,
  registro,
} from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

/** Abre los filtros: hoja en el móvil, panel en tablet y computador. */
async function abrirFiltros(page: Page) {
  await page.getByRole("button", { name: /^Este período|^Período anterior/ }).click();
  return page
    .getByRole("dialog", { name: "Filtros" })
    .or(page.getByRole("region", { name: "Filtros" }));
}

async function buscar(page: Page, texto: string) {
  await page.getByRole("searchbox", { name: "Buscar por título o lugar" }).fill(texto);
  await expect(page).toHaveURL(new RegExp(`q=${texto}`));
}

test.describe("Gastos", () => {
  test("desde una bolsa: registrar, editar y eliminar mueven el saldo", async ({ page }) => {
    const bolsa = `Nequi ${marca()}`;
    const titulo = `Almuerzo ${marca()}`;
    const lugar = `Corrientazo ${marca()}`;
    await bolsaDePrueba(bolsa, 100_000);
    await iniciarSesion(page, "/gastos/nuevo");

    const formulario = page.getByRole("dialog", { name: "Nuevo gasto" });
    await formulario.getByLabel("Valor").fill("28000");
    await formulario.getByLabel("Título").fill(titulo);
    await expect(formulario.getByLabel("Fecha")).toHaveValue(hoyBogota());
    await formulario.getByRole("combobox", { name: "Lugar" }).fill(lugar);
    await formulario.getByRole("option", { name: new RegExp(`Crear «${lugar}»`) }).click();
    await formulario.getByText(bolsa).click();
    await formulario.getByText("Alimentación", { exact: true }).click();
    await formulario.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(formulario).toBeHidden();
    await expect(page).toHaveURL("/gastos");
    await buscar(page, titulo.split(" ")[1]!);
    await expect(registro(page, titulo)).toContainText("$28.000");
    await expect(registro(page, titulo)).toContainText(lugar);
    await esperarSaldo(page, bolsa, "$72.000");

    await page.goto(`/gastos?q=${titulo.split(" ")[1]}`);
    await (await elegirAccion(page, titulo, "Editar")).click();
    const editar = page.getByRole("dialog", { name: "Editar gasto" });
    await editar.getByLabel("Valor").fill("30000");
    await editar.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(editar).toBeHidden();
    await expect(registro(page, titulo)).toContainText("$30.000");
    await esperarSaldo(page, bolsa, "$70.000");

    await page.goto(`/gastos?q=${titulo.split(" ")[1]}`);
    await (await elegirAccion(page, titulo, "Eliminar")).click();
    const eliminar = page.getByRole("alertdialog", { name: `¿Eliminar «${titulo}»?` });
    await eliminar.getByRole("button", { name: "Eliminar gasto" }).click();
    await expect(page.getByText("No hay gastos con estos filtros")).toBeVisible();
    await esperarSaldo(page, bolsa, "$100.000");
  });

  test("desde un medio directo con canal, y una fecha futura se rechaza", async ({ page }) => {
    const titulo = `Domicilio ${marca()}`;
    await iniciarSesion(page, "/gastos/nuevo");
    const formulario = page.getByRole("dialog", { name: "Nuevo gasto" });
    await formulario.getByLabel("Valor").fill("45000");
    await formulario.getByLabel("Título").fill(titulo);
    await formulario.getByLabel("Fecha").fill("2099-01-01");
    // Crédito no se ofrece hasta la Etapa 9 (S1).
    await expect(formulario.getByText("Crédito", { exact: true })).toHaveCount(0);
    await formulario.getByText("Débito", { exact: true }).click();
    await formulario.getByText("Bre-B", { exact: true }).click();
    await formulario.getByText("Alimentación", { exact: true }).click();
    await formulario.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(formulario).toContainText("La fecha no puede ser futura.");

    await formulario.getByLabel("Fecha").fill(hoyBogota());
    await formulario.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(formulario).toBeHidden();
    await buscar(page, titulo.split(" ")[1]!);
    await expect(registro(page, titulo)).toContainText("Débito · Bre-B");
  });

  test("cada filtro acota la lista y se puede quitar", async ({ page }) => {
    const m = marca();
    const bolsa = `Daviplata ${m}`;
    const bolsaId = await bolsaDePrueba(bolsa, 500_000);
    const db = await clienteUsuario();
    const anterior = await db.rpc("rango_filtro", { p_opcion: "anterior" }).single();
    const categoria = await db.from("categorias").select("id").eq("nombre", "Transporte").single();
    const otra = await db.from("categorias").select("id").eq("nombre", "Alimentación").single();
    const gasto = (titulo: string, valor: number, fecha: string, categoriaId: string) =>
      db.rpc("guardar_gasto", {
        p_titulo: `${titulo} ${m}`,
        p_fecha: fecha,
        p_valor: valor,
        p_categoria_id: categoriaId,
        p_bolsa_id: bolsaId,
        p_lugar_nombre: `Terminal ${m}`,
      });
    for (const r of [
      await gasto("Taxi", 12_000, hoyBogota(), categoria.data!.id),
      await gasto("Mercado", 90_000, hoyBogota(), otra.data!.id),
      // Atrasado: cae en el período anterior.
      await gasto("Bus", 3_000, (anterior.data as { desde: string }).desde, categoria.data!.id),
    ])
      expect(r.error).toBeNull();

    await iniciarSesion(page, "/gastos");
    await buscar(page, m);
    await expect(registro(page, `Taxi ${m}`)).toBeVisible();
    await expect(registro(page, `Mercado ${m}`)).toBeVisible();
    await expect(registro(page, `Bus ${m}`)).toHaveCount(0);

    // Categoría.
    let filtros = await abrirFiltros(page);
    await filtros.getByRole("button", { name: "Más…" }).click();
    await filtros.getByRole("button", { name: "Transporte", exact: true }).click();
    await filtros.getByRole("button", { name: "Ver 1 gasto" }).click();
    await expect(registro(page, `Mercado ${m}`)).toHaveCount(0);
    await expect(registro(page, `Taxi ${m}`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Este período · 1 filtro" })).toBeVisible();

    // Período anterior: el gasto atrasado.
    filtros = await abrirFiltros(page);
    await filtros.getByRole("button", { name: "Período anterior" }).click();
    await filtros.getByRole("button", { name: "Ver 1 gasto" }).click();
    await expect(registro(page, `Bus ${m}`)).toBeVisible();
    await expect(registro(page, `Taxi ${m}`)).toHaveCount(0);

    // Forma de pago y monto en la dirección; recargar los conserva.
    await page.goto(`/gastos?q=${m}&forma=${await formaDe(bolsaId)}&min=50000`);
    await expect(registro(page, `Mercado ${m}`)).toBeVisible();
    await expect(registro(page, `Taxi ${m}`)).toHaveCount(0);
    await page.reload();
    await expect(registro(page, `Mercado ${m}`)).toBeVisible();

    filtros = await abrirFiltros(page);
    await filtros.getByLabel("Monto hasta").fill("1000");
    await expect(filtros).toContainText("El monto máximo debe ser mayor o igual al mínimo.");
    await filtros.getByLabel("Monto desde").fill("");
    await filtros.getByRole("button", { name: "Ver 0 gastos" }).click();
    await expect(page.getByText("No hay gastos con estos filtros")).toBeVisible();
    await page.getByRole("button", { name: "Quitar filtros" }).click();
    await expect(page).toHaveURL("/gastos");
  });
});

/** La forma de pago de una bolsa (el filtro usa formas, S4). */
async function formaDe(bolsaId: string) {
  const db = await clienteUsuario();
  const { data } = await db.from("bolsas").select("forma_pago_id").eq("id", bolsaId).single();
  return data!.forma_pago_id as string;
}
