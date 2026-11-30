import { useState } from "react";
import { Plus, Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Estado } from "@/components/shared/Estado";
import type { Gasto } from "@/datos/gastos";
import { diaBogota } from "@/dominio/fechas";
import { FormularioGasto, type ModoFormulario } from "@/features/gastos/components/FormularioGasto";

type Abierta = { modo: ModoFormulario; gasto?: Gasto } | null;

/** Gastos (3.3, 3.13). «Registrar» del menú abre /gastos/nuevo con el formulario encima. */
export function Gastos() {
  const { t } = useTranslation();
  const hoy = diaBogota(new Date());
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState<Abierta>(null);
  const formulario: Abierta = pathname === "/gastos/nuevo" ? { modo: "nuevo" } : abierta;

  const cerrar = (valor: boolean) => {
    if (valor) return;
    setAbierta(null);
    if (pathname === "/gastos/nuevo") void navigate("/gastos", { replace: true });
  };

  return (
    <main className="flex flex-col gap-lg p-pagina-movil md:p-pagina-tablet xl:p-pagina-pc">
      <header className="flex flex-wrap items-end justify-between gap-md">
        <h1 className="text-headline-lg-movil xl:text-headline-lg">{t("gastos.titulo")}</h1>
        <Button onClick={() => setAbierta({ modo: "nuevo" })}>
          <Plus aria-hidden="true" />
          {t("gastos.registrar")}
        </Button>
      </header>
      {/* shortcut: la lista llega en la tarea 4 de la Etapa 7. */}
      <Estado Icono={Receipt} titulo={t("gastos.titulo")} />
      {formulario && (
        <FormularioGasto
          // Una instancia por gasto y modo, para que los valores iniciales se apliquen.
          key={`${formulario.modo}-${formulario.gasto?.id ?? ""}`}
          abierta
          alCambiar={cerrar}
          hoy={hoy}
          modo={formulario.modo}
          gasto={formulario.gasto}
        />
      )}
    </main>
  );
}
