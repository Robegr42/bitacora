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
