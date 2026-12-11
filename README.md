# Bitácora

Consulta [SPEC.md](SPEC.md) y el [seguimiento](TASK.md).

Requiere Node.js 24 y npm 11. Ejecuta npm ci y npm run dev para iniciar el proyecto.

## Estructura y decisiones de B01

- Una aplicación en la raíz, con npm y `package-lock.json` para instalaciones
  reproducibles.
- App Router en `src/app/` y alias `@/*` hacia `src/*`, siguiendo la
  [instalación oficial de Next.js](https://nextjs.org/docs/app/getting-started/installation).
- `src/app/layout.tsx` define idioma, metadatos y estilos globales;
  `src/app/page.tsx` redirige al panel desde B02.
- Las futuras funcionalidades se organizarán por dominio en `src/modules/`, según
  la especificación. Las carpetas se crearán cuando tengan implementación.
- Se conservan los valores estables de Next.js y React seleccionados por el
  generador oficial. Las versiones exactas instaladas quedan en el lockfile.
- `typecheck` ejecuta `next typegen` antes de `tsc` para funcionar también desde
  una instalación limpia, sin depender de haber arrancado el servidor.
- `next-env.d.ts` lo genera Next.js y se ignora para evitar cambios entre
  desarrollo y build. `agentRules: false` evita que `next dev` modifique el
  `AGENTS.md` propio del proyecto.
- ESLint usa configuración plana y se ejecuta por separado del build. Prettier
  conserva sin reformatear la documentación previa del proyecto, enumerada en
  `.prettierignore`.
- Se conserva ESLint 9, la versión compatible con los plugins de React,
  accesibilidad e imports de `eslint-config-next` seleccionados por el generador.
  npm avisa que esa rama está fuera de soporte; actualizar a ESLint 10 requiere
  que esos plugins declaren compatibilidad. No se fuerzan peer dependencies.
- Se usan fuentes del sistema; el build no descarga tipografías. Tailwind y
  shadcn/ui corresponden a B02.

## Estructura y decisiones de B02

- Tailwind CSS 4 con PostCSS, siguiendo su
  [guía oficial para Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs).
  Los tokens de color, espaciado y tipografía están en `src/app/globals.css`.
- shadcn/ui se inicializó con el preset Nova y primitivas Radix, siguiendo la
  [instalación para proyectos existentes](https://ui.shadcn.com/docs/installation/next).
  Solo se generaron botón, sheet y breadcrumb en `src/components/ui/`. Se adaptó
  el texto accesible al español; las utilidades pasan por `src/lib/utils.ts`.
  `shadcn` se conserva como dependencia de desarrollo por sus variantes CSS y
  para mantener los componentes con su CLI.
- `src/app/(dashboard)/layout.tsx` mantiene la estructura como componente de
  servidor. En B02 la interacción propia de cliente es el menú móvil en
  `src/components/layout/mobile-navigation.tsx`; Sheet gestiona el diálogo modal,
  Escape, foco atrapado y retorno de foco.
- `src/config/navigation.ts` define las secciones compartidas por ambas
  presentaciones. Solo `/dashboard` está disponible. Al incorporar nuevas rutas
  habrá que actualizar también los breadcrumbs y el cálculo de página activa.
- Se conserva una paleta clara con sidebar oscuro y fuentes del sistema. El
  generador proponía una fuente de Google; se retiró para mantener builds
  independientes de descargas de tipografías. No hay selector de temas.
- `.gitignore` limita la antigua exclusión Python `lib/` a `/lib/` para poder
  versionar `src/lib/`. No hay cambios de esquema ni servicios provisionados.
