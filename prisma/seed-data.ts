import type { PrismaClient } from "../src/generated/prisma/client";

export function assertDevelopmentSeed(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (
    environment.APP_ENV !== "development" ||
    environment.NODE_ENV === "production"
  ) {
    throw new Error(
      "El seed requiere APP_ENV=development; no admite producción.",
    );
  }
}

export async function seedDevelopment(database: PrismaClient): Promise<void> {
  await database.$transaction(async (tx) => {
    await tx.organization.upsert({
      where: { code: "BITACORA_DEMO" },
      update: {},
      create: { code: "BITACORA_DEMO", name: "Organización de desarrollo" },
    });
  });
}
