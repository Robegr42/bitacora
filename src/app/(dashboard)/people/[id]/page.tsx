import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { AccessError } from "@/modules/permissions/errors";
import { can } from "@/modules/permissions/service";
import { PersonAccessError } from "@/modules/people/components/person-access-error";
import { PersonForm } from "@/modules/people/components/person-form";
import { PersonError } from "@/modules/people/errors";
import { personFields } from "@/modules/people/schemas";
import { peopleService } from "@/modules/people/service";

export const metadata: Metadata = { title: "Persona | Bitácora" };

export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let person;
  try {
    person = await peopleService(getDatabase()).detail(principal, id);
  } catch (error) {
    if (error instanceof AccessError && error.code === "UNAUTHENTICATED")
      redirect("/login");
    if (error instanceof AccessError || error instanceof PersonError)
      return <PersonAccessError error={error} />;
    throw error;
  }
  const context = await currentAccess();
  const { created, saved } = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/people" className="text-sm text-primary underline">
        Volver a personas
      </Link>
      <div>
        <h1 className="text-3xl font-semibold break-words">
          {person.firstName} {person.lastName}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {person.employeeNumber ?? "Sin número de empleado"} ·{" "}
          {person.status === "ACTIVE" ? "Activa" : "Inactiva"}
        </p>
      </div>
      {(created === "1" || saved === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {created === "1" ? "Persona creada." : "Cambios guardados."}
        </p>
      )}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 text-lg font-semibold">Datos de la persona</h2>
        {can(context, "person.manage") ? (
          <PersonForm key={person.version} person={person} />
        ) : (
          <dl className="space-y-3">
            {personFields.map(({ name, label }) => (
              <div key={name}>
                <dt className="text-sm font-medium">{label}</dt>
                <dd className="break-words text-sm">{person[name] ?? "—"}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
