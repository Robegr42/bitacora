import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { SupplierAccessError } from "@/modules/suppliers/components/supplier-access-error";
import { SupplierError } from "@/modules/suppliers/errors";
import { SuppliersSelection } from "@/modules/suppliers/components/suppliers-selection";
import { suppliersService } from "@/modules/suppliers/service";

export const metadata: Metadata = { title: "Proveedores | Bitácora" };

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    status?: string;
  }>;
}) {
  const principal = await requirePrincipal();
  const { page, q, status } = await searchParams;
  const service = suppliersService(getDatabase());
  let result: Awaited<ReturnType<typeof service.list>>;

  try {
    result = await service.list(principal, { page, q, status });
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof SupplierError)
      return <SupplierAccessError error={error} />;
    throw error;
  }

  const context = await currentAccess();
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(pageNumber: number) {
    return `/suppliers?${new URLSearchParams({ q: result.q, status: result.status, page: String(pageNumber) })}`;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Proveedores</h1>
        {can(context, "supplier.manage") && (
          <Button asChild className="min-h-11">
            <Link href="/suppliers/new">Crear proveedor</Link>
          </Button>
        )}
      </header>
      <SuppliersSelection />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <form action="/suppliers" className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 basis-48 gap-2 text-sm font-medium">
            Buscar por nombre o identificación fiscal
            <Input name="q" maxLength={160} defaultValue={result.q} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Estado
            <select
              name="status"
              defaultValue={result.status}
              className="h-11 rounded-lg border bg-background px-3"
            >
              <option value="ALL">Todos</option>
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
            </select>
          </label>
          <Button type="submit" variant="outline" className="min-h-11">
            Filtrar
          </Button>
        </form>
      </div>
      {result.suppliers.length === 0 ? (
        <section className="rounded-xl border bg-card p-6">
          <h2 className="text-lg font-semibold">
            No hay proveedores que mostrar
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prueba otros filtros o crea un proveedor si tienes permiso.
          </p>
        </section>
      ) : (
        <div
          role="region"
          aria-label="Lista de proveedores"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border bg-card"
        >
          <table className="w-full min-w-[26rem] text-left text-sm">
            <caption className="sr-only">
              Proveedores de tu organización
            </caption>
            <thead className="border-b bg-muted/40">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-3">
                  Identificación fiscal
                </th>
                <th scope="col" className="px-4 py-3">
                  Correo electrónico
                </th>
                <th scope="col" className="px-4 py-3">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {result.suppliers.map((supplier) => (
                <tr key={supplier.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <Link
                      href={`/suppliers/${supplier.id}`}
                      className="inline-flex min-h-10 items-center break-words text-primary underline"
                    >
                      {supplier.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{supplier.taxId ?? "—"}</td>
                  <td className="px-4 py-2">{supplier.email ?? "—"}</td>
                  <td className="px-4 py-2">
                    {supplier.status === "ACTIVE" ? "Activo" : "Inactivo"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lastPage > 1 || result.page > 1 ? (
        <nav
          aria-label="Paginación de proveedores"
          className="flex flex-wrap items-center gap-4 text-sm"
        >
          {result.page > 1 && (
            <Link
              href={pageLink(Math.min(lastPage, result.page - 1))}
              className="text-primary underline"
            >
              Anterior
            </Link>
          )}
          <span>
            Página {result.page} de {lastPage}
          </span>
          {result.page < lastPage && (
            <Link
              href={pageLink(result.page + 1)}
              className="text-primary underline"
            >
              Siguiente
            </Link>
          )}
        </nav>
      ) : null}
    </div>
  );
}
