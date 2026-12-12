"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PersonPicker } from "./person-picker";
import type { PersonOption } from "../repository";
import { selectPersonAction } from "../actions";
export function PeopleSelection() {
  const [selected, setSelected] = useState<PersonOption | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  async function confirm() {
    if (!selected) return;
    setPending(true);
    setMessage("");
    try {
      const result = await selectPersonAction(selected.id);
      if (result.success) router.push(`/people/${result.person.id}`);
      else setMessage(result.message);
    } catch {
      setMessage("No se pudo confirmar la selección. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="space-y-3">
      <PersonPicker selected={selected} onSelect={setSelected} />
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
