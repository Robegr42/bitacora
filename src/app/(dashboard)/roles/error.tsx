"use client";

import { Button } from "@/components/ui/button";

export default function RolesError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">Roles no disponibles</h1>
      <p role="alert">No se pudo cargar el catálogo.</p>
      <Button onClick={reset}>Volver a intentar</Button>
    </section>
  );
}
