/**
 * Comparación de nombres en pantalla, como normalizar_nombre en SQL (3.9): sin tildes, mayúsculas
 * ni espacios extra. Solo decide qué mostrar (por ejemplo, si ofrecer «Crear «x»»); la base de
 * datos es la que normaliza lo que se guarda.
 */
export const normalizarParaComparar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
