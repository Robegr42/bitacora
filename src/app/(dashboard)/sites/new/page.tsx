import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/auth/access";
import { AccessError } from "@/modules/permissions/errors";
import { assertPermission } from "@/modules/permissions/service";
import { SiteAccessError } from "@/modules/sites/components/site-access-error";
import { SiteForm } from "@/modules/sites/components/site-form";

export const metadata: Metadata = { title: "Crear centro | Bitácora" };

export default async function NewSitePage() {
  const context = await requireAccess();
  try {
    assertPermission(context, "location.view");
    assertPermission(context, "location.manage");
  } catch (error) {
    if (error instanceof AccessError) return <SiteAccessError error={error} />;
    throw error;
  }

  return (
    <div className="space-y-6">
      <Link href="/sites" className="text-sm text-primary underline">
        Volver a centros
      </Link>
      <h1 className="text-3xl font-semibold">Crear centro</h1>
      <section className="rounded-xl border bg-card p-6">
        <SiteForm />
      </section>
    </div>
  );
}
