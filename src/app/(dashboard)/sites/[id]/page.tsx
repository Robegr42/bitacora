import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { SiteAccessError } from "@/modules/sites/components/site-access-error";
import { SiteForm } from "@/modules/sites/components/site-form";
import { SiteError } from "@/modules/sites/errors";
import { sitesService } from "@/modules/sites/service";

export const metadata: Metadata = { title: "Centro | Bitácora" };

export default async function SitePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let site;
  try {
    site = await sitesService(getDatabase()).detail(principal, id);
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof SiteError)
      return <SiteAccessError error={error} />;
    throw error;
  }
  const context = await currentAccess();
  const { created, saved } = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/sites" className="text-sm text-primary underline">
        Volver a centros
      </Link>
      <div>
        <h1 className="text-3xl font-semibold break-words">{site.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {site.code} · {site.status === "ACTIVE" ? "Activo" : "Inactivo"}
        </p>
        <Link
          href={`/locations?siteId=${site.id}`}
          className="mt-2 inline-flex min-h-10 items-center text-sm text-primary underline"
        >
          Ver ubicaciones del centro
        </Link>
      </div>
      {(created === "1" || saved === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {created === "1" ? "Centro creado." : "Cambios guardados."}
        </p>
      )}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 text-lg font-semibold">Datos del centro</h2>
        {can(context, "location.manage") ? (
          <SiteForm key={site.version} site={site} />
        ) : (
          <dl className="space-y-2">
            <dt className="text-sm font-medium">Dirección</dt>
            <dd className="break-words text-sm">
              {site.address ?? "Sin dirección registrada"}
            </dd>
          </dl>
        )}
      </section>
    </div>
  );
}
