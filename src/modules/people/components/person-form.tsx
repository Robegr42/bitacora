"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createPersonAction, updatePersonAction } from "../actions";
import type { PersonDetails } from "../repository";
import {
  createPersonSchema,
  personStatusSchema,
  personFields,
} from "../schemas";

const formSchema = createPersonSchema.extend({
  status: personStatusSchema,
});
const fields = personFields;

export function PersonForm({ person }: { person?: PersonDetails }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: person?.firstName ?? "",
      lastName: person?.lastName ?? "",
      employeeNumber: person?.employeeNumber ?? "",
      email: person?.email ?? "",
      phone: person?.phone ?? "",
      department: person?.department ?? "",
      position: person?.position ?? "",
      status: person?.status ?? "ACTIVE",
    },
  });

  const submit = handleSubmit(async ({ status, ...values }) => {
    setMessage("");
    try {
      const result = person
        ? await updatePersonAction({
            ...values,
            id: person.id,
            version: person.version,
            status,
          })
        : await createPersonAction(values);
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      router.replace(
        `/people/${result.person.id}?${person ? "saved" : "created"}=1`,
      );
      router.refresh();
    } catch {
      setMessage("No se pudo guardar la persona. Inténtalo de nuevo.");
    }
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={isSubmitting}
      className="max-w-xl"
    >
      <fieldset disabled={isSubmitting} className="space-y-5">
        {fields.map(({ name, label, required, maxLength }) => (
          <div key={name} className="space-y-2">
            <label
              htmlFor={`person-${name}`}
              className="block text-sm font-medium"
            >
              {label}
            </label>
            <Input
              id={`person-${name}`}
              type={
                name === "email" ? "email" : name === "phone" ? "tel" : "text"
              }
              required={required}
              maxLength={maxLength}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={
                errors[name] ? `person-${name}-error` : undefined
              }
              {...register(name)}
            />
            {errors[name] && (
              <p
                id={`person-${name}-error`}
                className="text-sm text-destructive"
              >
                {errors[name].message}
              </p>
            )}
          </div>
        ))}
        {person && (
          <div className="space-y-2">
            <label
              htmlFor="person-status"
              className="block text-sm font-medium"
            >
              Estado
            </label>
            <select
              id="person-status"
              className="h-11 rounded-lg border bg-background px-3"
              {...register("status")}
            >
              <option value="ACTIVE">Activa</option>
              <option value="INACTIVE">Inactiva</option>
            </select>
          </div>
        )}
        {message && (
          <p
            role="alert"
            className="rounded-lg border p-3 text-sm text-destructive"
          >
            {message}
          </p>
        )}
        <Button type="submit" className="min-h-11">
          {isSubmitting
            ? "Guardando…"
            : person
              ? "Guardar cambios"
              : "Crear persona"}
        </Button>
      </fieldset>
    </form>
  );
}
