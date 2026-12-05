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

/** Id del medio directo Débito del usuario de prueba. */
async function debito() {
  const db = await clienteUsuario();
  const { data, error } = await db
    .from("formas_pago")
    .select("id")
    .eq("nombre", "Débito")
    .eq("clase", "medio")
    .single();
  if (error) throw error;
  return data.id;
}

/**
 * Meta con aporte mensual y un aporte pendiente de hoy, como al abrir la app. El origen es una
 * bolsa o, con `medio`, un medio directo que afecta el presupuesto.
 */
async function metaConPendiente(nombre: string, bolsaId: string | null, medio?: string) {
  const db = await clienteUsuario();
  const hoy = hoyBogota();
  const meta = await db.rpc("crear_meta", {
    p_nombre: nombre,
    p_icono: "plane",
    p_monto: 3_000_000,
    p_fecha_final: `${Number(hoy.slice(0, 4)) + 1}${hoy.slice(4, 8)}01`,
    p_valor: 250_000,
    p_frecuencia: "mensual",
    p_dia: 1,
    ...(medio ? { p_medio_id: medio, p_afecta_presupuesto: true } : { p_bolsa_id: bolsaId }),
  });
  if (meta.error) throw meta.error;
  const regla = await db
    .from("reglas_aporte")
    .update({ proxima_fecha: hoy })
    .eq("meta_id", meta.data as string)
    .select("id")
    .single();
  if (regla.error) throw regla.error;
  const dia = await db.rpc("ponerse_al_dia");
  if (dia.error) throw dia.error;
  return { reglaId: regla.data.id, metaId: meta.data as string };
}

/** Acción del menú ⋮ de un aporte pendiente: menú flotante u hoja inferior según el tamaño. */
async function accionPendiente(page: Page, meta: string, accion: string) {
  await page.getByRole("button", { name: `Acciones del aporte a «${meta}»` }).click();
  await page
    .getByRole("menuitem", { name: accion })
    .or(
      page.getByRole("dialog", { name: `Aporte a ${meta}` }).getByRole("button", { name: accion }),
    )
    .click();
}

test.describe("Ahorros", () => {
  test("crear con aporte sugerido, aportar, retirar y eliminar con saldo", async ({ page }) => {
    const bolsa = `Nequi ${marca()}`;
    const meta = `Viaje ${marca()}`;
    await bolsaDePrueba(bolsa, 1_000_000);
    await iniciarSesion(page, "/ahorros");

    await page.getByRole("button", { name: "Nueva meta" }).first().click();
    const formulario = page.getByRole("dialog", { name: "Nueva meta de ahorro" });
    await formulario.getByLabel("Nombre").fill(meta);
    await formulario.getByLabel("Monto a alcanzar").fill("3000000");
    // Un día del mes distinto al de hoy: así caben 12 aportes en el plazo de 12 meses. Con el día
    // de hoy entrarían también hoy y el último día del plazo (13 aportes).
    const dia = (Number(hoyBogota().slice(8)) % 28) + 1;
    await formulario.getByLabel("Día del mes (1 a 31)").fill(String(dia));
    await expect(formulario).toContainText("Aporte sugerido: $250.000 por mes.");
    await expect(formulario).toContainText("Llegas a la meta el");
    await formulario.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await formulario.getByRole("button", { name: "Crear meta" }).click();
    await expect(registro(page, meta)).toContainText("Al día");

    await (await elegirAccion(page, meta, "Registrar aporte")).click();
    const aporte = page.getByRole("dialog", { name: `Aporte a «${meta}»` });
    await aporte.getByLabel("Valor").fill("250000");
    await aporte.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await aporte.getByRole("button", { name: "Registrar aporte" }).click();
    await expect(aporte).toBeHidden();
    await expect(registro(page, meta)).toContainText("$250.000");

    await (await elegirAccion(page, meta, /^Retirar/)).click();
    const retiro = page.getByRole("dialog", { name: `Retirar de «${meta}»` });
    await retiro.getByLabel("Valor").fill("300000");
    await expect(retiro).toContainText("No puedes retirar más de lo ahorrado ($250.000).");
    await retiro.getByLabel("Valor").fill("100000");
    await retiro.getByLabel("Motivo (opcional)").fill("Tiquetes");
    await retiro.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await retiro.getByRole("button", { name: "Retirar" }).click();
    await expect(retiro).toBeHidden();

    // La bolsa de la meta no sale en Bolsas.
    await esperarSaldo(page, bolsa, "$850.000");
    await expect(registro(page, meta)).toHaveCount(0);

    await page.goto("/ahorros");
    await (await elegirAccion(page, meta, "Eliminar")).click();
    const eliminar = page.getByRole("alertdialog", { name: `¿Eliminar «${meta}»?` });
    await expect(eliminar).toContainText("Los $150.000 ahorrados pasan a la bolsa que elijas.");
    await eliminar.getByRole("radio", { name: new RegExp(bolsa) }).click();
    await eliminar.getByRole("button", { name: "Eliminar meta" }).click();
    await expect(registro(page, meta)).toHaveCount(0);
    await esperarSaldo(page, bolsa, "$1.000.000");
  });

  test("un pendiente se ajusta y el valor nuevo queda en la regla", async ({ page }) => {
    const bolsa = `Origen ${marca()}`;
    const meta = `Moto ${marca()}`;
    const { reglaId } = await metaConPendiente(meta, await bolsaDePrueba(bolsa, 500_000));
    await iniciarSesion(page, "/ahorros");
    const pendientes = page.getByRole("region", { name: "Aportes por confirmar" });
    await expect(pendientes).toContainText(`Aporte a ${meta}`);

    await accionPendiente(page, meta, "Ajustar valor y confirmar");
    const dialogo = page.getByRole("dialog", { name: "Ajustar aporte y confirmar" });
    await expect(dialogo).toContainText("La regla dice $250.000.");
    await dialogo.getByLabel("Aporte de esta vez").fill("300000");
    await dialogo
      .getByRole("checkbox", { name: "Usar estos cambios en los próximos aportes" })
      .check();
    await dialogo.getByRole("button", { name: "Confirmar aporte" }).click();
    await expect(page.getByText(`Aporte a ${meta}`)).toHaveCount(0);
    await expect(registro(page, meta)).toContainText("$300.000");

    const db = await clienteUsuario();
    const regla = await db.from("reglas_aporte").select("valor").eq("id", reglaId).single();
    expect(regla.data?.valor).toBe(300_000);
    await esperarSaldo(page, bolsa, "$200.000");
  });

  test("omitir un pendiente no mueve dinero", async ({ page }) => {
    const bolsa = `Origen ${marca()}`;
    const meta = `Casa ${marca()}`;
    await metaConPendiente(meta, await bolsaDePrueba(bolsa, 500_000));
    await iniciarSesion(page, "/ahorros");
    await accionPendiente(page, meta, "Omitir esta vez");
    const dialogo = page.getByRole("alertdialog", { name: /Omitir el aporte del/ });
    await expect(dialogo).toContainText("La fecha final no cambia");
    await dialogo.getByRole("button", { name: "Omitir esta vez" }).click();
    await expect(page.getByText(`Aporte a ${meta}`)).toHaveCount(0);
    await esperarSaldo(page, bolsa, "$500.000");
  });

  test("un pendiente desde Débito pregunta si afecta el presupuesto (Etapa 9A)", async ({
    page,
  }) => {
    const meta = `Moto ${marca()}`;
    const { reglaId, metaId } = await metaConPendiente(meta, null, await debito());
    await iniciarSesion(page, "/ahorros");
    await registro(page, `Aporte a ${meta}`).getByRole("button", { name: "Confirmar" }).click();
    const dialogo = page.getByRole("dialog", { name: "Ajustar aporte y confirmar" });
    const casilla = dialogo.getByRole("checkbox", { name: "Afecta el presupuesto" });
    await expect(casilla).toBeChecked();
    await casilla.uncheck();
    await dialogo.getByRole("button", { name: "Confirmar aporte" }).click();
    await expect(page.getByText(`Aporte a ${meta}`)).toHaveCount(0);

    const db = await clienteUsuario();
    const aporte = await db
      .from("movimientos_bolsa")
      .select("estado, afecta_presupuesto")
      .eq("meta_id", metaId)
      .single();
    expect(aporte.data).toEqual({ estado: "confirmado", afecta_presupuesto: false });
    const regla = await db
      .from("reglas_aporte")
      .select("afecta_presupuesto")
      .eq("id", reglaId)
      .single();
    expect(regla.data?.afecta_presupuesto).toBe(true);
  });

  test("editar un aporte confirmado lo cuenta en el presupuesto (Etapa 9A)", async ({ page }) => {
    const meta = `Bici ${marca()}`;
    const db = await clienteUsuario();
    const creada = await db.rpc("crear_meta", {
      p_nombre: meta,
      p_icono: "bike",
      p_monto: 1_000_000,
      p_fecha_final: `${Number(hoyBogota().slice(0, 4)) + 1}-12-31`,
    });
    if (creada.error) throw creada.error;
    const aporte = await db.rpc("aportar_meta", {
      p_meta_id: creada.data as string,
      p_valor: 100_000,
      p_medio_id: await debito(),
      p_afecta_presupuesto: false,
    });
    if (aporte.error) throw aporte.error;

    await iniciarSesion(page, "/ahorros");
    await (await elegirAccion(page, meta, "Ver detalle")).click();
    const detalle = page.getByRole("dialog", { name: "Detalle de la meta" });
    await detalle.getByRole("button", { name: /^Editar aporte del/ }).click();
    const dialogo = page.getByRole("dialog", { name: "Editar aporte" });
    await dialogo.getByLabel("Valor").fill("150000");
    await dialogo.getByRole("checkbox", { name: "Afecta el presupuesto" }).check();
    await dialogo.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("dialog", { name: "Detalle de la meta" })).toContainText(
      "$150.000",
    );

    const fila = await db
      .from("movimientos_bolsa")
      .select("valor, afecta_presupuesto")
      .eq("id", aporte.data as string)
      .single();
    expect(fila.data).toEqual({ valor: 150_000, afecta_presupuesto: true });

    await page.goto("/presupuesto");
    await expect(page.getByRole("region", { name: "Período en curso" })).toContainText(
      "Aportes a ahorros",
    );
  });

  test("corregir y deshacer un retiro y deshacer un aporte (Etapa 9A)", async ({ page }) => {
    const bolsa = `Nequi ${marca()}`;
    const meta = `Moto ${marca()}`;
    const bolsaId = await bolsaDePrueba(bolsa, 500_000);
    const db = await clienteUsuario();
    const creada = await db.rpc("crear_meta", {
      p_nombre: meta,
      p_icono: "bike",
      p_monto: 1_000_000,
      p_fecha_final: `${Number(hoyBogota().slice(0, 4)) + 1}-12-31`,
    });
    if (creada.error) throw creada.error;
    const aporte = await db.rpc("aportar_meta", {
      p_meta_id: creada.data as string,
      p_valor: 300_000,
      p_bolsa_id: bolsaId,
    });
    if (aporte.error) throw aporte.error;
    const retiro = await db.rpc("retirar_meta", {
      p_meta_id: creada.data as string,
      p_valor: 100_000,
      p_bolsa_id: bolsaId,
      p_motivo: "Casco",
    });
    if (retiro.error) throw retiro.error;

    await iniciarSesion(page, "/ahorros");
    await (await elegirAccion(page, meta, "Ver detalle")).click();
    const detalle = page.getByRole("dialog", { name: "Detalle de la meta" });
    await expect(detalle).toContainText("$200.000");

    await detalle.getByRole("button", { name: /^Editar retiro del/ }).click();
    const editar = page.getByRole("dialog", { name: "Editar retiro" });
    await editar.getByLabel("Valor").fill("400000");
    await editar.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(editar).toContainText("No puedes retirar más de lo ahorrado ($300.000).");
    await editar.getByLabel("Valor").fill("50000");
    await editar.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("dialog", { name: "Detalle de la meta" })).toContainText(
      "$250.000",
    );

    await detalle.getByRole("button", { name: /^Eliminar aporte del/ }).click();
    const negativa = page.getByRole("alertdialog", { name: /^¿Eliminar el aporte del/ });
    await negativa.getByRole("button", { name: "Eliminar" }).click();
    await expect(negativa).toContainText("La meta quedaría en negativo");
    await negativa.getByRole("button", { name: "Cancelar" }).click();

    await detalle.getByRole("button", { name: /^Eliminar retiro del/ }).click();
    const quitarRetiro = page.getByRole("alertdialog", { name: /^¿Eliminar el retiro del/ });
    await expect(quitarRetiro).toContainText("Los $50.000 vuelven a la meta");
    await quitarRetiro.getByRole("button", { name: "Eliminar" }).click();
    await expect(detalle.getByRole("button", { name: /^Eliminar retiro del/ })).toHaveCount(0);

    await detalle.getByRole("button", { name: /^Eliminar aporte del/ }).click();
    const quitarAporte = page.getByRole("alertdialog", { name: /^¿Eliminar el aporte del/ });
    await expect(quitarAporte).toContainText(`vuelven a ${bolsa}`);
    await quitarAporte.getByRole("button", { name: "Eliminar" }).click();
    await expect(detalle).toContainText("Aún no hay movimientos.");

    const filas = await db
      .from("movimientos_bolsa")
      .select("id")
      .eq("meta_id", creada.data as string);
    expect(filas.data).toEqual([]);
    await esperarSaldo(page, bolsa, "$500.000");
  });
});
