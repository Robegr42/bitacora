import Link from "next/link";
import type { AccessError } from "../../permissions/errors";
import type { CategoryError } from "../errors";

export function CategoryAccessError({
  error,
}: {
  error: AccessError | CategoryError;
}) {
  const title =
    error.code === "FORBIDDEN"
      ? "Acceso restringido"
      : error.code === "NOT_FOUND"
        ? "Categoría no disponible"
        : "No se pudo abrir la gestión de categorías";
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href={error.code === "FORBIDDEN" ? "/dashboard" : "/categories"}
        className="text-sm text-primary underline"
      >
        {error.code === "FORBIDDEN"
          ? "Volver al dashboard"
          : "Volver a categorías"}
      </Link>
    </section>
  );
}
