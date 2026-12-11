import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { clienteUsuario, enlaceCierreAnterior, hoyBogota, marca } from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

const sinViolaciones = async (page: Page) => {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(r.violations).toEqual([]);
};

/** Regla mensual desde Débito que empieza hoy: deja un pendiente para revisar. */
async function reglaConPendiente(titulo: string) {
  const db = await clienteUsuario();
  const categoria = await db.from("categorias").select("id").eq("nombre", "Hogar").single();
  const debito = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
  const hoy = hoyBogota();
  const { error } = await db.rpc("guardar_regla", {
    p_titulo: titulo,
    p_valor: 10_000,
    p_categoria_id: categoria.data!.id,
    p_medio_id: debito.data!.id,
    p_frecuencia: "mensual",
    p_dia: Number(hoy.slice(8)),
    p_fecha_inicio: hoy,
  });
  if (error) throw error;
}

const esMovil = (proyecto: string) => proyecto.startsWith("movil");

for (const locale of ["es-CO", "en-US"]) {
  test.describe(`accesibilidad (${locale})`, () => {
    test.use({ locale });

    for (const ruta of ["/login", "/recuperar", "/nueva-contrasena"])
      test(`${ruta} no tiene violaciones de WCAG 2.2 AA`, async ({ page }) => {
        await page.goto(ruta);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", locale.slice(0, 2));
        await sinViolaciones(page);
      });

    test("las pantallas con sesión no tienen violaciones", async ({ page }, info) => {
      await iniciarSesion(page);
      const rutas = [
        "/",
        "/ajustes",
        "/categorias",
        "/listas",
        "/listas?lista=lugares",
        "/presupuesto",
        "/bolsas",
        "/ingresos",
        "/gastos",
        "/ahorros",
        "/periodicos",
        "/prestamos",
        "/deudas",
        "/reportes",
        "/ruta-que-no-existe",
        ...(esMovil(info.project.name) ? ["/mas"] : []),
      ];
      for (const ruta of rutas) {
        await page.goto(ruta);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", locale.slice(0, 2));
        await sinViolaciones(page);
      }
    });

    test("los diálogos de Ajustes no tienen violaciones", async ({ page }) => {
      await iniciarSesion(page, "/ajustes");
      await page.getByRole("button", { name: /Idioma|Language/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await sinViolaciones(page);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: /Cerrar sesión|Sign out/ }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await sinViolaciones(page);
    });

    test("los menús y formularios de Categorías y Listas no tienen violaciones", async ({
      page,
    }) => {
      await iniciarSesion(page, "/categorias");
      await page
        .getByRole("button", { name: /Acciones de «Alimentación»|Actions for “Alimentación”/ })
        .click();
      await expect(page.getByRole("menu").or(page.getByRole("dialog"))).toBeVisible();
      await sinViolaciones(page);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: /Nueva categoría|New category/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await sinViolaciones(page);

      await page.goto("/listas?lista=lugares");
      await page.getByRole("button", { name: /^(Agregar|Add)$/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await sinViolaciones(page);
    });

    test("los formularios de Presupuesto, Bolsas, Ingresos y Ahorros no tienen violaciones", async ({
      page,
    }) => {
      await iniciarSesion(page);
      for (const [ruta, boton] of [
        ["/presupuesto", /^(Configurar|Cambiar) salario$|^(Set|Change) salary$/],
        ["/bolsas", /^(Nueva bolsa|New wallet)$/],
        ["/ingresos", /^(Registrar ingreso|Log income)$/],
        ["/gastos", /^(Registrar gasto|Log expense)$/],
        ["/ahorros", /^(Nueva meta|New goal)$/],
        ["/periodicos", /^(Nueva regla|New rule)$/],
      ] as const) {
        await page.goto(ruta);
        await page.getByRole("button", { name: boton }).first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await sinViolaciones(page);
      }
    });

    test("los pendientes de Periódicos y el diálogo de ajustar no tienen violaciones", async ({
      page,
    }) => {
      const titulo = `Pendiente a11y ${marca()}`;
      await reglaConPendiente(titulo);
      await iniciarSesion(page, "/periodicos");
      const bloque = page.getByRole("region", {
        name: /^(Pendientes de confirmar|Awaiting confirmation)$/,
      });
      await expect(bloque.getByText(titulo, { exact: true })).toBeVisible();
      await sinViolaciones(page);
      await bloque.getByRole("button", { name: new RegExp(titulo) }).click();
      await page
        .getByRole("menuitem", { name: /^(Ajustar valor y confirmar|Adjust amount and confirm)$/ })
        .or(
          page.getByRole("dialog", { name: titulo }).getByRole("button", {
            name: /^(Ajustar valor y confirmar|Adjust amount and confirm)$/,
          }),
        )
        .click();
      await expect(page.getByRole("checkbox")).toBeVisible();
      await sinViolaciones(page);
    });

    test("el detalle de una meta y los diálogos de editar y eliminar aporte no tienen violaciones", async ({
      page,
    }) => {
      const meta = `Meta a11y ${marca()}`;
      const db = await clienteUsuario();
      const debito = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
      const creada = await db.rpc("crear_meta", {
        p_nombre: meta,
        p_icono: "plane",
        p_monto: 1_000_000,
        p_fecha_final: `${Number(hoyBogota().slice(0, 4)) + 1}-12-31`,
      });
      if (creada.error) throw creada.error;
      const aporte = await db.rpc("aportar_meta", {
        p_meta_id: creada.data as string,
        p_valor: 50_000,
        p_medio_id: debito.data!.id,
      });
      if (aporte.error) throw aporte.error;

      await iniciarSesion(page, "/ahorros");
      await page
        .getByRole("button", { name: new RegExp(`(Acciones de|Actions for) .${meta}.`) })
        .click();
      await page
        .getByRole("menuitem", { name: /^(Ver detalle|View details)$/ })
        .or(
          page.getByRole("dialog", { name: meta }).getByRole("button", {
            name: /^(Ver detalle|View details)$/,
          }),
        )
        .click();
      const detalle = page.getByRole("dialog", { name: /^(Detalle de la meta|Goal details)$/ });
      await expect(detalle).toContainText("$50.000");
      await sinViolaciones(page);
      await detalle
        .getByRole("button", { name: /^(Editar aporte del|Edit contribution from)/ })
        .click();
      const editar = page.getByRole("dialog", { name: /^(Editar aporte|Edit contribution)$/ });
      await expect(editar).toBeVisible();
      await sinViolaciones(page);
      await editar.getByRole("button", { name: /^(Cancelar|Cancel)$/ }).click();
      await detalle
        .getByRole("button", { name: /^(Eliminar aporte del|Delete contribution from)/ })
        .click();
      await expect(
        page.getByRole("alertdialog", {
          name: /^(¿Eliminar el aporte del|Delete the contribution)/,
        }),
      ).toBeVisible();
      await sinViolaciones(page);
    });

    test("los filtros de Gastos no tienen violaciones", async ({ page }) => {
      await iniciarSesion(page, "/gastos");
      await page.getByRole("button", { name: /^(Este período|This period)/ }).click();
      await expect(
        page.getByRole("dialog").or(page.getByRole("region", { name: /^(Filtros|Filters)$/ })),
      ).toBeVisible();
      await sinViolaciones(page);
    });

    test("el cierre del período y el diálogo de destinar no tienen violaciones", async ({
      page,
    }) => {
      await iniciarSesion(page, "/presupuesto");
      await (await enlaceCierreAnterior(page)).click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("region").first()).toBeVisible();
      await sinViolaciones(page);
      await page.getByRole("button", { name: /^(Destinar|Allocate)$/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await sinViolaciones(page);
    });

    test("la franja sin conexión no tiene violaciones", async ({ page, context }) => {
      await page.goto("/login");
      await context.setOffline(true);
      await expect(page.locator("[data-franja-sin-conexion]")).toBeVisible();
      await sinViolaciones(page);
    });
  });
}
