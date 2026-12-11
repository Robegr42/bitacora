import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePrincipal, currentAccess } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { can } from "@/modules/permissions/service";
import { usersService } from "@/modules/users/services/users";
import { UserManagementError } from "@/modules/users/services/errors";
import { AccessError } from "@/modules/permissions/errors";
import { UsersAccessError } from "@/modules/users/components/access-error";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Usuarios | Bitácora" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; status?: string }>;
}) {
  const principal = await requirePrincipal();
  const query = await searchParams;
  let result;
  try {
    result = await usersService(getDatabase()).list(principal, {
      ...(query.page ? { page: query.page } : {}),
      ...(query.q ? { q: query.q } : {}),
      ...(query.status ? { status: query.status } : {}),
    });
  } catch (error) {
    if (error instanceof AccessError || error instanceof UserManagementError) {
      if (error.code === "UNAUTHENTICATED") redirect("/login");
      return <UsersAccessError error={error} />;
    }
    throw error;
  }
  const access = await currentAccess();
  const manage = can(access, "user.manage");
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(page: number) {
    const parameters = new URLSearchParams({
      page: String(page),
      q: query.q ?? "",
      status: query.status ?? "ALL",
    });
    return `/users?${parameters}`;
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Usuarios</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Cuentas de acceso de tu organización.
          </p>
        </div>
        {manage && (
          <Button asChild className="min-h-11">
            <Link href="/users/new">Crear usuario</Link>
          </Button>
        )}
      </div>
      <form
        method="GET"
        className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4"
      >
        <div className="min-w-0 flex-1 basis-48 space-y-2">
          <label htmlFor="user-search" className="block text-sm font-medium">
            Buscar por nombre o correo
          </label>
          <Input
            id="user-search"
            name="q"
            defaultValue={query.q ?? ""}
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="status-filter" className="block text-sm font-medium">
            Estado
          </label>
          <select
            id="status-filter"
            name="status"
            defaultValue={query.status ?? "ALL"}
            className="h-11 rounded-lg border bg-background px-3 text-sm"
          >
            <option value="ALL">Todos</option>
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Inactivos</option>
          </select>
        </div>
        <Button type="submit" variant="outline" className="min-h-11">
          Filtrar
        </Button>
        <Link
          href="/users"
          className="px-2 py-3 text-sm text-primary underline"
        >
          Limpiar
        </Link>
      </form>
      <p className="text-sm text-muted-foreground">
        {result.total} {result.total === 1 ? "usuario" : "usuarios"}
      </p>
      {result.users.length === 0 ? (
        <section className="rounded-xl border bg-card p-8 text-center">
          <h2 className="text-lg font-semibold">No hay usuarios que mostrar</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prueba otros filtros o vuelve a la primera página.
          </p>
        </section>
      ) : (
        <div
          className="max-w-full overflow-x-auto rounded-xl border bg-card"
          role="region"
          aria-label="Lista de usuarios"
          tabIndex={0}
        >
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Usuarios de tu organización</caption>
            <thead className="border-b bg-muted/40">
              <tr>
                {["Nombre", "Correo", "Estado", "Acceso", "Detalle"].map(
                  (label) => (
                    <th
                      key={label}
                      scope="col"
                      className="px-4 py-3 font-medium"
                    >
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {result.users.map((user) => (
                <tr key={user.id} className="border-b last:border-0">
                  <td className="px-4 py-4 font-medium">{user.name}</td>
                  <td className="px-4 py-4">{user.email}</td>
                  <td className="px-4 py-4">
                    {user.status === "ACTIVE" ? "Activo" : "Inactivo"}
                  </td>
                  <td className="px-4 py-4 text-muted-foreground">
                    {user.hasCredentials ? "Habilitado" : "Sin credenciales"}
                  </td>
                  <td className="px-4 py-4">
                    <Link
                      href={`/users/${user.id}`}
                      className="inline-flex min-h-10 items-center text-primary underline"
                      aria-label={`Ver usuario ${user.name}`}
                    >
                      Ver usuario
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav
        aria-label="Paginación de usuarios"
        className="flex flex-wrap items-center gap-4"
      >
        {result.page > 1 && (
          <Link
            href={pageLink(result.page - 1)}
            className="text-sm text-primary underline"
          >
            Anterior
          </Link>
        )}
        <span className="text-sm text-muted-foreground">
          Página {result.page} de {pages}
        </span>
        {result.page < pages && (
          <Link
            href={pageLink(result.page + 1)}
            className="text-sm text-primary underline"
          >
            Siguiente
          </Link>
        )}
      </nav>
    </div>
  );
}
