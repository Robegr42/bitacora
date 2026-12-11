"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createUserSchema } from "../schemas/user";
import { createUserAction, updateUserAction } from "../actions/users";
import type { UserDto } from "../repositories/users";

export function UserForm({ user }: { user?: UserDto }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: user?.name ?? "", email: user?.email ?? "" },
  });
  const submit = handleSubmit(async (input) => {
    setMessage("");
    try {
      if (user) {
        const result = await updateUserAction({
          ...input,
          id: user.id,
          version: user.version,
        });
        if (!result.success) {
          setMessage(result.message);
          return;
        }
        if (result.data.reauthenticate) {
          router.replace("/login");
          router.refresh();
          return;
        }
        router.replace(`/users/${user.id}?saved=1`);
      } else {
        const result = await createUserAction(input);
        if (!result.success) {
          setMessage(result.message);
          return;
        }
        router.replace(`/users/${result.data.id}?created=1`);
      }
      router.refresh();
    } catch {
      setMessage("No se pudo guardar el usuario. Inténtalo de nuevo.");
    }
  });
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={isSubmitting}
      className="max-w-xl space-y-5"
    >
      <div className="space-y-2">
        <label htmlFor="user-name" className="block text-sm font-medium">
          Nombre
        </label>
        <Input
          id="user-name"
          autoComplete="name"
          maxLength={120}
          required
          disabled={isSubmitting}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "name-error" : undefined}
          {...register("name")}
        />
        {errors.name && (
          <p id="name-error" className="text-sm text-destructive">
            Introduce un nombre de hasta 120 caracteres.
          </p>
        )}
      </div>
      <div className="space-y-2">
        <label htmlFor="user-email" className="block text-sm font-medium">
          Correo electrónico
        </label>
        <Input
          id="user-email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          required
          disabled={isSubmitting}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "user-email-error" : "email-help"}
          {...register("email")}
        />
        {errors.email && (
          <p id="user-email-error" className="text-sm text-destructive">
            Introduce un correo electrónico válido.
          </p>
        )}
        <p id="email-help" className="text-xs leading-5 text-muted-foreground">
          {user
            ? "Al cambiar el correo se cerrarán las sesiones de esta cuenta. Su contraseña se conserva."
            : "La cuenta se crea sin contraseña. Su acceso se habilita por el procedimiento administrativo del entorno."}
        </p>
      </div>
      {message && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="min-h-11">
        {isSubmitting
          ? "Guardando…"
          : user
            ? "Guardar cambios"
            : "Crear usuario"}
      </Button>
    </form>
  );
}
