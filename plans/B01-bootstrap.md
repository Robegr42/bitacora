# B01 — Bootstrap

Estado: implementado y verificado el 2026-11-26. El usuario autorizó iniciar la implementación; se ejecutó B01 como primer batch independiente.

Referencias: [tarea B01](../TASK.md), [SPEC.md](../SPEC.md), secciones 3–5, 46, 48 y 54; [AGENTS.md](../AGENTS.md).

## Objetivo

Crear la base mínima de Next.js con TypeScript strict, ESLint, Prettier, configuración de entorno y README. La aplicación debe arrancar y compilar sin base de datos ni credenciales externas.

## Estado verificado y dependencias

El repositorio contiene documentación, licencia y un `.gitignore` orientado a Python. No hay `package.json`, lockfile, código ni símbolos de aplicación que preservar. Los comandos `node --version` y `npm --version` no están disponibles en la sesión inspeccionada; esto no prueba que no existan en otros entornos del usuario.

Propuesta coherente con la especificación: npm, App Router, código en `src/` y alias `@/*` hacia `src/*`. Antes de ejecutar, comprobar las versiones estables compatibles de Node.js, Next.js, React, TypeScript y ESLint. Registrar las versiones elegidas y conservar `package-lock.json`. No fijar versiones futuras desde este plan.

## Impacto arquitectónico

Establece la entrada web del monolito modular. Solo habrá una página inicial mínima y estilos básicos; el dashboard, Tailwind y shadcn/ui corresponden a B02. No crear módulos de dominio vacíos ni integrar autenticación, Prisma, storage o servicios remotos.

## Operaciones sobre archivos

| Operación | Archivos previstos | Propósito |
| --- | --- | --- |
| Crear | `package.json`, `package-lock.json` | Dependencias y scripts reproducibles. |
| Crear | `tsconfig.json`, `next-env.d.ts`, configuración Next.js si es necesaria | Strict, alias y configuración mínima compatible con la versión elegida. |
| Crear | `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore` | Lint y formato sin reglas contradictorias. |
| Crear | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` | Documento raíz en español y pantalla mínima de Bitácora. |
| Crear | `.env.example`, `README.md` | Variables ficticias, requisitos y comandos. |
| Modificar | `.gitignore` | Añadir exclusiones Node/Next.js y proteger `.env*`, permitiendo `.env.example`. |
| Actualizar al finalizar | `TASK.md` | Registrar verificación y completar B01 solo si cumple sus criterios. |

Los nombres de configuración generados pueden variar con la versión elegida; revisar el resultado antes de incorporarlo. Preservar `SPEC.md`, `AGENTS.md`, planes y licencia.

## Pasos de ejecución

1. Revisar el estado del repositorio y confirmar el entorno Node.js disponible. Si aún falta, resolver su preparación con el usuario cuando autorice ejecución; no hacerlo durante la planificación.
2. Seleccionar versiones estables compatibles y documentar el requisito de Node.js en README y `engines`. Usar una única aplicación en la raíz, sin monorepo.
3. Generar la base con herramientas oficiales, desactivando Tailwind para conservar el límite B01/B02. Si el generador rechaza la raíz por los documentos existentes, generar en una carpeta temporal y trasladar únicamente los archivos revisados, sin sobrescribir documentos.
4. Mantener TypeScript strict y configurar scripts previstos: `dev`, `build`, `start`, `lint`, `typecheck`, `format` y `format:check`. Ejecutar ESLint directamente desde `lint`, según la versión seleccionada.
5. Añadir Prettier y las exclusiones de artefactos generados. Eliminar contenido de demostración del generador y dependencias innecesarias.
6. Preparar `.env.example` con nombres de variables de la sección 46 y valores vacíos o ficticios. Las variables de DB, autenticación y storage serán reservas documentales, sin validación obligatoria durante arranque o build.
7. Ampliar `.gitignore` para `node_modules/`, `.next/`, `out/`, archivos de entorno y metadatos de compilación; conservar las exclusiones existentes salvo conflicto demostrado.
8. Escribir README con instalación reproducible, configuración local, desarrollo, verificaciones y límites de este batch. Evitar fuentes remotas obligatorias que impidan compilar sin servicios externos.
9. Ejecutar las verificaciones y registrar resultados antes de actualizar B01.

## Estrategia de verificación

- Tras crear los scripts, ejecutar `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check` y `npm run build`.
- Arrancar `npm run dev`, abrir `/` y verificar respuesta correcta y ausencia de errores en consola; detener el servidor al terminar.
- Probar `npm run start` sobre el build generado y comprobar la página inicial.
- Comprobar que `.env.example` puede versionarse y que archivos locales con secretos y artefactos están ignorados.
- No añadir pruebas unitarias que solo reflejen una página estática ni instalar Vitest/Playwright en este batch.

La aceptación exige los tres comandos indicados por SPEC: desarrollo, lint y build operativos. Durante la implementación se ejecutaron `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check` y `npm run build`, todos correctamente. `npm run dev` y `npm run start` respondieron HTTP 200. Chrome verificó idioma, título, contenido y ausencia de errores de consola y desbordamiento horizontal a 360, 768 y 1280 px. Se comprobaron las exclusiones de secretos y artefactos; `.env.example` puede versionarse. No existe suite de tests en este alcance estático.

Decisiones finales: Node.js 24.22.3 LTS, npm 11.19.1, Next.js 16.4.6 y React 19.3.0. Se conserva ESLint 9 por compatibilidad declarada de los plugins de Next.js, con su aviso de fin de soporte documentado en README. El generador se ejecutó en `/tmp`; solo se incorporaron y adaptaron archivos necesarios. `next-env.d.ts` se genera y se ignora; `next typegen` permite comprobar tipos desde una instalación limpia. Se desactiva `agentRules` para conservar las instrucciones del proyecto. El runtime de verificación se preparó temporalmente en `/tmp`; la instalación habitual de Node.js se describe en README.

## Riesgos y decisiones abiertas

- El entorno de ejecución debe ofrecer Node.js/npm compatibles. Su preparación sigue pendiente y no forma parte de este encargo documental.
- El generador puede proponer defaults distintos; inspeccionarlos para evitar adelantar B02 o sustituir documentación existente.
- El `.gitignore` actual no cubre aún Next.js y secretos de todos los entornos; corregirlo antes de introducir configuración local.
- No hay migraciones ni cambios de datos en B01.

## Fuentes técnicas

La [instalación oficial de Next.js](https://nextjs.org/docs/app/getting-started/installation) describe la estructura y scripts de desarrollo; su guía indica ejecutar el linter mediante un script propio. Volver a consultar la compatibilidad al implementar.
