"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupplierAction, updateSupplierAction } from "../actions";
import type { SupplierDetails } from "../repository";
import {
  createSupplierSchema,
  supplierStatusSchema,
  supplierFields,
} from "../schemas";

const formSchema = createSupplierSchema.extend({
  status: supplierStatusSchema,
});
const fields = supplierFields;

export function SupplierForm({ supplier }: { supplier?: SupplierDetails }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: supplier?.name ?? "",
      taxId: supplier?.taxId ?? "",
      email: supplier?.email ?? "",
      phone: supplier?.phone ?? "",
      address: supplier?.address ?? "",
      status: supplier?.status ?? "ACTIVE",
    },
  });

  const submit = handleSubmit(async ({ status, ...values }) => {
    setMessage("");
    try {
      const result = supplier
        ? await updateSupplierAction({
            ...values,
            id: supplier.id,
            version: supplier.version,
            status,
          })
        : await createSupplierAction(values);
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      router.replace(
        `/suppliers/${result.supplier.id}?${supplier ? "saved" : "created"}=1`,
      );
      router.refresh();
    } catch {
      setMessage("No se pudo guardar el proveedor. Inténtalo de nuevo.");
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
              htmlFor={`supplier-${name}`}
              className="block text-sm font-medium"
            >
              {label}
            </label>
            <Input
              id={`supplier-${name}`}
              type={
                name === "email" ? "email" : name === "phone" ? "tel" : "text"
              }
              required={required}
              maxLength={maxLength}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={
                errors[name] ? `supplier-${name}-error` : undefined
              }
              {...register(name)}
            />
            {errors[name] && (
              <p
                id={`supplier-${name}-error`}
                className="text-sm text-destructive"
              >
                {errors[name].message}
              </p>
            )}
          </div>
        ))}
        {supplier && (
          <div className="space-y-2">
            <label
              htmlFor="supplier-status"
              className="block text-sm font-medium"
            >
              Estado
            </label>
            <select
              id="supplier-status"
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
            : supplier
              ? "Guardar cambios"
              : "Crear proveedor"}
        </Button>
      </fieldset>
    </form>
  );
}
