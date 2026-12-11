"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginSchema } from "../schemas/login";

const loginError =
  "No se pudo iniciar sesión. Comprueba tus datos e inténtalo de nuevo.";

export function LoginForm({
  available,
  initialError,
}: {
  available: boolean;
  initialError: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState(initialError ? loginError : "");
  const [success, setSuccess] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const pending = isSubmitting || success;

  const submit = handleSubmit(async (credentials) => {
    setMessage("");
    try {
      const result = await signIn("credentials", {
        ...credentials,
        redirect: false,
        callbackUrl: "/dashboard",
      });
      if (!result?.ok || result.error) {
        setMessage(loginError);
        return;
      }
      setSuccess(true);
      // Ignore provider/client-supplied return URLs; B05 has one destination.
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setMessage(loginError);
    }
  });

  return (
    <form
      onSubmit={submit}
      className="space-y-5"
      noValidate
      aria-busy={pending}
    >
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Correo electrónico
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          required
          disabled={!available || pending}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            Introduce un correo electrónico válido.
          </p>
        )}
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          maxLength={256}
          required
          disabled={!available || pending}
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive">
            Introduce tu contraseña.
          </p>
        )}
      </div>
      {!available && (
        <p
          role="status"
          className="rounded-lg border bg-muted p-3 text-sm text-muted-foreground"
        >
          El inicio de sesión no está disponible en este momento. Contacta con
          la persona responsable del sistema.
        </p>
      )}
      {message && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {message}
        </p>
      )}
      <Button
        type="submit"
        className="h-11 w-full"
        disabled={!available || pending}
      >
        {success
          ? "Accediendo…"
          : isSubmitting
            ? "Comprobando…"
            : "Iniciar sesión"}
      </Button>
      {success && (
        <p role="status" className="text-sm text-primary">
          Sesión iniciada. Abriendo tu espacio…
        </p>
      )}
    </form>
  );
}
