"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../../auth/access";
import { getDatabase } from "../../../db/client";
import { usersService } from "../services/users";
import { UserManagementError } from "../services/errors";
import { AccessError } from "../../permissions/errors";
import type { Principal } from "../../auth/session-claims";

async function execute<T>(
  work: (
    service: ReturnType<typeof usersService>,
    principal: Principal,
  ) => Promise<T>,
) {
  try {
    const principal = await requireActionPrincipal();
    const data = await work(usersService(getDatabase()), principal);
    revalidatePath("/users", "layout");
    return { success: true as const, data };
  } catch (error) {
    if (error instanceof AccessError || error instanceof UserManagementError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "user_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return {
      success: false as const,
      message: "No se pudo completar la acción. Inténtalo de nuevo.",
    };
  }
}

export async function createUserAction(input: unknown) {
  return execute((service, principal) => service.create(principal, input));
}
export async function updateUserAction(input: unknown) {
  return execute((service, principal) => service.update(principal, input));
}
export async function setUserStatusAction(input: unknown) {
  return execute((service, principal) => service.setStatus(principal, input));
}
