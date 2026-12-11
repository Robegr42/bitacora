"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createLocationAction, updateLocationAction } from "../actions";
import type { LocationDetails, LocationOption } from "../repository";
import {
  locationFieldsSchema,
  locationStatusSchema,
  locationTypeLabels,
} from "../schemas";
import { ParentPicker } from "./parent-picker";

const formSchema = locationFieldsSchema
  .omit({ parentId: true })
  .extend({ status: locationStatusSchema });
const fields = [
  { name: "name", label: "Nombre", maxLength: 120 },
  { name: "code", label: "Código", maxLength: 32 },
] as const;
const selectClass = "min-h-11 w-full rounded-lg border bg-background px-3";

export function LocationForm({
  siteId,
  location,
  parentPath = [],
}: {
  siteId: string;
  location?: LocationDetails;
  parentPath?: LocationOption[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [selectedParentPath, setSelectedParentPath] = useState(parentPath);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: location?.name ?? "",
      code: location?.code ?? "",
      type: location?.type ?? "OTHER",
      status: location?.status ?? "ACTIVE",
    },
  });

  const submit = handleSubmit(async ({ status, ...values }) => {
    setMessage("");
    const data = { ...values, parentId: selectedParentPath.at(-1)?.id ?? null };
    try {
      const result = location
        ? await updateLocationAction({
            ...data,
            id: location.id,
            version: location.version,
            status,
          })
        : await createLocationAction({ ...data, siteId });
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      router.replace(
        `/locations/${result.data.id}?${location ? "saved" : "created"}=1`,
      );
      if (location) router.refresh();
    } catch {
      setMessage("No se pudo guardar la ubicación. Inténtalo de nuevo.");
    }
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={isSubmitting}
      className="max-w-xl"
    >
      <fieldset disabled={isSubmitting} className="min-w-0 space-y-5">
        {fields.map(({ name, label, maxLength }) => (
          <div key={name} className="grid gap-2 text-sm font-medium">
            <label htmlFor={`location-${name}`}>{label}</label>
            <Input
              id={`location-${name}`}
              required
              maxLength={maxLength}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={
                errors[name] ? `location-${name}-error` : undefined
              }
              {...register(name)}
            />
            {errors[name] && (
              <span id={`location-${name}-error`} className="text-destructive">
                {errors[name].message}
              </span>
            )}
          </div>
        ))}
        <label className="grid gap-2 text-sm font-medium">
          Tipo
          <select className={selectClass} {...register("type")}>
            {Object.entries(locationTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <ParentPicker
          siteId={siteId}
          locationId={location?.id}
          parentPath={selectedParentPath}
          onChange={setSelectedParentPath}
        />
        {location && (
          <label className="grid gap-2 text-sm font-medium">
            Estado
            <select className={selectClass} {...register("status")}>
              <option value="ACTIVE">Activa</option>
              <option value="INACTIVE">Inactiva</option>
            </select>
          </label>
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
            : location
              ? "Guardar cambios"
              : "Crear ubicación"}
        </Button>
      </fieldset>
    </form>
  );
}
