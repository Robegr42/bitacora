import type { Metadata } from "next";
import Link from "next/link";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { Button } from "@/components/ui/button";
import { getDatabase } from "@/db/client";
import { LocationForm } from "@/modules/locations/components/location-form";
import { locationPageError } from "@/modules/locations/components/location-page-error";
import { locationTypeLabels } from "@/modules/locations/schemas";
import { locationsService } from "@/modules/locations/service";
import { can } from "@/modules/permissions/service";

export const metadata: Metadata = { title: "Ubicación | Bitácora" };

export default async function LocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let location;
  try {
    location = await locationsService(getDatabase()).detail(principal, id);
  } catch (error) {
    return locationPageError(error);
  }
  const { created, saved } = await searchParams;
  const editable = can(await currentAccess(), "location.manage");
  return (
    <div className="space-y-6">
      <Link
        href={`/locations?siteId=${location.site.id}`}
        className="text-sm text-primary underline"
      >
        Volver a ubicaciones
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold break-words">
            {location.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {location.code} · {locationTypeLabels[location.type]} ·{" "}
            {location.status === "ACTIVE" ? "Activa" : "Inactiva"}
          </p>
        </div>
        {editable &&
          location.status === "ACTIVE" &&
          location.site.status === "ACTIVE" && (
            <Button asChild variant="outline" className="min-h-11">
              <Link
                href={`/locations/new?siteId=${location.site.id}&parentId=${location.id}`}
              >
                Crear ubicación subordinada
              </Link>
            </Button>
          )}
      </header>
      {(created === "1" || saved === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {created === "1" ? "Ubicación creada." : "Cambios guardados."}
        </p>
      )}
      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="font-medium">Centro</dt>
            <dd className="break-words">
              <Link
                href={`/sites/${location.site.id}`}
                className="text-primary underline"
              >
                {location.site.name}
              </Link>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium">Ubicación superior actual</dt>
            <dd className="break-words">
              {location.parent ? (
                <Link
                  href={`/locations/${location.parent.id}`}
                  className="text-primary underline"
                >
                  {location.parent.name} ({location.parent.code})
                </Link>
              ) : (
                "Raíz del centro"
              )}
            </dd>
          </div>
        </dl>
        {editable && (
          <LocationForm
            key={`${location.id}:${location.version}`}
            siteId={location.site.id}
            location={location}
            parentPath={location.path.slice(0, -1)}
          />
        )}
      </section>
    </div>
  );
}
