"use client";
import { Button } from "@/components/ui/button";
export default function NewAssetError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-4 rounded-xl border p-6">
      <h1 className="text-2xl font-semibold">
        No se pudo cargar el formulario
      </h1>
      <p role="alert">Inténtalo de nuevo en unos momentos.</p>
      <Button onClick={reset}>Reintentar</Button>
    </section>
  );
}
