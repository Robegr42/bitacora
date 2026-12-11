import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/auth/access";
import { AccessError } from "@/modules/permissions/errors";
import { assertPermission } from "@/modules/permissions/service";
import { CategoryAccessError } from "@/modules/categories/components/category-access-error";
import { CategoryForm } from "@/modules/categories/components/category-form";

export const metadata: Metadata = { title: "Crear categoría | Bitácora" };

export default async function NewCategoryPage() {
  const context = await requireAccess();
  try {
    assertPermission(context, "category.view");
    assertPermission(context, "category.manage");
  } catch (error) {
    if (error instanceof AccessError)
      return <CategoryAccessError error={error} />;
    throw error;
  }

  return (
    <div className="space-y-6">
      <Link href="/categories" className="text-sm text-primary underline">
        Volver a categorías
      </Link>
      <h1 className="text-3xl font-semibold">Crear categoría</h1>
      <section className="rounded-xl border bg-card p-6">
        <CategoryForm />
      </section>
    </div>
  );
}
