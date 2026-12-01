import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/shared/Campo";
import { CampoLugar, type ValorLugar } from "@/components/shared/CampoLugar";
import { CampoMonto } from "@/components/shared/CampoMonto";
import { useCategorias } from "@/datos/categorias";
import {
  filtrosIniciales,
  opcionesPeriodo,
  useFormasGasto,
  useGastos,
  useRangoFiltro,
  type Filtros,
} from "@/datos/gastos";
import { useListas } from "@/datos/listas";
import { cn } from "@/lib/utils";

type Props = {
  filtros: Filtros;
  alAplicar: (filtros: Filtros) => void;
  /** En computador la barra cabe en columnas; en la hoja y el panel, una columna. */
  ancho?: boolean;
};

/** Categorías visibles antes de «Más…» (lienzo de Gastos · Filtros). */
const CATEGORIAS_VISIBLES = 6;

/**
 * Filtros de la lista (3.13): período, categoría, forma de pago, lugar y monto. Se editan en un
 * borrador y se aplican con «Ver N gastos», que cuenta lo que daría el borrador.
 */
export function PanelFiltros({ filtros, alAplicar, ancho }: Props) {
  const { t } = useTranslation();
  const { data: categorias } = useCategorias();
  const { data: formas } = useFormasGasto();
  const { data: listas } = useListas();
  const [borrador, setBorrador] = useState(filtros);
  const [lugar, setLugar] = useState<ValorLugar>(() => ({
    id: filtros.lugarId,
    nombre: listas?.lugares.find((l) => l.id === filtros.lugarId)?.nombre ?? "",
  }));
  const [todas, setTodas] = useState(false);
  const rango = useRangoFiltro(borrador);
  const conteo = useGastos(rango.data, borrador, { limite: 1, desplazamiento: 0 });

  const cambiar = (cambios: Partial<Filtros>) => setBorrador((b) => ({ ...b, ...cambios }));
  const alternar = (lista: string[], id: string) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];

  const deGasto = (categorias ?? []).filter((c) => c.tipo === "gasto");
  const visibles = todas ? deGasto : deGasto.slice(0, CATEGORIAS_VISIBLES);
  const todasFormas = [
    ...(formas?.bolsas ?? []),
    ...(formas?.medios ?? []),
    ...(formas?.canales ?? []),
  ];
  const rangoIncompleto =
    borrador.periodo === "rango" &&
    (!borrador.desde || !borrador.hasta || borrador.desde > borrador.hasta);
  const montoInvalido =
    borrador.montoMin !== null &&
    borrador.montoMax !== null &&
    borrador.montoMin > borrador.montoMax;

  return (
    <div className="flex flex-col gap-lg">
      <div className={cn("grid gap-lg", ancho && "xl:grid-cols-2")}>
        <Grupo etiqueta={t("gastos.filtros.periodo.titulo")}>
          {opcionesPeriodo.map((o) => (
            <Chip key={o} activo={borrador.periodo === o} alPulsar={() => cambiar({ periodo: o })}>
              {t(`gastos.filtros.periodo.${o}`)}
            </Chip>
          ))}
          {borrador.periodo === "rango" && (
            <div className="grid w-full grid-cols-2 gap-sm">
              <Campo
                etiqueta={t("gastos.filtros.desde")}
                type="date"
                value={borrador.desde ?? ""}
                onChange={(e) => cambiar({ desde: e.target.value || null })}
              />
              <Campo
                etiqueta={t("gastos.filtros.hasta")}
                type="date"
                value={borrador.hasta ?? ""}
                error={
                  borrador.desde && borrador.hasta && borrador.desde > borrador.hasta
                    ? t("gastos.filtros.rangoInvalido")
                    : null
                }
                onChange={(e) => cambiar({ hasta: e.target.value || null })}
              />
            </div>
          )}
        </Grupo>
        <Grupo etiqueta={t("gastos.filtros.categoria")}>
          {visibles.map((c) => (
            <Chip
              key={c.id}
              activo={borrador.categorias.includes(c.id)}
              alPulsar={() => cambiar({ categorias: alternar(borrador.categorias, c.id) })}
            >
              {c.nombre}
            </Chip>
          ))}
          {deGasto.length > CATEGORIAS_VISIBLES && (
            <Button variant="ghost" onClick={() => setTodas((v) => !v)}>
              {t(todas ? "gastos.filtros.menos" : "gastos.filtros.mas")}
            </Button>
          )}
        </Grupo>
        <Grupo etiqueta={t("gastos.filtros.formaPago")}>
          {todasFormas.map((f) => (
            <Chip
              key={f.id}
              activo={borrador.formas.includes(f.id)}
              alPulsar={() => cambiar({ formas: alternar(borrador.formas, f.id) })}
            >
              {f.nombre}
            </Chip>
          ))}
        </Grupo>
        <div className="flex flex-col gap-md">
          <CampoLugar
            etiqueta={t("gastos.filtros.lugar")}
            placeholder={t("gastos.filtros.cualquierLugar")}
            soloExistentes
            valor={lugar}
            alCambiar={(v) => {
              setLugar(v);
              cambiar({ lugarId: v.id });
            }}
          />
          <div className="grid grid-cols-2 gap-sm">
            <CampoMonto
              etiqueta={t("gastos.filtros.montoDesde")}
              valor={borrador.montoMin}
              alCambiar={(v) => cambiar({ montoMin: v })}
            />
            <CampoMonto
              etiqueta={t("gastos.filtros.montoHasta")}
              valor={borrador.montoMax}
              alCambiar={(v) => cambiar({ montoMax: v })}
              error={montoInvalido ? t("gastos.filtros.montoInvalido") : null}
            />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-sm">
        <Button
          variant="secondary"
          onClick={() => {
            setBorrador({ ...filtrosIniciales, texto: borrador.texto, orden: borrador.orden });
            setLugar({ id: null, nombre: "" });
          }}
        >
          {t("gastos.filtros.limpiar")}
        </Button>
        <Button disabled={rangoIncompleto || montoInvalido} onClick={() => alAplicar(borrador)}>
          {conteo.data && !rangoIncompleto
            ? t("gastos.filtros.ver", { count: conteo.data.total })
            : t("gastos.filtros.aplicar")}
        </Button>
      </div>
    </div>
  );
}

function Grupo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-xs">
      <span id={id} className="text-label-tag text-muted-foreground uppercase">
        {etiqueta}
      </span>
      <div className="flex flex-wrap gap-sm">{children}</div>
    </div>
  );
}

/** Chip de filtro (DESIGN.md §4): botón con aria-pressed, 44 px, activo en accent. */
function Chip({
  activo,
  alPulsar,
  children,
}: {
  activo: boolean;
  alPulsar: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={alPulsar}
      className={cn(
        "flex min-h-touch items-center rounded-chip border px-md text-body-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
        activo && "border-primary bg-accent",
      )}
    >
      {children}
    </button>
  );
}
