import type { Metadata } from "next";
import Link from "next/link";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDatabase } from "@/db/client";
import { CenterPicker } from "@/modules/locations/components/center-picker";
import { locationPageError } from "@/modules/locations/components/location-page-error";
import { LocationTree } from "@/modules/locations/components/location-tree";
import { locationTypeLabels } from "@/modules/locations/schemas";
import { locationsService } from "@/modules/locations/service";
import { can } from "@/modules/permissions/service";
import { sitesService } from "@/modules/sites/service";

export const metadata: Metadata = { title: "Ubicaciones | Bitácora" };

export default async function LocationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    status?: string;
    siteId?: string;
    centers?: string;
    centerQuery?: string;
    centerPage?: string;
  }>;
}) {
  const principal = await requirePrincipal();
  const { page, q, status, siteId, centers, centerQuery, centerPage } =
    await searchParams;
  const database = getDatabase();
  let result: Awaited<ReturnType<ReturnType<typeof locationsService>["list"]>>;
  let centerOptions;
  try {
    result = await locationsService(database).list(principal, {
      page,
      q,
      status,
      siteId,
    });
    if (centers === "1") {
      centerOptions = await sitesService(database).list(principal, {
        q: centerQuery,
        page: centerPage,
      });
    }
  } catch (error) {
    return locationPageError(error);
  }
  const context = await currentAccess();
  const selectedSite = result.site;
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(pageNumber: number) {
    const params = new URLSearchParams({
      page: String(pageNumber),
      q: result.q,
      status: result.status,
    });
    if (selectedSite) params.set("siteId", selectedSite.id);
    return `/locations?${params}`;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Ubicaciones</h1>
        {can(context, "location.manage") && (
          <Button asChild className="min-h-11">
            <Link
              href={
                selectedSite?.status === "ACTIVE"
                  ? `/locations/new?siteId=${selectedSite.id}`
                  : "/locations/new"
              }
            >
              Crear ubicación
            </Link>
          </Button>
        )}
      </header>
      <section
        className="space-y-3 rounded-xl border bg-card p-4"
        aria-label="Filtros de ubicaciones"
      >
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="break-words">
            {selectedSite
              ? `${selectedSite.name} (${selectedSite.code})`
              : "Todos los centros"}
          </span>
          <Link href="/locations?centers=1" className="text-primary underline">
            Elegir centro
          </Link>
          {selectedSite && (
            <Link href="/locations" className="text-primary underline">
              Ver todos los centros
            </Link>
          )}
        </div>
        <form action="/locations" className="flex flex-wrap items-end gap-3">
          {selectedSite && (
            <input type="hidden" name="siteId" value={selectedSite.id} />
          )}
          <label className="grid min-w-0 flex-1 basis-48 gap-2 text-sm font-medium">
            Buscar por nombre o código
            <Input name="q" maxLength={120} defaultValue={result.q} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Estado
            <select
              name="status"
              defaultValue={result.status}
              className="min-h-11 rounded-lg border bg-background px-3"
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
      </section>
      {centerOptions && (
        <CenterPicker result={centerOptions} destination="/locations" />
      )}
      <section
        aria-labelledby="location-tree-heading"
        className="min-w-0 space-y-3 rounded-xl border bg-card p-4"
      >
        <h2 id="location-tree-heading" className="text-lg font-semibold">
          Árbol de ubicaciones
        </h2>
        {selectedSite ? (
          <LocationTree key={selectedSite.id} siteId={selectedSite.id} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Elige un centro para explorar su jerarquía.
          </p>
        )}
      </section>
      {result.locations.length === 0 ? (
        <section className="rounded-xl border bg-card p-6">
          <h2 className="text-lg font-semibold">
            No hay ubicaciones que mostrar
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Prueba otros filtros o vuelve a la primera página.
          </p>
        </section>
      ) : (
        <div
          role="region"
          aria-label="Lista de ubicaciones"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border bg-card"
        >
          <table className="w-full min-w-[42rem] text-left text-sm">
            <thead className="border-b bg-muted/40">
              <tr>
                {[
                  "Nombre",
                  "Código",
                  "Tipo",
                  "Centro",
                  "Ubicación superior",
                  "Estado",
                ].map((label) => (
                  <th key={label} scope="col" className="px-4 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.locations.map((location) => (
                <tr key={location.id} className="border-b last:border-0">
                  <td className="max-w-56 px-4 py-2 break-words">
                    <Link
                      href={`/locations/${location.id}`}
                      className="text-primary underline"
                    >
                      {location.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{location.code}</td>
                  <td className="px-4 py-2">
                    {locationTypeLabels[location.type]}
                  </td>
                  <td className="max-w-44 px-4 py-2 break-words">
                    {location.site.name}
                  </td>
                  <td className="max-w-44 px-4 py-2 break-words">
                    {location.parent?.name ?? "Raíz del centro"}
                  </td>
                  <td className="px-4 py-2">
                    {location.status === "ACTIVE" ? "Activa" : "Inactiva"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(result.page > 1 || result.page < lastPage) && (
        <nav
          aria-label="Paginación de ubicaciones"
          className="flex flex-wrap items-center gap-3 text-sm"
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
      )}
    </div>
  );
}
