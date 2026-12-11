import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PackageOpen } from "lucide-react";
import { currentIdentity } from "@/auth/session";
import { authConfiguration } from "@/auth/configuration";
import { LoginForm } from "@/modules/auth/components/login-form";

export const metadata: Metadata = { title: "Iniciar sesión | Bitácora" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentIdentity()) redirect("/dashboard");
  const parameters = await searchParams;
  return (
    <main
      id="contenido"
      className="flex min-h-svh items-center justify-center bg-muted/40 px-5 py-12"
    >
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <PackageOpen className="size-6" aria-hidden="true" />
          </div>
          <span className="text-2xl font-semibold tracking-tight">
            Bitácora
          </span>
        </div>
        <section
          aria-labelledby="login-title"
          className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8"
        >
          <h1
            id="login-title"
            className="text-2xl font-semibold tracking-tight"
          >
            Inicia sesión
          </h1>
          <p className="mt-2 mb-7 text-sm leading-6 text-muted-foreground">
            Accede a tu espacio de gestión y trazabilidad de activos.
          </p>
          <LoginForm
            available={authConfiguration() !== null}
            initialError={!!parameters.error}
          />
        </section>
        <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
          Acceso exclusivo para cuentas autorizadas.
        </p>
      </div>
    </main>
  );
}
