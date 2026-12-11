"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { RoleActionState } from "../actions";

export function RoleForm({
  action,
  label,
  children,
}: {
  action: (state: RoleActionState, form: FormData) => Promise<RoleActionState>;
  label: string;
  children?: ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, { message: "" });
  return (
    <form action={submit}>
      <fieldset disabled={pending} className="flex flex-wrap items-end gap-3">
        {children}
        <Button variant="outline" type="submit" className="min-h-11">
          {pending ? "Guardando…" : label}
        </Button>
      </fieldset>
      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok ? "mt-2 text-sm" : "mt-2 text-sm text-destructive"
          }
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
