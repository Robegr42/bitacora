"use server";
import { requireActionPrincipal } from "../../auth/access";
import { getDatabase } from "../../db/client";
import { AccessError } from "../permissions/errors";
import { AssetError } from "./errors";
import { assetsService } from "./service";
export async function createAssetAction(input: unknown) {
  const correlationId = crypto.randomUUID();
  try {
    const principal = await requireActionPrincipal();
    const asset = await assetsService(getDatabase()).create(principal, input);
    console.info(
      JSON.stringify({
        level: "info",
        event: "asset_draft_created",
        correlationId,
        assetId: asset.id,
        actorId: principal.sub,
      }),
    );
    return { success: true as const, asset };
  } catch (error) {
    if (error instanceof AccessError || error instanceof AssetError)
      return { success: false as const, message: error.message };
    console.error(
      JSON.stringify({
        level: "error",
        event: "asset_draft_creation_failed",
        correlationId,
      }),
    );
    return {
      success: false as const,
      message:
        "No se pudo confirmar el guardado. Comprueba el resultado antes de volver a enviarlo.",
    };
  }
}
export async function searchAssetCatalogAction(input: unknown) {
  try {
    const principal = await requireActionPrincipal();
    return {
      success: true as const,
      ...(await assetsService(getDatabase()).search(principal, input)),
    };
  } catch (error) {
    return {
      success: false as const,
      message:
        error instanceof AccessError || error instanceof AssetError
          ? error.message
          : "No se pudo buscar. Inténtalo de nuevo.",
    };
  }
}
