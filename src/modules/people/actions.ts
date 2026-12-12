"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { PersonError } from "./errors";
import { peopleService } from "./service";

async function execute(
  work: (
    service: ReturnType<typeof peopleService>,
    principal: Principal,
  ) => Promise<{ id: string }>,
) {
  try {
    const principal = await requireActionPrincipal();
    const person = await work(peopleService(getDatabase()), principal);
    revalidatePath("/people");
    revalidatePath(`/people/${person.id}`);
    return { success: true as const, person };
  } catch (error) {
    if (error instanceof AccessError || error instanceof PersonError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "person_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return {
      success: false as const,
      message: "No se pudo guardar la persona. Inténtalo de nuevo.",
    };
  }
}

export async function createPersonAction(input: unknown) {
  return execute((service, principal) => service.create(principal, input));
}

export async function updatePersonAction(input: unknown) {
  return execute((service, principal) => service.update(principal, input));
}

export async function searchPeopleAction(input: unknown) {
  try {
    const principal = await requireActionPrincipal();
    return {
      success: true as const,
      ...(await peopleService(getDatabase()).search(principal, input)),
    };
  } catch (error) {
    return {
      success: false as const,
      message:
        error instanceof AccessError || error instanceof PersonError
          ? error.message
          : "No se pudo buscar personas. Inténtalo de nuevo.",
    };
  }
}
export async function selectPersonAction(id: unknown) {
  return execute((service, principal) => service.select(principal, id));
}
