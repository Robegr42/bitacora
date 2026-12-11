import Link from "next/link";
import type { UserManagementError } from "../services/errors";
import type { AccessError } from "../../permissions/errors";

export function UsersAccessError({
  error,
}: {
  error: AccessError | UserManagementError;
}) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">
        {error.code === "FORBIDDEN"
          ? "Acceso restringido"
          : error.code === "NOT_FOUND"
            ? "Usuario no disponible"
            : "No se pudo abrir la gestión de usuarios"}
      </h1>
      <p role="alert" className="text-sm text-muted-foreground">
        {error.message}
      </p>
      <Link
        href="/dashboard"
        className="inline-block text-sm font-medium text-primary underline"
      >
        Volver al dashboard
      </Link>
    </section>
  );
}
