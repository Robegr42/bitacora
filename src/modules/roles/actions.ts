"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import { UserManagementError } from "../users/services/errors";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { rolesService } from "./service";

export type RoleActionState = { message: string; ok?: boolean };

async function execute(
  work: (
    service: ReturnType<typeof rolesService>,
    principal: Principal,
  ) => Promise<unknown>,
  message: string,
): Promise<RoleActionState> {
  try {
    const principal = await requireActionPrincipal();
    await work(rolesService(getDatabase()), principal);
    revalidatePath("/", "layout");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof AccessError || error instanceof UserManagementError)
      return { message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "role_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return { message: "No se pudo guardar el cambio. Inténtalo de nuevo." };
  }
}

export async function createRoleAction(
  _state: RoleActionState,
  form: FormData,
) {
  return execute(
    (service, principal) =>
      service.create(principal, {
        name: form.get("name"),
        description: form.get("description"),
      }),
    "Rol creado.",
  );
}

export async function changeRolePermission(
  roleId: string,
  assigned: boolean,
  _state: RoleActionState,
  form: FormData,
) {
  return execute(
    (service, principal) =>
      service.setPermission(principal, {
        roleId,
        assigned,
        permissionId: form.get("permissionId"),
      }),
    assigned ? "Permiso añadido." : "Permiso retirado.",
  );
}

export async function changeUserRole(
  userId: string,
  roleId: string,
  assigned: boolean,
) {
  return execute(
    (service, principal) =>
      service.setUserRole(principal, { userId, roleId, assigned }),
    assigned ? "Rol asignado." : "Rol retirado.",
  );
}
