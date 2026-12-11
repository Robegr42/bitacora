import { getDatabase } from "@/db/client";
import type { Principal } from "@/modules/auth/session-claims";
import { AccessError } from "@/modules/permissions/errors";
import { UserManagementError } from "@/modules/users/services/errors";
import { changeUserRole } from "../actions";
import { rolesService } from "../service";
import { RoleForm } from "./role-form";
import { RolePagination, RoleSearch } from "./role-pagination";
import type { RoleListInput } from "../schemas";

export async function UserRoles({
  principal,
  userId,
  query,
}: {
  principal: Principal;
  userId: string;
  query: RoleListInput;
}) {
  let result;
  try {
    result = await rolesService(getDatabase()).assignments(
      principal,
      userId,
      query,
    );
  } catch (error) {
    if (error instanceof AccessError || error instanceof UserManagementError)
      return <p role="alert">{error.message}</p>;
    throw error;
  }
  const { roles, pagination } = result;
  const path = `/users/${userId}`;
  return (
    <section
      className="space-y-4 rounded-xl border bg-card p-6"
      aria-labelledby="user-roles"
    >
      <h2 id="user-roles" className="text-lg font-semibold">
        Roles de la cuenta
      </h2>
      <RoleSearch path={path} query={pagination.query} />
      {roles.length === 0 && (
        <p className="text-sm">No hay roles disponibles.</p>
      )}
      <ul className="divide-y divide-border">
        {roles.map(({ id, name, assigned, editable }) => (
          <li
            key={id}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <div>
              <p className="text-sm font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">
                {assigned ? "Asignado" : "Sin asignar"}
              </p>
            </div>
            {editable && (
              <RoleForm
                action={changeUserRole.bind(null, userId, id, !assigned)}
                label={`${assigned ? "Retirar" : "Asignar"} ${name}`}
              />
            )}
          </li>
        ))}
      </ul>
      <RolePagination path={path} {...pagination} />
    </section>
  );
}
