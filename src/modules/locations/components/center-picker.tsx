import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteSelect } from "../../sites/components/site-select";
import type { sitesService } from "../../sites/service";

export function CenterPicker({
  result,
  destination,
}: {
  result: Awaited<ReturnType<ReturnType<typeof sitesService>["list"]>>;
  destination: "/locations" | "/locations/new";
}) {
  const creating = destination === "/locations/new";
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  function pageLink(pageNumber: number) {
    return `${destination}?${new URLSearchParams({ centers: "1", centerQuery: result.q, centerPage: String(pageNumber) })}`;
  }
  return (
    <section
      className="max-w-xl space-y-4 rounded-xl border bg-card p-4"
      aria-label="Elegir centro"
    >
      <form action={destination} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="centers" value="1" />
        <label className="grid min-w-0 flex-1 basis-40 gap-2 text-sm font-medium">
          Buscar centro por nombre o código
          <Input name="centerQuery" maxLength={120} defaultValue={result.q} />
        </label>
        <Button type="submit" variant="outline" className="min-h-11">
          Buscar centro
        </Button>
      </form>
      {result.sites.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay centros {creating ? "activos " : ""}que coincidan.
        </p>
      ) : (
        <form
          action={destination}
          className="grid min-w-0 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <SiteSelect options={result.sites} name="siteId" />
          <Button type="submit" className="min-h-11">
            {creating ? "Continuar" : "Filtrar por centro"}
          </Button>
        </form>
      )}
      {(result.page > 1 || result.page < lastPage) && (
        <nav
          aria-label="Paginación de centros"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          {result.page > 1 && (
            <Link
              href={pageLink(Math.min(lastPage, result.page - 1))}
              className="text-primary underline"
            >
              Anterior
            </Link>
          )}
          <span>
            Página {result.page} de {lastPage}
          </span>
          {result.page < lastPage && (
            <Link
              href={pageLink(result.page + 1)}
              className="text-primary underline"
            >
              Siguiente
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
