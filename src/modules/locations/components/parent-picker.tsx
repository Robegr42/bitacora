"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchLocationParentsAction } from "../actions";
import type { LocationOption } from "../repository";
import { LocationTree } from "./location-tree";

function formatPath(path: LocationOption[]) {
  return path.map(({ name, code }) => `${name} (${code})`).join(" / ");
}

export function ParentPicker({
  siteId,
  locationId,
  parentPath,
  onChange,
}: {
  siteId: string;
  locationId?: string;
  parentPath: LocationOption[];
  onChange: (path: LocationOption[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    locations: (LocationOption & { path: LocationOption[] })[];
    hasNextPage: boolean;
    q: string;
    page: number;
  }>();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const parentId = parentPath.at(-1)?.id;

  function search(q: string, page: number) {
    setError("");
    startTransition(async () => {
      try {
        const response = await searchLocationParentsAction({
          siteId,
          locationId,
          q,
          page,
        });
        if (response.success) setResult({ ...response.data, q, page });
        else setError(response.message);
      } catch {
        setError("No se pudieron buscar ubicaciones. Inténtalo de nuevo.");
      }
    });
  }

  return (
    <fieldset className="min-w-0 space-y-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">Ubicación superior</legend>
      <div className="flex flex-wrap items-center gap-3">
        <p
          aria-live="polite"
          className="min-w-0 text-sm [overflow-wrap:anywhere]"
        >
          {parentId ? formatPath(parentPath) : "Raíz del centro"}
        </p>
        {parentId && (
          <Button type="button" variant="outline" onClick={() => onChange([])}>
            Dejar en la raíz
          </Button>
        )}
      </div>
      <LocationTree
        siteId={siteId}
        locationId={locationId}
        selection={{ id: parentId, onSelect: onChange }}
      />
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-40 gap-2 text-sm">
          Buscar ubicación superior
          <Input
            value={query}
            maxLength={120}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing)
                return;
              event.preventDefault();
              if (!pending) search(query, 1);
            }}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => search(query, 1)}
        >
          Buscar
        </Button>
      </div>
      {pending && (
        <p role="status" className="text-sm">
          Buscando ubicaciones…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!pending &&
        !error &&
        result &&
        (result.locations.length ? (
          <>
            <ul className="space-y-1">
              {result.locations.map((option) => (
                <li key={option.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-pressed={option.id === parentId}
                    onClick={() => onChange(option.path)}
                    className="h-auto min-h-11 max-w-full justify-start text-left whitespace-normal [overflow-wrap:anywhere]"
                  >
                    {formatPath(option.path)}
                  </Button>
                </li>
              ))}
            </ul>
            {(result.page > 1 || result.hasNextPage) && (
              <nav
                aria-label="Páginas de ubicaciones superiores"
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                {result.page > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => search(result.q, result.page - 1)}
                  >
                    Anterior
                  </Button>
                )}
                <span>Página {result.page}</span>
                {result.hasNextPage && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => search(result.q, result.page + 1)}
                  >
                    Siguiente
                  </Button>
                )}
              </nav>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No hay ubicaciones activas que coincidan.
          </p>
        ))}
    </fieldset>
  );
}
