import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessError } from "../../permissions/errors";
import { SiteError } from "../../sites/errors";
import { LocationError } from "../errors";

export function locationPageError(error: unknown) {
  if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
    redirect("/login");
  if (!(
    error instanceof AccessError ||
    error instanceof LocationError ||
    error instanceof SiteError
  ))
    throw error;

  const restricted = error.code === "FORBIDDEN";
  const title = restricted
    ? "Acceso restringido"
    : error instanceof LocationError && error.code === "NOT_FOUND"
      ? "Ubicación no disponible"
      : "No se pudo abrir la gestión de ubicaciones";
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href={restricted ? "/dashboard" : "/locations"}
        className="text-sm text-primary underline"
      >
        {restricted ? "Volver al dashboard" : "Volver a ubicaciones"}
      </Link>
    </section>
  );
}
