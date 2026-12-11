import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  titulo: string;
  /** Enlace «Ver …» del encabezado. */
  enlace?: { a: string; texto: string };
  /** Algo más a la derecha del título (por ejemplo, una insignia). */
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Tarjeta de un bloque de Inicio o Reportes: título, enlace opcional y contenido. */
export function Bloque({ id, titulo, enlace, extra, className, children }: Props) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex min-w-0 flex-col gap-md rounded-card border bg-card p-md xl:p-lg",
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-sm">
        <h2 id={id} className="text-title">
          {titulo}
        </h2>
        {extra}
        {enlace && (
          <Link
            to={enlace.a}
            className="inline-flex min-h-touch items-center rounded-control text-body-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {enlace.texto}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
