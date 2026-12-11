"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSiteAction, updateSiteAction } from "../actions";
import type { SiteDetails } from "../repository";
import { createSiteSchema, siteStatusSchema } from "../schemas";

const formSchema = createSiteSchema.extend({ status: siteStatusSchema });
const fields = [
  { name: "name", label: "Nombre", required: true, maxLength: 120 },
  { name: "code", label: "Código", required: true, maxLength: 32 },
  {
    name: "address",
    label: "Dirección (opcional)",
    required: false,
    maxLength: 300,
  },
] as const;

export function SiteForm({ site }: { site?: SiteDetails }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: site?.name ?? "",
      code: site?.code ?? "",
      address: site?.address ?? "",
      status: site?.status ?? "ACTIVE",
    },
  });

  const submit = handleSubmit(async ({ status, ...values }) => {
    setMessage("");
    try {
      const result = site
        ? await updateSiteAction({
            ...values,
            id: site.id,
            version: site.version,
            status,
          })
        : await createSiteAction(values);
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      router.replace(
        `/sites/${result.site.id}?${site ? "saved" : "created"}=1`,
      );
      router.refresh();
    } catch {
      setMessage("No se pudo guardar el centro. Inténtalo de nuevo.");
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
              htmlFor={`site-${name}`}
              className="block text-sm font-medium"
            >
              {label}
            </label>
            <Input
              id={`site-${name}`}
              required={required}
              maxLength={maxLength}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `site-${name}-error` : undefined}
              {...register(name)}
            />
            {errors[name] && (
              <p id={`site-${name}-error`} className="text-sm text-destructive">
                {errors[name].message}
              </p>
            )}
          </div>
        ))}
        {site && (
          <div className="space-y-2">
            <label htmlFor="site-status" className="block text-sm font-medium">
              Estado
            </label>
            <select
              id="site-status"
              className="h-11 rounded-lg border bg-background px-3"
              {...register("status")}
            >
              <option value="ACTIVE">Activo</option>
              <option value="INACTIVE">Inactivo</option>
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
            : site
              ? "Guardar cambios"
              : "Crear centro"}
        </Button>
      </fieldset>
    </form>
  );
}
