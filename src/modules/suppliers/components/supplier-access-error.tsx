import Link from "next/link";
import type { AccessError } from "../../permissions/errors";
import type { SupplierError } from "../errors";

export function SupplierAccessError({
  error,
}: {
  error: AccessError | SupplierError;
}) {
  const title =
    error.code === "FORBIDDEN"
      ? "Acceso restringido"
      : error.code === "NOT_FOUND"
        ? "Proveedor no disponible"
        : "No se pudo abrir la gestión de proveedores";
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href={error.code === "FORBIDDEN" ? "/dashboard" : "/suppliers"}
        className="text-sm text-primary underline"
      >
        {error.code === "FORBIDDEN"
          ? "Volver al dashboard"
          : "Volver a proveedores"}
      </Link>
    </section>
  );
}
