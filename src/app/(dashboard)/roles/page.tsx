import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePrincipal } from "@/auth/access";
import { Input } from "@/components/ui/input";
import { getDatabase } from "@/db/client";
import {
  createRoleAction,
  changeRolePermission,
} from "@/modules/roles/actions";
import { RoleForm } from "@/modules/roles/components/role-form";
import {
  RolePagination,
  RoleSearch,
} from "@/modules/roles/components/role-pagination";
import type { RoleListInput } from "@/modules/roles/schemas";
import { rolesService } from "@/modules/roles/service";
import { UserManagementError } from "@/modules/users/services/errors";
import { AccessError } from "@/modules/permissions/errors";

export const metadata: Metadata = { title: "Roles | Bitácora" };

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<RoleListInput>;
}) {
  const principal = await requirePrincipal();
  const { roleQuery, rolePage } = await searchParams;
  let catalog;
  try {
    catalog = await rolesService(getDatabase()).catalog(principal, {
      roleQuery,
      rolePage,
    });
  } catch (error) {
    if (!(error instanceof AccessError || error instanceof UserManagementError))
      throw error;
    if (error.code === "UNAUTHENTICATED") redirect("/login");
    return (
      <section className="space-y-2 rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold">
          {error.code === "FORBIDDEN"
            ? "Acceso restringido"
            : "No se pudo abrir el catálogo"}
        </h1>
        <p role="alert" className="text-sm text-muted-foreground">
          {error.message}
        </p>
      </section>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Roles y permisos</h1>
      {catalog.manage && (
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">Nuevo rol personalizado</h2>
          <RoleForm action={createRoleAction} label="Crear rol">
            <label className="grid min-w-0 flex-1 basis-48 gap-1 text-sm font-medium">
              Nombre del rol
              <Input name="name" required maxLength={80} />
            </label>
            <label className="grid min-w-0 flex-1 basis-56 gap-1 text-sm font-medium">
              Descripción (opcional)
              <Input name="description" maxLength={300} />
            </label>
          </RoleForm>
        </section>
      )}
      <RoleSearch path="/roles" query={catalog.pagination.query} />
      {catalog.roles.length === 0 && (
        <p className="text-sm">No hay roles que mostrar.</p>
      )}
      <ul className="space-y-3">
        {catalog.roles.map((role) => {
          const assigned = new Set(
            role.permissions.map(({ permission }) => permission.id),
          );
          const available = catalog.permissions.filter(
            ({ id }) => !assigned.has(id),
          );
          return (
            <li key={role.id} className="rounded-xl border bg-card p-5">
              <details>
                <summary className="cursor-pointer break-words font-semibold">
                  {role.name}
                  <span className="ml-3 text-sm font-normal text-muted-foreground">
                    {role.isSystem ? "Sistema · " : ""}
                    {role.permissions.length} permisos
                  </span>
                </summary>
                <div className="mt-4 space-y-4">
                  {role.description && (
                    <p className="break-words text-sm text-muted-foreground">
                      {role.description}
                    </p>
                  )}
                  {role.permissions.length === 0 && (
                    <p className="text-sm">Este rol aún no tiene permisos.</p>
                  )}
                  <ul className="divide-y divide-border">
                    {role.permissions.map(({ permission }) => (
                      <li
                        key={permission.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p>{permission.description}</p>
                          <code className="break-all text-xs text-muted-foreground">
                            {permission.code}
                          </code>
                        </div>
                        {role.editable && (
                          <RoleForm
                            action={changeRolePermission.bind(
                              null,
                              role.id,
                              false,
                            )}
                            label={`Retirar ${permission.code}`}
                          >
                            <input
                              type="hidden"
                              name="permissionId"
                              value={permission.id}
                            />
                          </RoleForm>
                        )}
                      </li>
                    ))}
                  </ul>
                  {role.editable && available.length > 0 && (
                    <RoleForm
                      action={changeRolePermission.bind(null, role.id, true)}
                      label="Añadir permiso"
                    >
                      <label className="grid min-w-0 flex-1 basis-48 gap-1 text-sm font-medium">
                        Permiso
                        <select
                          name="permissionId"
                          required
                          defaultValue=""
                          className="h-11 min-w-0 rounded-lg border bg-background px-2 text-sm"
                        >
                          <option value="" disabled>
                            Selecciona un permiso
                          </option>
                          {available.map((permission) => (
                            <option key={permission.id} value={permission.id}>
                              {permission.description}
                            </option>
                          ))}
                        </select>
                      </label>
                    </RoleForm>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <RolePagination path="/roles" {...catalog.pagination} />
    </div>
  );
}
