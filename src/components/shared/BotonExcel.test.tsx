import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { BotonExcel } from "./BotonExcel";

const descargarExcel = vi.fn();
vi.mock("@/lib/excel", () => ({ descargarExcel: (o: unknown) => descargarExcel(o) }));

const gasto = {
  fecha: "2026-12-03",
  titulo: "Almuerzo",
  categoria: "Alimentación",
  subcategoria: null,
  lugar: null,
  origen: "Nequi",
  canal: null,
  valor: 35_000,
  descripcion: null,
};

beforeEach(() => descargarExcel.mockReset());

describe("BotonExcel", () => {
  it("descarga con los encabezados en español, el total y el nombre del rango", async () => {
    const obtener = vi.fn(async () => ({
      gastos: [gasto],
      desde: "2026-12-01",
      hasta: "2026-12-31",
    }));
    render(<BotonExcel sinGastos={false} obtener={obtener} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar a Excel" }));
    await waitFor(() => expect(descargarExcel).toHaveBeenCalled());
    expect(descargarExcel).toHaveBeenCalledWith({
      gastos: [gasto],
      encabezados: [
        "Fecha",
        "Título",
        "Categoría",
        "Subcategoría",
        "Lugar",
        "Origen",
        "Canal",
        "Valor",
        "Descripción",
      ],
      etiquetaTotal: "Total",
      formatoFecha: "dd/mm/yyyy",
      nombre: "gastos-2026-12-01_2026-12-31.xlsx",
    });
    expect(await screen.findByRole("button", { name: "Exportar a Excel" })).toBeEnabled();
  });

  it("sin gastos queda deshabilitado y dice por qué", () => {
    render(<BotonExcel sinGastos obtener={vi.fn()} />);
    const boton = screen.getByRole("button", { name: "Exportar a Excel" });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAccessibleDescription("No hay gastos para exportar.");
  });

  it("si falla, avisa y deja intentar de nuevo", async () => {
    const error = vi.spyOn(toast, "error");
    render(<BotonExcel sinGastos={false} obtener={() => Promise.reject(new Error("red"))} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar a Excel" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("No pudimos generar el archivo. Vuelve a intentarlo."),
    );
    expect(screen.getByRole("button", { name: "Exportar a Excel" })).toBeEnabled();
    expect(descargarExcel).not.toHaveBeenCalled();
  });
});
