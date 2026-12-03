import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

/** Grupo de chips de una sola opción con su etiqueta visible (origen, frecuencia, «Termina»). */
export function GrupoChips({
  id,
  etiqueta,
  valor,
  alCambiar,
  children,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-xs">
      <Label id={id} asChild>
        <span>{etiqueta}</span>
      </Label>
      <RadioGroup
        value={valor}
        onValueChange={alCambiar}
        aria-labelledby={id}
        className="flex flex-wrap gap-sm"
      >
        {children}
      </RadioGroup>
    </div>
  );
}

/** Chip de opción (DESIGN.md §4 · Chip de filtro): 44 px, activo en accent con borde primary. */
export function Chip({
  valor,
  activa,
  children,
}: {
  valor: string;
  activa: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-touch cursor-pointer items-center gap-sm rounded-chip border px-md text-body-md",
        activa && "border-primary bg-accent",
      )}
    >
      <RadioGroupItem value={valor} />
      {children}
    </label>
  );
}
