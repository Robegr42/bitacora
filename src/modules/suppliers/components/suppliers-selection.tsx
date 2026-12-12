"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SupplierPicker } from "./supplier-picker";
import type { SupplierOption } from "../repository";
import { selectSupplierAction } from "../actions";
export function SuppliersSelection() {
  const [selected, setSelected] = useState<SupplierOption | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  async function confirm() {
    if (!selected) return;
    setPending(true);
    setMessage("");
    try {
      const result = await selectSupplierAction(selected.id);
      if (result.success) router.push(`/suppliers/${result.supplier.id}`);
      else setMessage(result.message);
    } catch {
      setMessage("No se pudo confirmar la selección. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Selecciona un proveedor activo para abrir su ficha.
      </p>
      <SupplierPicker selected={selected} onSelect={setSelected} />
      <Button disabled={!selected || pending} onClick={() => void confirm()}>
        {pending ? "Confirmando…" : "Confirmar selección"}
      </Button>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </section>
  );
}
