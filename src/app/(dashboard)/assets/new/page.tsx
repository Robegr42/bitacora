import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/auth/access";
import { AccessError } from "@/modules/permissions/errors";
import { assertPermission, can } from "@/modules/permissions/service";
import { AssetForm } from "@/modules/assets/components/asset-form";
export const metadata: Metadata = { title: "Crear activo | Bitácora" };
export default async function NewAssetPage() {
  const context = await requireAccess();
  try {
    for (const code of [
      "asset.view",
      "asset.create",
      "category.view",
      "location.view",
    ] as const)
      assertPermission(context, code);
  } catch (error) {
    if (error instanceof AccessError)
      return (
        <section className="space-y-4 rounded-xl border p-6">
          <h1 className="text-2xl font-semibold">Acceso restringido</h1>
          <p role="alert">
            Necesitas acceso para crear activos y consultar categorías y
            ubicaciones. Contacta con la persona administradora.
          </p>
          <Link className="text-primary underline" href="/dashboard">
            Volver al dashboard
          </Link>
        </section>
      );
    throw error;
  }
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold">Crear activo</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Prepara un borrador del activo. El número de inventario queda
          pendiente de numeración; guardar no ejecuta un alta ni una asignación.
        </p>
      </header>
      <AssetForm
        canSelectPerson={can(context, "person.view")}
        canSelectSupplier={can(context, "supplier.view")}
      />
    </div>
  );
}
