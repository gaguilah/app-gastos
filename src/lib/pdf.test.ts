import i18n from "@/i18n";
import { leerReporte } from "@/datos/reportes";
import { crearPdf } from "./pdf";

const reporte = leerReporte({
  periodo: { id: "dic", fecha_inicio: "2026-12-01", fecha_fin: "2026-12-31", cerrado: false },
  dias_total: 31,
  dia_actual: 15,
  presupuesto: 1_000_000,
  gastos: 310_000,
  aportes: 40_000,
  usado: 350_000,
  disponible: 650_000,
  serie: [{ dia: 1, usado: 50_000 }],
  anterior: {
    id: "nov",
    fecha_inicio: "2026-11-01",
    fecha_fin: "2026-11-30",
    dias_total: 30,
    presupuesto: 1_000_000,
    usado: 950_000,
    usado_al_dia: 280_000,
    serie: [{ dia: 1, usado: 10_000 }],
  },
  categorias: [{ nombre: "Cat A", icono: "house", color: null, cantidad: 2, total: 280_000 }],
  otras: { cantidad: 2, total: 30_000 },
  metodos: [{ nombre: "Tarjeta debito", total: 310_000 }],
  lugares: [{ nombre: "Lugar 1", categoria: "Cat A", cantidad: 2, total: 80_000 }],
  para_cerrar: null,
});

describe("crearPdf (Etapa 11, S11)", () => {
  it("lleva el encabezado y las cinco secciones con los montos de la pantalla", async () => {
    const doc = await crearPdf({
      reporte,
      t: (clave, opciones) => i18n.t(clave, opciones ?? {}),
      idioma: "es",
      generado: "Lunes, 15 de diciembre de 2026",
      grafica: null,
      otras: "Otras (2)",
    });
    // Textos del PDF sin comprimir: «(…) Tj», con los paréntesis escapados.
    const texto = [...doc.output().matchAll(/\((.*)\) Tj/g)]
      .map(([, t]) => t!.replace(/\\([()\\])/g, "$1"))
      .join("\n");
    for (const esperado of [
      "Resumen del período",
      "Generado: Lunes, 15 de diciembre de 2026",
      "$350.000",
      "+25 % · $70.000 más",
      "nov cerró en $950.000 · Advertencia · 95 %",
      "Acumulado contra el presupuesto",
      "Gasto por categoría",
      "Cat A",
      "$280.000",
      "Otras (2)",
      "Métodos de pago",
      "Tarjeta debito",
      "Top de lugares",
      "1. Lugar 1",
      "$80.000",
      "Cat A · 2 gastos",
    ])
      expect(texto).toContain(esperado);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
});
