import type { Metadata } from "next";
import Link from "next/link";
import { requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { CenterPicker } from "@/modules/locations/components/center-picker";
import { LocationForm } from "@/modules/locations/components/location-form";
import { locationPageError } from "@/modules/locations/components/location-page-error";
import { LocationError } from "@/modules/locations/errors";
import type { LocationOption } from "@/modules/locations/repository";
import { locationsService } from "@/modules/locations/service";
import { authorize } from "@/modules/permissions/service";
import type { SiteOption } from "@/modules/sites/repository";
import { sitesService } from "@/modules/sites/service";

export const metadata: Metadata = { title: "Crear ubicación | Bitácora" };

export default async function NewLocationPage({
  searchParams,
}: {
  searchParams: Promise<{
    siteId?: string;
    parentId?: string;
    centerQuery?: string;
    centerPage?: string;
  }>;
}) {
  const principal = await requirePrincipal();
  const { siteId, parentId, centerQuery, centerPage } = await searchParams;
  const database = getDatabase();
  let data:
    | { site: SiteOption; parentPath: LocationOption[] }
    | { options: Awaited<ReturnType<ReturnType<typeof sitesService>["list"]>> };
  try {
    await authorize(database, principal, "location.view", "location.manage");
    if (siteId) {
      const site = await sitesService(database).select(principal, siteId);
      const parent = parentId
        ? await locationsService(database).detail(principal, parentId)
        : undefined;
      if (parent && parent.site.id !== site.id)
        throw new LocationError("INVALID_PARENT");
      if (parent && parent.status !== "ACTIVE")
        throw new LocationError("INACTIVE_PARENT");
      data = {
        site,
        parentPath: parent?.path ?? [],
      };
    } else {
      const options = await sitesService(database).list(principal, {
        q: centerQuery,
        page: centerPage,
        status: "ACTIVE",
      });
      data = { options };
    }
  } catch (error) {
    return locationPageError(error);
  }
  return (
    <div className="space-y-6">
      <Link
        href={siteId ? `/locations?siteId=${siteId}` : "/locations"}
        className="text-sm text-primary underline"
      >
        Volver a ubicaciones
      </Link>
      <h1 className="text-3xl font-semibold">Crear ubicación</h1>
      {"site" in data ? (
        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p className="break-words">
              Centro: {data.site.name} ({data.site.code})
            </p>
            <Link href="/locations/new" className="text-primary underline">
              Cambiar centro
            </Link>
          </div>
          <LocationForm
            key={`${data.site.id}:${parentId ?? ""}`}
            siteId={data.site.id}
            parentPath={data.parentPath}
          />
        </section>
      ) : (
        <CenterPicker result={data.options} destination="/locations/new" />
      )}
    </div>
  );
}
