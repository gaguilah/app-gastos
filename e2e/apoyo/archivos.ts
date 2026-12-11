import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import type { Download } from "@playwright/test";

/** Archivos de un .zip (el .xlsx lo es), leídos desde el directorio central. */
function descomprimir(zip: Buffer) {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const cantidad = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const archivos = new Map<string, string>();
  for (let i = 0; i < cantidad; i++) {
    const metodo = zip.readUInt16LE(p + 10);
    const comprimido = zip.readUInt32LE(p + 20);
    const largoNombre = zip.readUInt16LE(p + 28);
    const largoExtra = zip.readUInt16LE(p + 30);
    const largoComentario = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const nombre = zip.toString("utf8", p + 46, p + 46 + largoNombre);
    const inicio = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const datos = zip.subarray(inicio, inicio + comprimido);
    archivos.set(nombre, (metodo === 8 ? inflateRawSync(datos) : datos).toString("utf8"));
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return archivos;
}

/**
 * Filas de datos del Excel exportado (sin encabezado ni total): títulos (B), valores (H) y el
 * total de la última fila.
 */
export async function leerExcel(descarga: Download) {
  const archivos = descomprimir(await readFile(await descarga.path()));
  const hoja = [...archivos].find(([n]) => n.startsWith("xl/worksheets/"))?.[1] ?? "";
  // Celdas numéricas de la columna H (las de texto llevan t="s"), sin la fila de encabezados.
  const valores = [...hoja.matchAll(/<c r="H(\d+)"(?![^>]*t="s")[^>]*>\s*<v>(-?\d+)<\/v>/g)]
    .filter(([, fila]) => fila !== "1")
    .map(([, , v]) => Number(v));
  const filas = [...hoja.matchAll(/<row\b/g)].length;
  // Títulos (columna B): índices a xl/sharedStrings.xml.
  const textos = [
    ...(archivos.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>(.*?)<\/si>/gs),
  ].map(([, si]) => [...si!.matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map(([, t]) => t).join(""));
  const titulos = [...hoja.matchAll(/<c r="B(\d+)"[^>]*t="s"[^>]*>\s*<v>(\d+)<\/v>/g)]
    .filter(([, fila]) => fila !== "1")
    .map(([, , i]) => textos[Number(i)] ?? "");
  return {
    filasDatos: filas - 2,
    titulos,
    valores: valores.slice(0, -1),
    total: valores.at(-1) ?? 0,
  };
}

/** Textos de un PDF de jsPDF (sin comprimir): cada «(…) Tj», con los paréntesis sin escapar. */
export async function leerPdf(descarga: Download) {
  // jsPDF escribe en WinAnsi: latin1 conserva las tildes.
  const pdf = (await readFile(await descarga.path())).toString("latin1");
  return [...pdf.matchAll(/\((.*)\) Tj/g)]
    .map(([, t]) => t!.replace(/\\([()\\])/g, "$1"))
    .join("\n");
}

/** Monto escrito en pantalla ($1.234.567 o −$12.000) como número. */
export const pesos = (texto: string) => {
  const n = Number(texto.replace(/[^\d]/g, ""));
  return /[−-]\s*\$/.test(texto) ? -n : n;
};
