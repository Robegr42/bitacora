"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PersonPicker } from "@/modules/people/components/person-picker";
import { SupplierPicker } from "@/modules/suppliers/components/supplier-picker";
import type { PersonOption } from "@/modules/people/repository";
import type { SupplierOption } from "@/modules/suppliers/repository";
import { createAssetAction } from "../actions";
import { createAssetSchema, assetTextFields } from "../schemas";
import type { CreatedAsset, AssetCatalogOption } from "../repository";
import { AssetCatalogPicker } from "./asset-catalog-picker";
export function AssetForm(props: {
  canSelectPerson: boolean;
  canSelectSupplier: boolean;
}) {
  const [generation, setGeneration] = useState(0);
  return (
    <DraftForm
      key={generation}
      {...props}
      onNew={() => setGeneration((value) => value + 1)}
    />
  );
}
function DraftForm({
  canSelectPerson,
  canSelectSupplier,
  onNew,
}: {
  canSelectPerson: boolean;
  canSelectSupplier: boolean;
  onNew: () => void;
}) {
  const [category, setCategory] = useState<AssetCatalogOption | null>(null),
    [location, setLocation] = useState<AssetCatalogOption | null>(null);
  const [person, setPerson] = useState<PersonOption | null>(null),
    [supplier, setSupplier] = useState<SupplierOption | null>(null);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState<CreatedAsset>();
  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof createAssetSchema>>({
    resolver: zodResolver(createAssetSchema),
    defaultValues: {
      name: "",
      description: "",
      categoryId: "",
      locationId: "",
      responsiblePersonId: null,
      supplierId: null,
      serialNumber: "",
      manufacturer: "",
      model: "",
      invoiceNumber: "",
      purchaseDate: "",
      warrantyUntil: "",
      purchasePrice: "",
      currency: "",
    },
  });
  const submit = handleSubmit(async (values) => {
    setMessage("");
    try {
      const result = await createAssetAction(values);
      if (result.success) setSaved(result.asset);
      else setMessage(result.message);
    } catch {
      setMessage(
        "No se pudo confirmar el guardado. Comprueba el resultado antes de volver a enviarlo.",
      );
    }
  });
  if (saved) {
    const details = [
      ["Identificador del borrador", saved.id],
      ["Nombre", saved.name],
      ["Estado", "Borrador"],
      [
        "Número de inventario",
        saved.inventoryNumber ?? "Pendiente de numeración",
      ],
      ["Categoría", `${saved.category.name} (${saved.category.code})`],
      [
        "Ubicación propuesta",
        `${saved.location.site.name} / ${saved.location.name} (${saved.location.code})`,
      ],
      [
        "Responsable propuesto",
        saved.responsiblePerson
          ? `${saved.responsiblePerson.firstName} ${saved.responsiblePerson.lastName}`
          : "Sin responsable",
      ],
      ["Proveedor", saved.supplier?.name ?? "Sin proveedor"],
      ["Descripción", saved.description ?? "—"],
      ["Número de serie", saved.serialNumber ?? "—"],
      ["Fabricante", saved.manufacturer ?? "—"],
      ["Modelo", saved.model ?? "—"],
      ["Número de factura", saved.invoiceNumber ?? "—"],
      ["Fecha de compra", saved.purchaseDate ?? "—"],
      [
        "Importe de compra",
        saved.purchasePrice ? `${saved.purchasePrice} ${saved.currency}` : "—",
      ],
      ["Garantía hasta", saved.warrantyUntil ?? "—"],
    ];
    return (
      <section className="space-y-5 rounded-xl border bg-card p-6">
        <h2 role="status" className="text-xl font-semibold">
          Borrador guardado
        </h2>
        <p className="text-sm text-muted-foreground">
          El activo está en preparación. Guardar el borrador no ejecuta un alta
          ni una asignación.
        </p>
        <dl className="grid gap-4 sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="mt-1 text-sm break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <Button onClick={onNew}>Crear otro borrador</Button>
      </section>
    );
  }
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={isSubmitting}
      className="max-w-3xl"
    >
      <fieldset disabled={isSubmitting} className="space-y-6">
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">Datos del activo</h2>
          {assetTextFields.map(({ name, label, required, maxLength }) => (
            <div key={name} className="space-y-2">
              <label
                htmlFor={`asset-${name}`}
                className="block text-sm font-medium"
              >
                {label}
                {required ? " (obligatorio)" : " (opcional)"}
              </label>
              <Input
                id={`asset-${name}`}
                required={required}
                maxLength={maxLength}
                aria-invalid={Boolean(errors[name])}
                aria-describedby={
                  errors[name] ? `asset-${name}-error` : undefined
                }
                {...register(name)}
              />
              {errors[name] && (
                <p
                  id={`asset-${name}-error`}
                  className="text-sm text-destructive"
                >
                  {errors[name].message}
                </p>
              )}
            </div>
          ))}
        </section>
        <AssetCatalogPicker
          kind="category"
          selected={category}
          onSelect={(value) => {
            setCategory(value);
            setValue("categoryId", value?.id ?? "", { shouldValidate: true });
          }}
        />
        {errors.categoryId && (
          <p role="alert" className="text-sm text-destructive">
            {errors.categoryId.message}
          </p>
        )}
        <AssetCatalogPicker
          kind="location"
          selected={location}
          onSelect={(value) => {
            setLocation(value);
            setValue("locationId", value?.id ?? "", { shouldValidate: true });
          }}
        />
        {errors.locationId && (
          <p role="alert" className="text-sm text-destructive">
            {errors.locationId.message}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Categoría y ubicación son obligatorias. La ubicación y el responsable
          son propuestas del borrador.
        </p>
        {canSelectPerson ? (
          <PersonPicker
            selected={person}
            onSelect={(value) => {
              setPerson(value);
              setValue("responsiblePersonId", value?.id ?? null);
            }}
          />
        ) : (
          <p className="text-sm">
            No tienes permiso para consultar personas. Puedes guardar sin
            responsable.
          </p>
        )}
        {canSelectSupplier ? (
          <SupplierPicker
            selected={supplier}
            onSelect={(value) => {
              setSupplier(value);
              setValue("supplierId", value?.id ?? null);
            }}
          />
        ) : (
          <p className="text-sm">
            No tienes permiso para consultar proveedores. Puedes guardar sin
            proveedor.
          </p>
        )}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">
            Compra y garantía (opcional)
          </h2>
          {(
            [
              { name: "purchaseDate", label: "Fecha de compra", type: "date" },
              { name: "warrantyUntil", label: "Garantía hasta", type: "date" },
              {
                name: "purchasePrice",
                label: "Importe de compra",
                type: "text",
              },
              { name: "currency", label: "Moneda", type: "text" },
            ] as const
          ).map(({ name, label, type }) => (
            <div key={name} className="space-y-2">
              <label
                htmlFor={`asset-${name}`}
                className="block text-sm font-medium"
              >
                {label}
              </label>
              <Input
                id={`asset-${name}`}
                type={type}
                inputMode={name === "purchasePrice" ? "decimal" : undefined}
                maxLength={
                  name === "purchasePrice"
                    ? 20
                    : name === "currency"
                      ? 3
                      : undefined
                }
                aria-invalid={Boolean(errors[name])}
                aria-describedby={
                  errors[name] ? `asset-${name}-error` : undefined
                }
                {...register(name)}
              />
              {errors[name] && (
                <p
                  id={`asset-${name}-error`}
                  className="text-sm text-destructive"
                >
                  {errors[name].message}
                </p>
              )}
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            Indica importe y moneda juntos. Usa punto decimal y hasta cuatro
            decimales; moneda de tres letras mayúsculas, por ejemplo EUR.
          </p>
        </section>
        {message && (
          <p
            role="alert"
            className="rounded-lg border p-3 text-sm text-destructive"
          >
            {message}
          </p>
        )}
        <Button type="submit" className="min-h-11">
          {isSubmitting ? "Guardando…" : "Guardar borrador"}
        </Button>
      </fieldset>
    </form>
  );
}
