import Link from "next/link";
import type { Metadata } from "next";
import { requireAccess } from "@/auth/access";
import { assertPermission } from "@/modules/permissions/service";
import { UserForm } from "@/modules/users/components/user-form";
import { UsersAccessError } from "@/modules/users/components/access-error";
import { AccessError } from "@/modules/permissions/errors";

export const metadata: Metadata = { title: "Crear usuario | Bitácora" };
export default async function NewUserPage() {
  const context = await requireAccess();
  try {
    assertPermission(context, "user.manage");
  } catch (error) {
    if (error instanceof AccessError) return <UsersAccessError error={error} />;
    throw error;
  }
  return (
    <div className="space-y-6">
      <Link href="/users" className="text-sm text-primary underline">
        Volver a usuarios
      </Link>
      <h1 className="text-3xl font-semibold">Crear usuario</h1>
      <section className="rounded-xl border bg-card p-6">
        <UserForm />
      </section>
    </div>
  );
}
