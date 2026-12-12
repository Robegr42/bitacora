"use server";

import { revalidatePath } from "next/cache";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import type { Principal } from "../auth/session-claims";
import { AccessError } from "../permissions/errors";
import { SupplierError } from "./errors";
import { suppliersService } from "./service";

async function execute(
  work: (
    service: ReturnType<typeof suppliersService>,
    principal: Principal,
  ) => Promise<{ id: string }>,
) {
  try {
    const principal = await requireActionPrincipal();
    const supplier = await work(suppliersService(getDatabase()), principal);
    revalidatePath("/suppliers");
    revalidatePath(`/suppliers/${supplier.id}`);
    return { success: true as const, supplier };
  } catch (error) {
    if (error instanceof AccessError || error instanceof SupplierError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "supplier_management_failed",
        correlationId: crypto.randomUUID(),
      }),
    );
    return {
      success: false as const,
      message: "No se pudo guardar el proveedor. Inténtalo de nuevo.",
    };
  }
}

export async function createSupplierAction(input: unknown) {
  return execute((service, principal) => service.create(principal, input));
}

export async function updateSupplierAction(input: unknown) {
  return execute((service, principal) => service.update(principal, input));
}

export async function searchSuppliersAction(input: unknown) {
  try {
    const principal = await requireActionPrincipal();
    return {
      success: true as const,
      ...(await suppliersService(getDatabase()).search(principal, input)),
    };
  } catch (error) {
    return {
      success: false as const,
      message:
        error instanceof AccessError || error instanceof SupplierError
          ? error.message
          : "No se pudo buscar proveedores. Inténtalo de nuevo.",
    };
  }
}
export async function selectSupplierAction(id: unknown) {
  return execute((service, principal) => service.select(principal, id));
}
