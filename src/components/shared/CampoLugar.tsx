import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { MapPin, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSugerirLugares } from "@/datos/gastos";
import { normalizarParaComparar } from "@/dominio/texto";
import { cn } from "@/lib/utils";

/** Lugar elegido (id) o escrito (id nulo: la base lo crea o reactiva al guardar). */
export type ValorLugar = { id: string | null; nombre: string };

type Props = {
  etiqueta: string;
  valor: ValorLugar;
  alCambiar: (valor: ValorLugar) => void;
  /** Para filtrar: solo sugiere lugares existentes, sin «Crear». */
  soloExistentes?: boolean;
  placeholder?: string;
};

type Opcion = { clave: string; id: string | null; nombre: string; usos?: number };

/** Espera a que se deje de escribir antes de consultar. */
function useRetrasado<T>(valor: T, ms = 250) {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setRetrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return retrasado;
}

/**
 * Lugar con autocompletado (3.9): sugiere lugares parecidos con su número de gastos y ofrece
 * crear el escrito si no coincide con ninguno. Patrón combobox de ARIA con lista.
 */
export function CampoLugar({ etiqueta, valor, alCambiar, soloExistentes, placeholder }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const texto = valor.nombre;
  const buscado = useRetrasado(valor.id ? "" : texto);
  const { data: sugeridos = [] } = useSugerirLugares(abierto ? buscado : "");

  const escrito = texto.trim();
  const existe = sugeridos.some(
    (l) => normalizarParaComparar(l.nombre) === normalizarParaComparar(escrito),
  );
  const opciones: Opcion[] = [
    ...sugeridos.map((l) => ({ clave: l.id, id: l.id, nombre: l.nombre, usos: l.usos })),
    ...(escrito && !existe && !soloExistentes
      ? [{ clave: "crear", id: null, nombre: escrito }]
      : []),
  ];
  const visible = abierto && !valor.id && escrito !== "" && opciones.length > 0;
  const idOpcion = (i: number) => `${id}-opcion-${i}`;

  function elegir(o: Opcion) {
    alCambiar({ id: o.id, nombre: o.nombre });
    setAbierto(false);
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (!visible) {
      if (e.key === "ArrowDown") setAbierto(true);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setActiva((a) => (a + paso + opciones.length) % opciones.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opcion = opciones[Math.min(activa, opciones.length - 1)];
      if (opcion) elegir(opcion);
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  }

  return (
    <div className="relative flex flex-col gap-xs">
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute top-1/2 left-md size-icono -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={id}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={`${id}-lista`}
          aria-activedescendant={visible ? idOpcion(activa) : undefined}
          className="pl-xl"
          value={texto}
          placeholder={placeholder}
          onChange={(e) => {
            alCambiar({ id: null, nombre: e.target.value });
            setAbierto(true);
            setActiva(0);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={teclas}
        />
      </div>
      {visible && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          aria-label={t("gastos.lugar.sugeridos")}
          className="absolute top-full right-0 left-0 z-50 mt-xs flex flex-col overflow-hidden rounded-control border bg-popover shadow-menu"
        >
          {opciones.map((o, i) => (
            <li
              key={o.clave}
              id={idOpcion(i)}
              role="option"
              aria-selected={i === activa}
              // mousedown y no click: el blur del campo cerraría la lista antes del click.
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(o);
              }}
              className={cn(
                "flex min-h-touch cursor-pointer items-center gap-sm px-md py-sm",
                i === activa && "bg-accent",
              )}
            >
              {o.id ? (
                <>
                  <span className="text-body-md">{o.nombre}</span>
                  <span className="ml-auto text-body-sm text-muted-foreground">
                    {t("gastos.lugar.usos", { count: o.usos ?? 0 })}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="size-icono text-primary" aria-hidden="true" />
                  <span className="text-body-md">
                    {t("gastos.lugar.crear", { nombre: o.nombre })}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
