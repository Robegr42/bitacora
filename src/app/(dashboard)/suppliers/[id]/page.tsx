import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { SupplierAccessError } from "@/modules/suppliers/components/supplier-access-error";
import { SupplierForm } from "@/modules/suppliers/components/supplier-form";
import { SupplierError } from "@/modules/suppliers/errors";
import { supplierFields } from "@/modules/suppliers/schemas";
import { suppliersService } from "@/modules/suppliers/service";

export const metadata: Metadata = { title: "Proveedor | Bitácora" };

export default async function SupplierPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let supplier;
  try {
    supplier = await suppliersService(getDatabase()).detail(principal, id);
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof SupplierError)
      return <SupplierAccessError error={error} />;
    throw error;
  }
  const context = await currentAccess();
  const { created, saved } = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/suppliers" className="text-sm text-primary underline">
        Volver a proveedores
      </Link>
      <div>
        <h1 className="text-3xl font-semibold break-words">{supplier.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {supplier.taxId ?? "Sin identificación fiscal"} ·{" "}
          {supplier.status === "ACTIVE" ? "Activo" : "Inactivo"}
        </p>
      </div>
      {(created === "1" || saved === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {created === "1" ? "Proveedor creado." : "Cambios guardados."}
        </p>
      )}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 text-lg font-semibold">Datos del proveedor</h2>
        {can(context, "supplier.manage") ? (
          <SupplierForm key={supplier.version} supplier={supplier} />
        ) : (
          <dl className="space-y-3">
            {supplierFields.map(({ name, label }) => (
              <div key={name}>
                <dt className="text-sm font-medium">{label}</dt>
                <dd className="break-words text-sm">{supplier[name] ?? "—"}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
