"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { LocationError } from "./errors";
import { locationsService } from "./service";

async function execute<T>(
  work: (
    service: ReturnType<typeof locationsService>,
    principal: Principal,
  ) => Promise<T>,
  fallback: string,
) {
  try {
    const principal = await requireActionPrincipal();
    const data = await work(locationsService(getDatabase()), principal);
    return { success: true as const, data };
  } catch (error) {
    if (error instanceof AccessError || error instanceof LocationError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "location_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return { success: false as const, message: fallback };
  }
}

async function save(
  work: (
    service: ReturnType<typeof locationsService>,
    principal: Principal,
  ) => Promise<{ id: string }>,
) {
  const result = await execute(
    work,
    "No se pudo guardar la ubicación. Inténtalo de nuevo.",
  );
  if (result.success) {
    revalidatePath("/locations");
    revalidatePath(`/locations/${result.data.id}`);
  }
  return result;
}

export async function createLocationAction(input: unknown) {
  return save((service, principal) => service.create(principal, input));
}

export async function updateLocationAction(input: unknown) {
  return save((service, principal) => service.update(principal, input));
}

export async function searchLocationParentsAction(input: unknown) {
  return execute(
    (service, principal) => service.searchParents(principal, input),
    "No se pudieron buscar ubicaciones. Inténtalo de nuevo.",
  );
}

export async function loadLocationBranchAction(input: unknown) {
  return execute(
    (service, principal) => service.branch(principal, input),
    "No se pudo cargar la rama. Inténtalo de nuevo.",
  );
}
