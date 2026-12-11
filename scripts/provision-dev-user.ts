import "./load-env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databasePoolConfig, databaseUrl } from "../src/db/connection";
import { assertDevelopmentSeed } from "../prisma/seed-data";
import { emailSchema } from "../src/modules/auth/schemas/login";
import { hashPassword } from "../src/modules/auth/services/password";
import { z } from "zod";

async function main() {
  assertDevelopmentSeed();
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(
      databaseUrl("DIRECT_URL").hostname,
    )
  )
    throw new Error("Solo desarrollo local.");
  const email = emailSchema.parse(process.argv[2]);
  let value = "";
  for await (const chunk of process.stdin) {
    value += String(chunk);
    if (value.length > 1024) throw new Error("Entrada demasiado larga.");
  }
  const password = z
    .string()
    .min(12)
    .max(256)
    .parse(value.replace(/\r?\n$/, ""));
  const passwordHash = await hashPassword(password);
  const database = new PrismaClient({
    adapter: new PrismaPg(databasePoolConfig("DIRECT_URL")),
    log: [],
    errorFormat: "minimal",
  });
  try {
    await database.$transaction(async (tx) => {
      const user = await tx.user.findFirstOrThrow({
        where: {
          email,
          status: "ACTIVE",
          organization: { code: "BITACORA_DEMO", status: "ACTIVE" },
        },
      });
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${user.organizationId}, 0))`;
      const current = await tx.user.findFirstOrThrow({
        where: {
          id: user.id,
          status: "ACTIVE",
          organization: { status: "ACTIVE" },
        },
      });
      await tx.passwordCredential.create({
        data: { userId: current.id, passwordHash },
      });
      await tx.authSession.updateMany({
        where: { userId: current.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  } finally {
    await database.$disconnect();
  }
  console.log(
    "Credencial local creada. El usuario puede iniciar sesión sin permisos de gestión asignados automáticamente.",
  );
}
main().catch(() => {
  console.error(
    "No se pudo habilitar el acceso. Usa un usuario activo de BITACORA_DEMO sin credencial y una contraseña de 12 a 256 caracteres por stdin.",
  );
  process.exitCode = 1;
});
