import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { CategoryAccessError } from "@/modules/categories/components/category-access-error";
import { CategoryForm } from "@/modules/categories/components/category-form";
import { CategoryError } from "@/modules/categories/errors";
import { categoriesService } from "@/modules/categories/service";

export const metadata: Metadata = { title: "Categoría | Bitácora" };

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let category;
  try {
    category = await categoriesService(getDatabase()).detail(principal, id);
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof CategoryError)
      return <CategoryAccessError error={error} />;
    throw error;
  }
  const context = await currentAccess();
  const { created, saved } = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/categories" className="text-sm text-primary underline">
        Volver a categorías
      </Link>
      <div>
        <h1 className="text-3xl font-semibold break-words">{category.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {category.code} ·{" "}
          {category.status === "ACTIVE" ? "Activa" : "Inactiva"}
        </p>
      </div>
      {(created === "1" || saved === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {created === "1" ? "Categoría creada." : "Cambios guardados."}
        </p>
      )}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 text-lg font-semibold">Datos de la categoría</h2>
        {can(context, "category.manage") ? (
          <CategoryForm key={category.version} category={category} />
        ) : (
          <dl className="space-y-2">
            <dt className="text-sm font-medium">Categoría superior</dt>
            <dd className="break-words text-sm">
              {category.parent ? (
                <Link
                  className="text-primary underline"
                  href={`/categories/${category.parent.id}`}
                >
                  {category.parent.name} ({category.parent.code})
                </Link>
              ) : (
                "Sin categoría superior"
              )}
            </dd>
            <dt className="text-sm font-medium">Descripción</dt>
            <dd className="break-words text-sm">
              {category.description ?? "Sin descripción registrada"}
            </dd>
          </dl>
        )}
      </section>
    </div>
  );
}
