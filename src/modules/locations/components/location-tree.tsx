"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadLocationBranchAction } from "../actions";
import type { LocationOption, LocationTreeNode } from "../repository";

type TreeProps = {
  siteId: string;
  locationId?: string;
  selection?: { id?: string; onSelect: (path: LocationOption[]) => void };
};

export function LocationTree(props: TreeProps) {
  return <Branch {...props} path={[]} />;
}

function Branch({
  siteId,
  locationId,
  selection,
  node,
  path,
}: TreeProps & {
  node?: LocationTreeNode;
  path: LocationOption[];
}) {
  const branchId = useId();
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState<{
    nodes: LocationTreeNode[];
    page: number;
    hasNextPage: boolean;
  }>();
  const [failure, setFailure] = useState<{ message: string; page: number }>();
  const [pending, startTransition] = useTransition();
  const label = node ? `${node.name} (${node.code})` : "";

  function load(page: number) {
    if (pending) return;
    setFailure(undefined);
    startTransition(async () => {
      try {
        const response = await loadLocationBranchAction({
          siteId,
          locationId,
          parentId: node?.id ?? null,
          mode: selection ? "select" : "browse",
          page,
        });
        if (response.success) setResult({ ...response.data, page });
        else setFailure({ message: response.message, page });
      } catch {
        setFailure({
          message: "No se pudo cargar la rama. Inténtalo de nuevo.",
          page,
        });
      }
    });
  }

  function toggle() {
    if (!expanded && !result && !failure) load(1);
    setExpanded(!expanded);
  }

  return (
    <>
      {node ? (
        <div className="flex min-w-0 items-center gap-2 py-1">
          {node.hasChildren && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label={`${expanded ? "Contraer" : "Expandir"} ${label}`}
              aria-expanded={expanded}
              aria-controls={branchId}
              onClick={toggle}
            >
              {expanded ? (
                <ChevronDown aria-hidden="true" />
              ) : (
                <ChevronRight aria-hidden="true" />
              )}
            </Button>
          )}
          {selection ? (
            <Button
              type="button"
              variant="ghost"
              aria-pressed={selection.id === node.id}
              onClick={() => selection.onSelect(path)}
              className="h-auto min-h-11 min-w-0 justify-start text-left whitespace-normal [overflow-wrap:anywhere]"
            >
              {label}
            </Button>
          ) : (
            <Link
              href={`/locations/${node.id}`}
              className="flex min-h-11 min-w-0 items-center py-2 text-sm text-primary underline [overflow-wrap:anywhere]"
            >
              {label}
            </Link>
          )}
          {node.status === "INACTIVE" && (
            <span className="text-xs text-muted-foreground">Inactiva</span>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          aria-expanded={expanded}
          aria-controls={branchId}
          onClick={toggle}
        >
          {expanded ? "Ocultar jerarquía" : "Explorar jerarquía"}
        </Button>
      )}
      <div
        id={branchId}
        hidden={!expanded}
        aria-busy={pending}
        className={
          path.length > 0 && path.length <= 3
            ? "ml-3 border-l pl-2 sm:ml-5"
            : undefined
        }
      >
        {pending && (
          <p role="status" className="py-2 text-sm">
            Cargando ubicaciones…
          </p>
        )}
        {failure && (
          <div className="flex flex-wrap items-center gap-2 py-2">
            <p role="alert" className="text-sm text-destructive">
              {failure.message}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => load(failure.page)}
            >
              Reintentar
            </Button>
          </div>
        )}
        {result && (
          <>
            {result.nodes.length ? (
              <ul className="min-w-0 list-none space-y-1">
                {result.nodes.map((child) => (
                  <li key={child.id}>
                    <Branch
                      siteId={siteId}
                      locationId={locationId}
                      selection={selection}
                      node={child}
                      path={[
                        ...path,
                        { id: child.id, name: child.name, code: child.code },
                      ]}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">
                Esta rama no tiene ubicaciones para mostrar.
              </p>
            )}
            {(result.page > 1 || result.hasNextPage) && (
              <nav
                aria-label={
                  node ? `Páginas de ${label}` : "Páginas de ubicaciones raíz"
                }
                className="flex flex-wrap items-center gap-2 py-2 text-sm"
              >
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || result.page === 1}
                  onClick={() => load(result.page - 1)}
                >
                  Anterior
                </Button>
                <span aria-live="polite">Página {result.page}</span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || !result.hasNextPage}
                  onClick={() => load(result.page + 1)}
                >
                  Siguiente
                </Button>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  );
}
