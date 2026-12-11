"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { SiteError } from "./errors";
import { sitesService } from "./service";

async function execute(
  work: (
    service: ReturnType<typeof sitesService>,
    principal: Principal,
  ) => Promise<{ id: string }>,
) {
  try {
    const principal = await requireActionPrincipal();
    const site = await work(sitesService(getDatabase()), principal);
    revalidatePath("/sites");
    revalidatePath(`/sites/${site.id}`);
    return { success: true as const, site };
  } catch (error) {
    if (error instanceof AccessError || error instanceof SiteError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "site_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return {
      success: false as const,
      message: "No se pudo guardar el centro. Inténtalo de nuevo.",
    };
  }
}

export async function createSiteAction(input: unknown) {
  return execute((service, principal) => service.create(principal, input));
}

export async function updateSiteAction(input: unknown) {
  return execute((service, principal) => service.update(principal, input));
}
