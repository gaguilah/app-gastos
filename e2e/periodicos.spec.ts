import { expect, test } from "@playwright/test";
import { clienteUsuario, hoyBogota, marca } from "./apoyo/datos";
import { iniciarSesion } from "./apoyo/sesion";

/** Regla de prueba que empieza el mes que viene: no crea pendientes. */
async function reglaFutura(titulo: string, lugar: string) {
  const db = await clienteUsuario();
  const categoria = await db.from("categorias").select("id").eq("nombre", "Hogar").single();
  const debito = await db.from("formas_pago").select("id").eq("nombre", "Débito").single();
  const [anio, mes] = hoyBogota().split("-").map(Number) as [number, number];
  const { error } = await db.rpc("guardar_regla", {
    p_titulo: titulo,
    p_valor: 1_450_000,
    p_categoria_id: categoria.data!.id,
    p_medio_id: debito.data!.id,
    p_frecuencia: "mensual",
    p_dia: 5,
    p_fecha_inicio: new Date(Date.UTC(anio, mes, 5)).toISOString().slice(0, 10),
    p_lugar_nombre: lugar,
  });
  if (error) throw error;
}

test("las tarjetas de reglas no se salen de la pantalla a lo ancho", async ({ page }) => {
  const m = marca();
  await reglaFutura(`Arriendo ${m}`, `Inmobiliaria con un nombre bastante largo ${m}`);
  await iniciarSesion(page, "/periodicos");
  await expect(page.getByText(`Arriendo ${m}`)).toBeVisible();
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
});
