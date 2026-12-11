import type { jsPDF } from "jspdf";
import type { Reporte } from "@/datos/reportes";
import { formatearPesos, porcentajeUsado } from "@/dominio/dinero";
import { mesAnio, rangoPeriodo } from "@/dominio/fechas";
import { nivelPresupuesto, porcentaje, variacion } from "@/dominio/reportes";

/** Traductor de i18next, sin atarse a su tipo. */
export type Traductor = (clave: string, opciones?: Record<string, unknown>) => string;

type Opciones = {
  reporte: Reporte;
  t: Traductor;
  idioma: string;
  /** Fecha y hora de generación, ya escrita en el idioma de la app. */
  generado: string;
  /** Gráfica acumulada de la pantalla (SVG de Recharts); sin ella, la sección va sin dibujo. */
  grafica: SVGSVGElement | null;
  /** Nombre de cada fila de categorías «Otras (n)». */
  otras: string | null;
};

// A4 vertical, en milímetros.
const ANCHO = 210;
const ALTO = 297;
const MARGEN = 15;
const UTIL = ANCHO - 2 * MARGEN;

type Color = string | number;

/** Valor de un token de color de src/index.css; gris si no está (pruebas sin CSS). */
function token(nombre: string, gris: number): Color {
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim() || gris;
}

/** Las fuentes estándar del PDF no traen el signo menos ni los espacios duros. */
const limpiar = (texto: string) => texto.replace(/\u2212/g, "-").replace(/[\u00a0\u202f]/g, " ");

/**
 * Copia la gráfica con los estilos calculados escritos en cada elemento: svg2pdf no entiende
 * `var(--…)` ni las clases de Tailwind.
 */
function svgConEstilos(svg: SVGSVGElement) {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  const originales = [svg, ...svg.querySelectorAll("*")];
  const copias = [copia, ...copia.querySelectorAll("*")];
  const propiedades = [
    "fill",
    "fill-opacity",
    "stroke",
    "stroke-width",
    "stroke-dasharray",
    "stroke-opacity",
    "opacity",
    "font-size",
    "font-weight",
    "text-anchor",
  ];
  originales.forEach((original, i) => {
    const destino = copias[i];
    if (!destino) return;
    const estilo = getComputedStyle(original);
    for (const p of propiedades) {
      const valor = estilo.getPropertyValue(p);
      if (valor) destino.setAttribute(p, valor);
    }
    if (destino.tagName === "text" || destino.tagName === "tspan") {
      // Helvetica solo trae normal y negrita: con otro peso svg2pdf cae en Times.
      destino.setAttribute("font-family", "helvetica");
      const peso = Number(estilo.getPropertyValue("font-weight")) || 400;
      destino.setAttribute("font-weight", peso >= 600 ? "bold" : "normal");
    }
  });
  copia.querySelectorAll("text, tspan").forEach((n) => {
    if (n.childElementCount === 0) n.textContent = limpiar(n.textContent ?? "");
  });
  return copia;
}

/** Arma el PDF del reporte (Etapa 11, S11): A4 vertical con las secciones de S8. */
export async function crearPdf({ reporte: r, t, idioma, generado, grafica, otras }: Opciones) {
  const { jsPDF } = await import("jspdf");
  const doc: jsPDF = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const tinta = token("--foreground", 20);
  const suave = token("--muted-foreground", 70);
  const linea = token("--border", 200);
  const fondoBarra = token("--muted", 235);
  const series = [1, 2, 3, 4, 5].map((n) => token(`--chart-${n}`, 90));
  let y = MARGEN + 5;

  const texto = (
    contenido: string,
    x: number,
    opciones: { tamano?: number; negrita?: boolean; color?: Color; derecha?: boolean } = {},
  ) => {
    doc.setFont("helvetica", opciones.negrita ? "bold" : "normal");
    doc.setFontSize(opciones.tamano ?? 10);
    const color = opciones.color ?? tinta;
    if (typeof color === "number") doc.setTextColor(color, color, color);
    else doc.setTextColor(color);
    doc.text(limpiar(contenido), x, y, opciones.derecha ? { align: "right" } : undefined);
  };
  const pintar = (color: Color) => {
    if (typeof color === "number") doc.setFillColor(color, color, color);
    else doc.setFillColor(color);
  };
  /** Pasa a otra página si lo que sigue no cabe. */
  const asegurar = (alto: number) => {
    if (y + alto <= ALTO - MARGEN) return;
    doc.addPage();
    y = MARGEN + 5;
  };
  const seccion = (titulo: string, alto: number) => {
    asegurar(alto + 14);
    y += 6;
    texto(titulo, MARGEN, { tamano: 12, negrita: true });
    y += 2;
    if (typeof linea === "number") doc.setDrawColor(linea, linea, linea);
    else doc.setDrawColor(linea);
    doc.setLineWidth(0.2);
    doc.line(MARGEN, y, ANCHO - MARGEN, y);
    y += 6;
  };
  const barras = (filas: { nombre: string; total: number; color: Color }[], total: number) => {
    for (const f of filas) {
      asegurar(11);
      texto(f.nombre, MARGEN);
      texto(formatearPesos(f.total), ANCHO - MARGEN, { derecha: true });
      y += 2;
      const pct = porcentaje(f.total, total);
      const largo = UTIL - 16;
      pintar(fondoBarra);
      doc.roundedRect(MARGEN, y, largo, 2.5, 1.25, 1.25, "F");
      if (pct > 0) {
        pintar(f.color);
        doc.roundedRect(MARGEN, y, Math.max((largo * pct) / 100, 2.5), 2.5, 1.25, 1.25, "F");
      }
      y += 2.3;
      texto(t("presupuesto.barra.porcentaje", { porcentaje: pct }), ANCHO - MARGEN, {
        tamano: 8,
        color: suave,
        derecha: true,
      });
      y += 5;
    }
  };

  // Encabezado: título, rango y fecha de generación.
  texto(t("reportes.titulo"), MARGEN, { tamano: 18, negrita: true });
  y += 7;
  texto(rangoPeriodo(r.periodo.inicio, r.periodo.fin, idioma), MARGEN, { tamano: 11 });
  texto(t("exportar.generado", { fecha: generado }), ANCHO - MARGEN, {
    tamano: 9,
    color: suave,
    derecha: true,
  });
  y += 8;

  // Cifras del período.
  const cifras = [
    [t("inicio.kpi.presupuesto"), r.presupuesto],
    [t("inicio.kpi.usado"), r.usado],
    [t("inicio.kpi.disponible"), r.disponible],
  ] as const;
  cifras.forEach(([etiqueta, valor], i) => {
    const x = MARGEN + (i * UTIL) / cifras.length;
    texto(etiqueta.toUpperCase(), x, { tamano: 8, color: suave });
    y += 6;
    texto(formatearPesos(valor), x, { tamano: 13, negrita: true });
    y -= 6;
  });
  y += 12;

  // Frente al período anterior.
  seccion(t("reportes.comparacion.titulo"), 24);
  const a = r.anterior;
  if (!a) {
    texto(t("reportes.comparacion.sinAnterior"), MARGEN, { color: suave });
    y += 5;
  } else {
    const mes = (dia: string) => mesAnio(dia, idioma).split(" ")[0];
    const fila = (etiqueta: string, valor: number) => {
      texto(etiqueta, MARGEN, { color: suave });
      texto(formatearPesos(valor), ANCHO - MARGEN, { derecha: true });
      y += 6;
    };
    fila(
      t("reportes.comparacion.alDia", { mes: mes(r.periodo.inicio), dia: r.diaActual }),
      r.usado,
    );
    fila(t("reportes.comparacion.alDia", { mes: mes(a.inicio), dia: r.diaActual }), a.usadoAlDia);
    const diferencia = r.usado - a.usadoAlDia;
    const cambio = variacion(r.usado, a.usadoAlDia);
    const pct =
      cambio === null
        ? ""
        : `${cambio > 0 ? "+" : ""}${new Intl.NumberFormat(idioma === "en" ? "en-US" : "es-CO").format(cambio)} % · `;
    texto(
      `${pct}${formatearPesos(Math.abs(diferencia))} ${t(diferencia >= 0 ? "reportes.comparacion.mas" : "reportes.comparacion.menos")}`,
      MARGEN,
      { negrita: true },
    );
    y += 6;
    const cerro = t("reportes.comparacion.cerro", {
      mes: mes(a.inicio),
      valor: formatearPesos(a.usado),
    });
    const pctAnterior = porcentajeUsado(a.usado, a.presupuesto);
    const nivel = nivelPresupuesto(pctAnterior);
    texto(
      a.presupuesto > 0
        ? `${cerro} · ${t(`reportes.nivel.${nivel}`, { porcentaje: pctAnterior })}`
        : cerro,
      MARGEN,
      { tamano: 9, color: suave },
    );
    y += 3;
  }

  // Acumulado contra el presupuesto: la misma gráfica de la pantalla.
  const altoGrafica = grafica
    ? Math.min((UTIL * grafica.clientHeight) / Math.max(grafica.clientWidth, 1), 80)
    : 0;
  seccion(t("reportes.acumulado.titulo"), altoGrafica + 12);
  // Leyenda con la muestra de cada serie: área, punteada y discontinua, como en pantalla.
  const leyenda: { texto: string; color: Color; trazo: number[] | null }[] = [
    { texto: t("reportes.acumulado.actual"), color: series[0]!, trazo: null },
    ...(r.anterior
      ? [{ texto: t("reportes.acumulado.anterior"), color: series[1]!, trazo: [0.6, 1] }]
      : []),
    ...(r.presupuesto > 0
      ? [
          {
            texto: t("reportes.acumulado.presupuesto", { valor: formatearPesos(r.presupuesto) }),
            color: token("--chart-budget", 140),
            trazo: [2, 1.2],
          },
        ]
      : []),
  ];
  let x = MARGEN;
  for (const l of leyenda) {
    if (l.trazo) {
      if (typeof l.color === "number") doc.setDrawColor(l.color, l.color, l.color);
      else doc.setDrawColor(l.color);
      doc.setLineWidth(0.6);
      doc.setLineDashPattern(l.trazo, 0);
      doc.line(x, y - 1.2, x + 6, y - 1.2);
      doc.setLineDashPattern([], 0);
    } else {
      pintar(l.color);
      doc.roundedRect(x + 1, y - 2.6, 3, 3, 0.8, 0.8, "F");
    }
    texto(l.texto, x + 8, { tamano: 9, color: suave });
    doc.setFontSize(9);
    x += 8 + doc.getTextWidth(limpiar(l.texto)) + 8;
  }
  y += 2;
  if (grafica && altoGrafica > 0) {
    const { svg2pdf } = await import("svg2pdf.js");
    await svg2pdf(svgConEstilos(grafica), doc, {
      x: MARGEN,
      y,
      width: UTIL,
      height: altoGrafica,
    });
    y += altoGrafica + 4;
  } else {
    y += 4;
  }
  if (r.presupuesto > 0) {
    texto(
      `${t("presupuesto.barra.porcentaje", { porcentaje: porcentaje(r.usado, r.presupuesto) })} ${t(
        "reportes.acumulado.resumen",
        { transcurrido: porcentaje(r.diaActual, r.diasTotal) },
      )}`,
      MARGEN,
      { tamano: 9 },
    );
    y += 3;
  }

  // Gasto por categoría y métodos de pago.
  seccion(t("reportes.categorias"), 22);
  if (r.gastos === 0) {
    texto(t("reportes.sinGastos"), MARGEN, { color: suave });
    y += 5;
  } else {
    barras(
      [
        ...r.categorias.map((c) => ({
          nombre: c.nombre,
          total: c.total,
          color: c.color ?? series[0]!,
        })),
        ...(r.otras && otras ? [{ nombre: otras, total: r.otras.total, color: series[0]! }] : []),
      ],
      r.gastos,
    );
  }
  seccion(t("reportes.metodos"), 22);
  if (r.gastos === 0) {
    texto(t("reportes.sinGastos"), MARGEN, { color: suave });
    y += 5;
  } else {
    barras(
      r.metodos.map((m, i) => ({
        nombre: m.nombre,
        total: m.total,
        color: series[i % series.length]!,
      })),
      r.gastos,
    );
  }

  // Top de lugares.
  seccion(t("reportes.lugares.titulo"), 14);
  if (r.lugares.length === 0) {
    texto(t("reportes.lugares.vacio"), MARGEN, { color: suave });
  } else {
    r.lugares.forEach((l, i) => {
      asegurar(11);
      texto(`${i + 1}. ${l.nombre}`, MARGEN);
      texto(formatearPesos(l.total), ANCHO - MARGEN, { derecha: true });
      y += 4.5;
      texto(
        `${l.categoria} · ${t("reportes.lugares.cantidad", { count: l.cantidad })}`,
        MARGEN + 4,
        { tamano: 8, color: suave },
      );
      y += 6;
    });
  }

  return doc;
}
