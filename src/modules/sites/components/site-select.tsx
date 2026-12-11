import { useId } from "react";
import type { SiteOption } from "../repository";

export function SiteSelect({
  options,
  name,
  label = "Centro",
  defaultValue = "",
}: {
  options: readonly SiteOption[];
  name: string;
  label?: string;
  defaultValue?: string;
}) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        name={name}
        required
        defaultValue={defaultValue}
        disabled={options.length === 0}
        className="h-11 w-full min-w-0 rounded-lg border bg-background px-3"
      >
        <option value="" disabled>
          {options.length > 0
            ? "Selecciona un centro"
            : "No hay centros activos"}
        </option>
        {options.map((site) => (
          <option key={site.id} value={site.id}>
            {site.name} ({site.code})
          </option>
        ))}
      </select>
    </div>
  );
}
