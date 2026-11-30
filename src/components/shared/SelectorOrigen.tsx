import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useFormasGasto } from "@/datos/gastos";
import { cn } from "@/lib/utils";
import { SelectorBolsa } from "./SelectorBolsa";

/** Origen del pago: una bolsa o un medio directo (nunca los dos), y un canal opcional (3.3). */
export type ValorOrigen = {
  bolsaId: string | null;
  medioId: string | null;
  canalId: string | null;
};

type Props = {
  valor: ValorOrigen;
  alCambiar: (valor: ValorOrigen) => void;
  /** Lo que saldría de la bolsa elegida: avisa si la deja en negativo (3.4). */
  salida?: number | null;
  /** Mensaje ya traducido. */
  error?: string | null;
};

const SIN_CANAL = "ninguno";

/**
 * Bolsas con su saldo y, debajo, «O un medio directo» y el canal (DESIGN.md §4). Crédito no se
 * ofrece hasta la Etapa 9 (S1).
 */
export function SelectorOrigen({ valor, alCambiar, salida, error }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const { data } = useFormasGasto();

  return (
    <div className="flex flex-col gap-md">
      <SelectorBolsa
        etiqueta={t("gastos.origen.bolsas")}
        valor={valor.bolsaId}
        alCambiar={(bolsaId) => alCambiar({ ...valor, bolsaId, medioId: null })}
        salida={valor.bolsaId ? salida : null}
        error={error}
      />
      <Grupo
        id={`${id}-medio`}
        etiqueta={t("gastos.origen.medio")}
        valor={valor.medioId ?? ""}
        alCambiar={(medioId) => alCambiar({ ...valor, medioId, bolsaId: null })}
      >
        {data?.medios.map((m) => (
          <Chip key={m.id} valor={m.id} activa={valor.medioId === m.id}>
            {m.nombre}
          </Chip>
        ))}
      </Grupo>
      {Boolean(data?.canales.length) && (
        <Grupo
          id={`${id}-canal`}
          etiqueta={t("gastos.origen.canal")}
          valor={valor.canalId ?? SIN_CANAL}
          alCambiar={(c) => alCambiar({ ...valor, canalId: c === SIN_CANAL ? null : c })}
        >
          <Chip valor={SIN_CANAL} activa={!valor.canalId}>
            {t("gastos.origen.ninguno")}
          </Chip>
          {data?.canales.map((c) => (
            <Chip key={c.id} valor={c.id} activa={valor.canalId === c.id}>
              {c.nombre}
            </Chip>
          ))}
        </Grupo>
      )}
    </div>
  );
}

function Grupo({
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
function Chip({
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
