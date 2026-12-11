import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentAccess, requirePrincipal } from "@/auth/access";
import { getDatabase } from "@/db/client";
import { can } from "@/modules/permissions/service";
import { usersService } from "@/modules/users/services/users";
import { UserManagementError } from "@/modules/users/services/errors";
import { AccessError } from "@/modules/permissions/errors";
import { UsersAccessError } from "@/modules/users/components/access-error";
import { UserForm } from "@/modules/users/components/user-form";
import { UserStatusControl } from "@/modules/users/components/user-status";
import { UserRoles } from "@/modules/roles/components/user-roles";

export const metadata: Metadata = { title: "Usuario | Bitácora" };
export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    created?: string;
    saved?: string;
    status?: string;
    roleQuery?: string;
    rolePage?: string;
  }>;
}) {
  const principal = await requirePrincipal();
  const { id } = await params;
  let user;
  try {
    user = await usersService(getDatabase()).detail(principal, id);
  } catch (error) {
    if (error instanceof AccessError || error instanceof UserManagementError) {
      if (error.code === "UNAUTHENTICATED") redirect("/login");
      return <UsersAccessError error={error} />;
    }
    throw error;
  }
  const context = await currentAccess();
  const manage = can(context, "user.manage");
  const query = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/users" className="text-sm text-primary underline">
        Volver a usuarios
      </Link>
      <div>
        <h1 className="text-3xl font-semibold break-words">{user.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {user.status === "ACTIVE" ? "Activo" : "Inactivo"} ·{" "}
          {user.hasCredentials ? "Acceso habilitado" : "Sin credenciales"}
        </p>
      </div>
      {(query.created === "1" ||
        query.saved === "1" ||
        query.status === "1") && (
        <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">
          {query.created === "1"
            ? "Usuario creado. Su acceso se habilita por el procedimiento administrativo del entorno."
            : query.status === "1"
              ? "Estado actualizado."
              : "Cambios guardados."}
        </p>
      )}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 text-lg font-semibold">Datos del usuario</h2>
        {manage ? (
          <UserForm key={user.version} user={user} />
        ) : (
          <dl className="space-y-4">
            <div>
              <dt className="text-xs text-muted-foreground">Nombre</dt>
              <dd className="mt-1 break-words text-sm">{user.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                Correo electrónico
              </dt>
              <dd className="mt-1 break-all text-sm">{user.email}</dd>
            </div>
          </dl>
        )}
      </section>
      {manage && (
        <section className="rounded-xl border bg-card p-6">
          <UserStatusControl
            key={user.version}
            user={user}
            self={context?.userId === user.id}
          />
        </section>
      )}
      {can(context, "role.manage") && (
        <UserRoles
          principal={principal}
          userId={user.id}
          query={{ roleQuery: query.roleQuery, rolePage: query.rolePage }}
        />
      )}
    </div>
  );
}
