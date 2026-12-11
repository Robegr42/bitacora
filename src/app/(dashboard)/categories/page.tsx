import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { CategoryAccessError } from "@/modules/categories/components/category-access-error";
import { CategoryError } from "@/modules/categories/errors";
import { categoriesService } from "@/modules/categories/service";

export const metadata: Metadata = { title: "Categorías | Bitácora" };

export default async function CategoriesPage({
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
  const service = categoriesService(getDatabase());
  let result: Awaited<ReturnType<typeof service.list>>;

  try {
    result = await service.list(principal, { page, q, status });
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof CategoryError)
      return <CategoryAccessError error={error} />;
    throw error;
  }

  const context = await currentAccess();
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(pageNumber: number) {
    return `/categories?${new URLSearchParams({ q: result.q, status: result.status, page: String(pageNumber) })}`;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Categorías</h1>
        {can(context, "category.manage") && (
          <Button asChild className="min-h-11">
            <Link href="/categories/new">Crear categoría</Link>
          </Button>
        )}
      </header>
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <form action="/categories" className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 basis-48 gap-2 text-sm font-medium">
            Buscar por nombre o código
            <Input name="q" maxLength={120} defaultValue={result.q} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Estado
            <select
              name="status"
              defaultValue={result.status}
              className="h-11 rounded-lg border bg-background px-3"
            >
              <option value="ALL">Todas</option>
              <option value="ACTIVE">Activas</option>
              <option value="INACTIVE">Inactivas</option>
            </select>
          </label>
          <Button type="submit" variant="outline" className="min-h-11">
            Filtrar
          </Button>
        </form>
      </div>
      {result.categories.length === 0 ? (
        <section className="rounded-xl border bg-card p-6">
          <h2 className="text-lg font-semibold">
            No hay categorías que mostrar
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prueba otros filtros o crea una categoría si tienes permiso.
          </p>
        </section>
      ) : (
        <div
          role="region"
          aria-label="Lista de categorías"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border bg-card"
        >
          <table className="w-full min-w-[26rem] text-left text-sm">
            <caption className="sr-only">Categorías de tu organización</caption>
            <thead className="border-b bg-muted/40">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-3">
                  Código
                </th>
                <th scope="col" className="px-4 py-3">
                  Categoría superior
                </th>
                <th scope="col" className="px-4 py-3">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {result.categories.map((category) => (
                <tr key={category.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <Link
                      href={`/categories/${category.id}`}
                      className="inline-flex min-h-10 items-center break-words text-primary underline"
                    >
                      {category.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{category.code}</td>
                  <td className="px-4 py-2">
                    {category.parent ? (
                      <Link
                        className="text-primary underline"
                        href={`/categories/${category.parent.id}`}
                      >
                        {category.parent.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {category.status === "ACTIVE" ? "Activa" : "Inactiva"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lastPage > 1 || result.page > 1 ? (
        <nav
          aria-label="Paginación de categorías"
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
