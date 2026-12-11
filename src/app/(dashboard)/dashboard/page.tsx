import type { Metadata } from "next";
import { requireAccess } from "@/auth/access";
import {
  ArrowLeftRight,
  ClipboardCheck,
  PackageOpen,
  ScanLine,
} from "lucide-react";

export const metadata: Metadata = { title: "Dashboard | Bitácora" };
const upcoming = [
  {
    title: "Inventario organizado",
    description:
      "Consulta los activos, sus ubicaciones y las personas responsables.",
    icon: PackageOpen,
  },
  {
    title: "Cambios con trazabilidad",
    description:
      "Sigue las solicitudes, aprobaciones y operaciones de cada activo.",
    icon: ArrowLeftRight,
  },
  {
    title: "Verificación en campo",
    description:
      "Identifica activos con QR y comprueba su ubicación durante el inventario físico.",
    icon: ScanLine,
  },
];

export default async function DashboardPage() {
  await requireAccess();
  return (
    <div className="space-y-8">
      <div>
        <p className="mb-2 text-xs font-semibold tracking-widest text-primary uppercase">
          Tu espacio de trabajo
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Vista general
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Una visión compartida de los activos y de los cambios que forman parte
          de su historia.
        </p>
      </div>
      <section
        aria-labelledby="welcome-title"
        className="overflow-hidden rounded-xl border bg-card shadow-sm"
      >
        <div className="border-b px-6 py-4 sm:px-8">
          <h2 id="welcome-title" className="text-sm font-semibold">
            Bienvenido a Bitácora
          </h2>
        </div>
        <div className="flex flex-col items-center px-6 py-12 text-center sm:px-8 sm:py-16">
          <div className="mb-6 flex size-16 items-center justify-center rounded-2xl border border-primary/15 bg-primary/5 text-primary">
            <ClipboardCheck
              className="size-8"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </div>
          <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Tu inventario, en un solo lugar
          </h3>
          <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
            Aún no hay información para mostrar. Aquí podrás consultar los
            activos y la actividad de tu organización cuando estas funciones
            estén disponibles.
          </p>
          <span className="mt-6 rounded-full border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            Estamos preparando tu espacio
          </span>
        </div>
      </section>
      <section aria-labelledby="upcoming-title">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 id="upcoming-title" className="text-sm font-semibold">
            Lo que viene
          </h2>
          <span className="text-xs text-muted-foreground">Próximamente</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {upcoming.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-xl border bg-card p-6">
              <Icon
                className="mb-4 size-5 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
