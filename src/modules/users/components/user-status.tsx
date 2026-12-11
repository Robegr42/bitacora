"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { UserDto } from "../repositories/users";
import { setUserStatusAction } from "../actions/users";

export function UserStatusControl({
  user,
  self,
}: {
  user: UserDto;
  self: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const deactivate = user.status === "ACTIVE";
  async function change() {
    setPending(true);
    setMessage("");
    try {
      const result = await setUserStatusAction({
        id: user.id,
        version: user.version,
        status: deactivate ? "INACTIVE" : "ACTIVE",
      });
      if (!result.success) {
        setMessage(result.message);
        return;
      }
      setConfirm(false);
      router.replace(`/users/${user.id}?status=1`);
      router.refresh();
    } catch {
      setMessage("No se pudo cambiar el estado. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Estado de la cuenta</h2>
      <p className="text-sm text-muted-foreground">
        {deactivate
          ? "La cuenta está activa. Desactivarla cerrará sus sesiones y conservará sus datos."
          : "La cuenta está inactiva. Al activarla tendrá que iniciar una sesión nueva."}
      </p>
      {self && (
        <p className="text-sm text-muted-foreground">
          No puedes desactivar tu propia cuenta.
        </p>
      )}
      {!confirm ? (
        <Button
          type="button"
          variant={deactivate ? "destructive" : "outline"}
          className="min-h-11"
          disabled={self && deactivate}
          onClick={() => setConfirm(true)}
        >
          {deactivate ? "Desactivar usuario" : "Activar usuario"}
        </Button>
      ) : (
        <div
          className="space-y-3 rounded-lg border bg-muted/40 p-4"
          aria-label="Confirmar cambio de estado"
        >
          <p className="text-sm">
            ¿Quieres {deactivate ? "desactivar" : "activar"} a {user.name}?
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant={deactivate ? "destructive" : "default"}
              disabled={pending}
              onClick={change}
              className="min-h-11"
            >
              {pending ? "Guardando…" : "Confirmar cambio"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirm(false)}
              className="min-h-11"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
