import Link from "next/link";
import type { AccessError } from "../../permissions/errors";
import type { PersonError } from "../errors";

export function PersonAccessError({
  error,
}: {
  error: AccessError | PersonError;
}) {
  const title =
    error.code === "FORBIDDEN"
      ? "Acceso restringido"
      : error.code === "NOT_FOUND"
        ? "Persona no disponible"
        : "No se pudo abrir la gestión de personas";
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href={error.code === "FORBIDDEN" ? "/dashboard" : "/people"}
        className="text-sm text-primary underline"
      >
        {error.code === "FORBIDDEN"
          ? "Volver al dashboard"
          : "Volver a personas"}
      </Link>
    </section>
  );
}
