import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/auth/access";
import { AccessError } from "@/modules/permissions/errors";
import { assertPermission } from "@/modules/permissions/service";
import { SupplierAccessError } from "@/modules/suppliers/components/supplier-access-error";
import { SupplierForm } from "@/modules/suppliers/components/supplier-form";

export const metadata: Metadata = { title: "Crear proveedor | Bitácora" };

export default async function NewSupplierPage() {
  const context = await requireAccess();
  try {
    assertPermission(context, "supplier.view");
    assertPermission(context, "supplier.manage");
  } catch (error) {
    if (error instanceof AccessError)
      return <SupplierAccessError error={error} />;
    throw error;
  }

  return (
    <div className="space-y-6">
      <Link href="/suppliers" className="text-sm text-primary underline">
        Volver a proveedores
      </Link>
      <h1 className="text-3xl font-semibold">Crear proveedor</h1>
      <section className="rounded-xl border bg-card p-6">
        <SupplierForm />
      </section>
    </div>
  );
}
