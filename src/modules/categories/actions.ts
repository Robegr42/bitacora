"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { CategoryError } from "./errors";
import { categoriesService } from "./service";

async function execute(
  work: (
    service: ReturnType<typeof categoriesService>,
    principal: Principal,
  ) => Promise<{ id: string }>,
) {
  try {
    const principal = await requireActionPrincipal();
    const category = await work(categoriesService(getDatabase()), principal);
    revalidatePath("/categories");
    revalidatePath(`/categories/${category.id}`);
    return { success: true as const, category };
  } catch (error) {
    if (error instanceof AccessError || error instanceof CategoryError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "category_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return {
      success: false as const,
      message: "No se pudo guardar la categoría. Inténtalo de nuevo.",
    };
  }
}

export async function createCategoryAction(input: unknown) {
  return execute((service, principal) => service.create(principal, input));
}

export async function updateCategoryAction(input: unknown) {
  return execute((service, principal) => service.update(principal, input));
}

export async function searchCategoryParentsAction(input: unknown) {
  try {
    const principal = await requireActionPrincipal();
    const result = await categoriesService(getDatabase()).searchParents(
      principal,
      input,
    );
    return { success: true as const, ...result };
  } catch (error) {
    if (error instanceof AccessError || error instanceof CategoryError)
      return { success: false as const, message: error.message };
    return {
      success: false as const,
      message: "No se pudo buscar categorías superiores. Inténtalo de nuevo.",
    };
  }
}
