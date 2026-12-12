"use client";

import { Button } from "@/components/ui/button";

export default function SuppliersError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">
        No se pudieron cargar los proveedores
      </h1>
      <p role="alert" className="text-sm text-muted-foreground">
        Inténtalo de nuevo en unos momentos.
      </p>
      <Button onClick={reset} variant="outline">
        Reintentar
      </Button>
    </section>
  );
}
