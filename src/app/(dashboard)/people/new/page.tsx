import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/auth/access";
import { AccessError } from "@/modules/permissions/errors";
import { assertPermission } from "@/modules/permissions/service";
import { PersonAccessError } from "@/modules/people/components/person-access-error";
import { PersonForm } from "@/modules/people/components/person-form";

export const metadata: Metadata = { title: "Crear persona | Bitácora" };

export default async function NewPersonPage() {
  const context = await requireAccess();
  try {
    assertPermission(context, "person.view");
    assertPermission(context, "person.manage");
  } catch (error) {
    if (error instanceof AccessError)
      return <PersonAccessError error={error} />;
    throw error;
  }

  return (
    <div className="space-y-6">
      <Link href="/people" className="text-sm text-primary underline">
        Volver a personas
      </Link>
      <h1 className="text-3xl font-semibold">Crear persona</h1>
      <section className="rounded-xl border bg-card p-6">
        <PersonForm />
      </section>
    </div>
  );
}
