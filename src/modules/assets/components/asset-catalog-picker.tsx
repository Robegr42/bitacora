"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchAssetCatalogAction } from "../actions";
import type { AssetCatalogOption } from "../repository";

type SearchResult = Extract<
  Awaited<ReturnType<typeof searchAssetCatalogAction>>,
  { success: true }
>;

export function AssetCatalogPicker({
  kind,
  selected,
  onSelect,
}: {
  kind: "category" | "location";
  selected: AssetCatalogOption | null;
  onSelect: (option: AssetCatalogOption | null) => void;
}) {
  const title = kind === "category" ? "Categoría" : "Ubicación propuesta";
  const subject = kind === "category" ? "categoría" : "ubicación";
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<SearchResult>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load(q: string, page: number) {
    setLoading(true);
    setError("");
    try {
      const response = await searchAssetCatalogAction({
        kind,
        q,
        page,
      });
      if (response.success) {
        setSearch(q);
        setResult(response);
      } else {
        setError(response.message);
      }
    } catch {
      setError("No se pudo buscar opciones. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <fieldset
      className="space-y-3 rounded-lg border p-3"
      aria-busy={loading}
      disabled={loading}
    >
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm break-words" role="status">
          {selected ? selected.label : "Sin selección"}
        </p>
        {selected && (
          <Button type="button" variant="ghost" onClick={() => onSelect(null)}>
            Quitar selección
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-40 gap-2 text-sm font-medium">
          Nombre o código de la {subject}
          <Input
            value={query}
            maxLength={120}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void load(query, 1);
              }
            }}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={() => void load(query, 1)}
        >
          Buscar {subject}
        </Button>
      </div>
      {loading && (
        <p role="status" className="text-sm">
          Buscando opciones…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {result && (
        <>
          {result.options.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay opciones activas que coincidan.
            </p>
          ) : (
            <ul className="divide-y">
              {result.options.map((option) => (
                <li key={option.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto min-h-11 w-full justify-start text-left whitespace-normal break-words"
                    aria-pressed={selected?.id === option.id}
                    onClick={() => onSelect(option)}
                  >
                    {option.label}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {(result.page > 1 || result.hasNext) && (
            <nav
              aria-label="Paginación de opciones"
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              {result.page > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void load(search, result.page - 1)}
                >
                  Anterior
                </Button>
              )}
              <span>Página {result.page}</span>
              {result.hasNext && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void load(search, result.page + 1)}
                >
                  Siguiente
                </Button>
              )}
            </nav>
          )}
        </>
      )}
    </fieldset>
  );
}
