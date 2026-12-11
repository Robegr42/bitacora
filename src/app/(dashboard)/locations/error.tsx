"use client";

import { Button } from "@/components/ui/button";

export default function LocationsError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">
        No se pudieron cargar las ubicaciones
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
