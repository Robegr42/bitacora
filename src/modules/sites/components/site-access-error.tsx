import Link from "next/link";
import type { AccessError } from "../../permissions/errors";
import type { SiteError } from "../errors";

export function SiteAccessError({ error }: { error: AccessError | SiteError }) {
  const title =
    error.code === "FORBIDDEN"
      ? "Acceso restringido"
      : error.code === "NOT_FOUND"
        ? "Centro no disponible"
        : "No se pudo abrir la gestión de centros";
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href={error.code === "FORBIDDEN" ? "/dashboard" : "/sites"}
        className="text-sm text-primary underline"
      >
        {error.code === "FORBIDDEN"
          ? "Volver al dashboard"
          : "Volver a centros"}
      </Link>
    </section>
  );
}
