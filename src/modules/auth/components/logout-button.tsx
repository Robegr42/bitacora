"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function logout() {
    setPending(true);
    setFailed(false);
    try {
      const result = await signOut({ redirect: false, callbackUrl: "/login" });
      if (!result?.url) throw new Error("Logout unavailable");
      router.replace("/login");
      router.refresh();
    } catch {
      setFailed(true);
      setPending(false);
    }
  }
  return (
    <div className="flex max-w-full flex-col items-end gap-2">
      <Button
        type="button"
        variant="outline"
        className="min-h-10"
        onClick={logout}
        disabled={pending}
      >
        {pending ? "Cerrando sesión…" : "Cerrar sesión"}
      </Button>
      {failed && (
        <p
          role="alert"
          className="max-w-64 text-right text-xs text-destructive"
        >
          No se pudo cerrar la sesión. Inténtalo de nuevo.
        </p>
      )}
    </div>
  );
}
