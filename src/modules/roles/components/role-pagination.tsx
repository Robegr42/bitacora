import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RoleSearch({ path, query }: { path: string; query: string }) {
  return (
    <form action={path} className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 max-w-sm flex-1 basis-40 gap-1 text-sm">
        Buscar rol
        <Input name="roleQuery" defaultValue={query} maxLength={80} />
      </label>
      <Button type="submit" variant="outline" className="min-h-10">
        Buscar
      </Button>
    </form>
  );
}

export function RolePagination({
  path,
  query,
  page,
  totalPages,
}: {
  path: string;
  query: string;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1 && page <= 1) return null;
  function href(rolePage: number) {
    return `${path}?${new URLSearchParams({ roleQuery: query, rolePage: String(rolePage) })}`;
  }
  return (
    <nav
      aria-label="Paginación de roles"
      className="flex flex-wrap items-center gap-4 text-sm"
    >
      {page > 1 && (
        <Link
          href={href(Math.max(1, Math.min(totalPages, page - 1)))}
          className="text-primary underline"
        >
          Anterior
        </Link>
      )}
      <span>Página {page}</span>
      {page < totalPages && (
        <Link href={href(page + 1)} className="text-primary underline">
          Siguiente
        </Link>
      )}
    </nav>
  );
}
