"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCategoryAction, updateCategoryAction } from "../actions";
import type { CategoryDetails, CategoryOption } from "../repository";
import { createCategorySchema, categoryStatusSchema } from "../schemas";
import { CategoryParentPicker } from "./category-parent-picker";

const formSchema = createCategorySchema.extend({
  status: categoryStatusSchema,
});
const fields = [
  { name: "name", label: "Nombre", required: true, maxLength: 120 },
  { name: "code", label: "Código", required: true, maxLength: 32 },
  {
    name: "description",
    label: "Descripción (opcional)",
    required: false,
    maxLength: 500,
  },
] as const;

export function CategoryForm({ category }: { category?: CategoryDetails }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [parent, setParent] = useState<CategoryOption | null>(
    category?.parent ?? null,
  );
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: category?.name ?? "",
      code: category?.code ?? "",
      description: category?.description ?? "",
      parentId: category?.parent?.id ?? null,
      status: category?.status ?? "ACTIVE",
    },
  });
  const status = useWatch({ control, name: "status" });

  const submit = handleSubmit(async ({ status, ...values }) => {
    setMessage("");
    try {
      const result = category
        ? await updateCategoryAction({
            ...values,
            id: category.id,
            version: category.version,
            status,
          })
        : await createCategoryAction(values);
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      router.replace(
        `/categories/${result.category.id}?${category ? "saved" : "created"}=1`,
      );
      router.refresh();
    } catch {
      setMessage("No se pudo guardar la categoría. Inténtalo de nuevo.");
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
              htmlFor={`category-${name}`}
              className="block text-sm font-medium"
            >
              {label}
            </label>
            <Input
              id={`category-${name}`}
              required={required}
              maxLength={maxLength}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={
                errors[name] ? `category-${name}-error` : undefined
              }
              {...register(name)}
            />
            {errors[name] && (
              <p
                id={`category-${name}-error`}
                className="text-sm text-destructive"
              >
                {errors[name].message}
              </p>
            )}
          </div>
        ))}
        {category && (
          <div className="space-y-2">
            <label
              htmlFor="category-status"
              className="block text-sm font-medium"
            >
              Estado
            </label>
            <select
              id="category-status"
              className="h-11 rounded-lg border bg-background px-3"
              {...register("status")}
            >
              <option value="ACTIVE">Activa</option>
              <option value="INACTIVE">Inactiva</option>
            </select>
          </div>
        )}
        <CategoryParentPicker
          key={status}
          categoryId={category?.id}
          status={status}
          selected={parent}
          onSelect={(parent) => {
            setParent(parent);
            setValue("parentId", parent?.id ?? null, { shouldDirty: true });
          }}
        />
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
            : category
              ? "Guardar cambios"
              : "Crear categoría"}
        </Button>
      </fieldset>
    </form>
  );
}
