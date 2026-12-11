import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { SiteAccessError } from "@/modules/sites/components/site-access-error";
import { SiteSelect } from "@/modules/sites/components/site-select";
import { SiteError } from "@/modules/sites/errors";
import { sitesService } from "@/modules/sites/service";

export const metadata: Metadata = { title: "Centros | Bitácora" };

export default async function SitesPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    status?: string;
    siteId?: string;
  }>;
}) {
  const principal = await requirePrincipal();
  const { page, q, status, siteId } = await searchParams;
  const service = sitesService(getDatabase());
  let result: Awaited<ReturnType<typeof service.list>>;
  let selectionError: string | undefined;

  try {
    if (siteId !== undefined) {
      try {
        const selected = await service.select(principal, siteId);
        redirect(`/sites/${selected.id}`);
      } catch (error) {
        if (!(error instanceof SiteError)) throw error;
        selectionError = error.message;
      }
    }
    result = await service.list(principal, { page, q, status });
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof SiteError)
      return <SiteAccessError error={error} />;
    throw error;
  }

  const context = await currentAccess();
  const options = result.sites.filter((site) => site.status === "ACTIVE");
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(pageNumber: number) {
    return `/sites?${new URLSearchParams({ q: result.q, status: result.status, page: String(pageNumber) })}`;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Centros</h1>
        {can(context, "location.manage") && (
          <Button asChild className="min-h-11">
            <Link href="/sites/new">Crear centro</Link>
          </Button>
        )}
      </header>
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <form action="/sites" className="flex flex-wrap items-end gap-3">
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
              <option value="ALL">Todos</option>
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
            </select>
          </label>
          <Button type="submit" variant="outline" className="min-h-11">
            Filtrar
          </Button>
        </form>
        {selectionError && (
          <p role="alert" className="text-sm text-destructive">
            {selectionError}
          </p>
        )}
        {options.length > 0 && (
          <form
            action="/sites"
            className="grid items-end gap-3 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <input type="hidden" name="q" value={result.q} />
            <input type="hidden" name="status" value={result.status} />
            <input type="hidden" name="page" value={result.page} />
            <SiteSelect
              name="siteId"
              label="Abrir centro activo"
              options={options}
            />
            <Button type="submit" variant="outline" className="min-h-11">
              Abrir
            </Button>
          </form>
        )}
      </div>
      {result.sites.length === 0 ? (
        <section className="rounded-xl border bg-card p-6">
          <h2 className="text-lg font-semibold">No hay centros que mostrar</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prueba otros filtros o vuelve a la primera página.
          </p>
        </section>
      ) : (
        <div
          role="region"
          aria-label="Lista de centros"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border bg-card"
        >
          <table className="w-full min-w-[26rem] text-left text-sm">
            <caption className="sr-only">Centros de tu organización</caption>
            <thead className="border-b bg-muted/40">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-3">
                  Código
                </th>
                <th scope="col" className="px-4 py-3">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {result.sites.map((site) => (
                <tr key={site.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <Link
                      href={`/sites/${site.id}`}
                      className="inline-flex min-h-10 items-center break-words text-primary underline"
                    >
                      {site.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{site.code}</td>
                  <td className="px-4 py-2">
                    {site.status === "ACTIVE" ? "Activo" : "Inactivo"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lastPage > 1 || result.page > 1 ? (
        <nav
          aria-label="Paginación de centros"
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
