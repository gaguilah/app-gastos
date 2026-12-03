import { useId, useState, type KeyboardEvent } from "react";
import { CircleAlert, Plus, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePersonasDeTipo } from "@/datos/listas";
import { normalizarParaComparar } from "@/dominio/texto";
import { cn } from "@/lib/utils";

/** Persona o entidad elegida (id) o escrita (id nulo: la base la crea o reactiva al guardar). */
export type ValorPersona = { id: string | null; nombre: string };

type Props = {
  etiqueta: string;
  /** Tipo en la base: persona (Préstamos y deudas con personas), banco o tarjeta (Etapa 9). */
  tipo: "persona" | "banco" | "tarjeta";
  valor: ValorPersona;
  alCambiar: (valor: ValorPersona) => void;
  placeholder?: string;
  ayuda?: string;
  /** Mensaje ya traducido. */
  error?: string | null;
  autoFocus?: boolean;
};

type Opcion = { clave: string; id: string | null; nombre: string };

/** Sugerencias que se muestran a la vez, para que la lista no tape el formulario. */
const MAXIMO = 6;

/**
 * Persona o entidad con autocompletado (3.14, Etapa 9 S1 y S9): sugiere las del tipo que contienen
 * lo escrito y ofrece crear lo escrito si no coincide con ninguna. Patrón combobox de ARIA.
 */
export function CampoPersona({
  etiqueta,
  tipo,
  valor,
  alCambiar,
  placeholder,
  ayuda,
  error,
  autoFocus,
}: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const { data: personas = [] } = usePersonasDeTipo(tipo);

  const escrito = valor.nombre.trim();
  const buscado = normalizarParaComparar(escrito);
  const parecidas = personas.filter((p) => normalizarParaComparar(p.nombre).includes(buscado));
  const exacta = personas.find((p) => normalizarParaComparar(p.nombre) === buscado);
  const opciones: Opcion[] = [
    ...parecidas.slice(0, MAXIMO).map((p) => ({ clave: p.id, id: p.id, nombre: p.nombre })),
    ...(escrito && !exacta ? [{ clave: "crear", id: null, nombre: escrito }] : []),
  ];
  const visible = abierto && !valor.id && opciones.length > 0;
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
        <UserRound
          className="pointer-events-none absolute top-1/2 left-md size-icono -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={id}
          role="combobox"
          autoComplete="off"
          autoFocus={autoFocus}
          maxLength={120}
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={`${id}-lista`}
          aria-activedescendant={visible ? idOpcion(activa) : undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={ayuda ? `${id}-ayuda` : undefined}
          className="pl-xl"
          value={valor.nombre}
          placeholder={placeholder}
          onChange={(e) => {
            alCambiar({ id: null, nombre: e.target.value });
            setAbierto(true);
            setActiva(0);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => {
            setAbierto(false);
            // Si lo escrito coincide con una existente, se usa esa y no se crea otra.
            if (!valor.id && exacta) alCambiar({ id: exacta.id, nombre: exacta.nombre });
          }}
          onKeyDown={teclas}
        />
      </div>
      {visible && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          aria-label={etiqueta}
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
                "flex min-h-touch min-w-0 cursor-pointer items-center gap-sm px-md py-sm",
                i === activa && "bg-accent",
              )}
            >
              {o.id ? (
                <span className="truncate text-body-md">{o.nombre}</span>
              ) : (
                <>
                  <Plus className="size-icono shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate text-body-md">
                    {t("selector.persona.crear", { nombre: o.nombre })}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-body-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p className="flex items-center gap-xs text-body-sm text-destructive">
          <CircleAlert className="size-icono-sm shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
