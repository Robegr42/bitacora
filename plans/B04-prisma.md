# B04 — Prisma

Estado: implementado y verificado el 2026-11-27. El diseño siguiente conserva el contexto del plan original; las decisiones ejecutadas se registran al final.

Referencias: [TASK.md](../TASK.md), [SPEC.md](../SPEC.md), secciones 3–9, 45–48 y 54; [AGENTS.md](../AGENTS.md). Continúa [B03](B03-postgresql.md) y prepara [B05](B05-authentication.md).

## Objetivo

Integrar Prisma con PostgreSQL local, incluir una primera migración reproducible y preparar un seed explícito e idempotente. No implementar autenticación, usuarios ni el resto del dominio.

## Base al iniciar B04 y dependencias

B01–B03 constan completados. Existen Next.js 16.4.6, React 19.3.0, TypeScript strict, Node.js 24, npm y lockfile. B03 aporta PostgreSQL 17 en Docker, `DATABASE_URL`, `DIRECT_URL`, diagnóstico y cinco pruebas con Node.js. No hay Prisma ni modelos. El acceso al socket Docker requiere intervención del usuario en este equipo; una vez iniciado el contenedor, las conexiones Node funcionan sin sudo.

El aprovisionamiento remoto sigue diferido y no es requisito para esta fase local. No sobrescribir `.env.local`, reinicializar el volumen ni usar producción.

## Impacto arquitectónico y decisiones propuestas

- Crear una única entrada de persistencia en `src/db/`, exclusiva del servidor, reutilizable por repositorios. No importar Prisma desde componentes de cliente ni conectar durante el build.
- Usar `DATABASE_URL` en runtime y configurar explícitamente `DIRECT_URL` para administración. No suponer que Prisma interpreta esta última automáticamente. Conservar carga de `.env.local` compatible con Next.js y validación TLS de B03.
- Seleccionar al ejecutar una versión estable compatible de Prisma y alinear CLI, cliente y adaptador. Verificar sus APIs, generador, rutas y requisitos ESM antes de escribir configuración: la documentación actual distingue generaciones con comandos de migración diferentes. No fijar ahora comandos de una versión no instalada.
- Proponer `Organization` como único modelo inicial: identificador UUID, nombre, código único, estado y timestamps UTC. Permite una migración útil y evita tablas técnicas ficticias. **Esto adelanta la base persistida de B09**; no su gestión ni selección de organización. Acordar este ajuste al iniciar B04. Si se rechaza, revisar el modelo inicial antes de generar la migración.
- Seed de desarrollo: una organización de ejemplo identificada por código estable; repetirlo no duplica ni sobrescribe datos editados. No crear administradores, roles, categorías o ubicaciones todavía.
- Reutilizar `pg` mediante el adaptador si lo exige la versión elegida; mover a dependencias de runtime lo que utilice la aplicación. El diagnóstico B03 sigue siendo una herramienta, no otro repositorio.

## Operaciones sobre archivos

| Operación | Archivo o área prevista | Propósito |
| --- | --- | --- |
| Modificar | `package.json`, `package-lock.json` | Paquetes compatibles y scripts reales de generación, migración, seed y pruebas. |
| Crear | `prisma.config.ts`, `prisma/` | Configuración, modelo inicial e historial de migraciones según versión seleccionada. |
| Crear | `prisma/seed.ts` o equivalente | Seed explícito de desarrollo y cierre de conexiones. |
| Crear | `src/db/client.ts` y configuración compartida necesaria | Cliente de servidor y gestión del ciclo de vida. |
| Ajustar | `.gitignore`, configuración de tipos/lint si procede | Tratar el cliente generado según generador sin excluir migraciones. |
| Crear | Pruebas de integración focalizadas | Migración reproducible, restricciones y seed idempotente. |
| Modificar | `README.md`, `.env.example`, `TASK.md` | Preparación, scripts, variables y evidencia al finalizar. |

Los nombres bajo `prisma/` son previsiones; confirmar los exigidos por la versión estable elegida. No cambiar el stack para ajustarse a ejemplos de otra versión.

## Pasos de ejecución

1. Revisar cambios existentes, comprobar scripts de B03 y confirmar el modelo inicial propuesto y la versión estable compatible.
2. Instalar únicamente CLI, cliente, adaptador y herramientas indispensables. Conservar npm y el lockfile.
3. Configurar entorno y cliente sin acceso a DB durante importaciones que se evalúan en build. Reutilizar cliente en desarrollo sin multiplicar conexiones por recarga.
4. Definir el modelo mínimo, restricciones y timestamps; generar la primera migración y revisar su contenido antes de aplicarla al desarrollo autorizado.
5. Verificar la migración en una base de prueba vacía separada, nunca reseteando `bitacora_dev`. Si la herramienta necesita shadow DB, configurarla también separada.
6. Añadir seed idempotente con guardas de entorno, ejecutado mediante un comando explícito; cerrar cliente y pool en éxito y error.
7. Registrar scripts existentes después de crearlos y documentar ejecución desde un checkout limpio. No ejecutar migraciones ni seed automáticamente al arrancar páginas.
8. Ejecutar verificaciones, documentar versiones y decisiones finales y actualizar el seguimiento solo con evidencia.

## Estrategia de verificación y aceptación

- Generar el cliente y validar el esquema/configuración con los comandos reales de la versión instalada. El objetivo de SPEC es que `prisma generate` funcione; si la versión estable cambia ese contrato, explicar y acordar la equivalencia antes de elegirla.
- Aplicar el historial a una DB vacía de prueba; repetir la aplicación sin cambios pendientes ni pérdida de datos.
- Ejecutar seed dos veces, comprobar una sola organización de ejemplo y conservación de cambios legítimos.
- Comprobar con PostgreSQL real UUID, código único y persistencia; no sustituirlo por SQLite o mocks.
- Mantener pasando `test:db`, lint, typecheck, formato y build. Verificar que build no necesita una DB accesible ni credenciales reales.
- Revisar que no haya secretos, que el código generado pueda reconstruirse desde instalación limpia y que las migraciones estén incluidas.

## Riesgos identificados en la planificación

La elección del modelo inicial y la versión de Prisma eran decisiones de entrada. No se anticipa B09 completo. El usuario de PostgreSQL de B03 es administrador local; la separación entre runtime y migraciones debe quedar documentada sin habilitar recursos de producción.

## Decisiones ejecutadas

- Prisma CLI, cliente y adaptador PostgreSQL fijados a **7.10.1**. ORM 8 sigue siendo release candidate según su documentación oficial; se conserva la rama estable 7 y sus comandos `generate`, `migrate deploy` y `db seed`.
- Único modelo `Organization`, según la propuesta del plan y el encargo de continuarlo. Se comunicó el adelanto mínimo de B09 antes de modificar el esquema. No hay gestión de organizaciones, usuarios ni autenticación. UUID generado por PostgreSQL, código único, estados `ACTIVE`/`INACTIVE` y `timestamptz(3)`.
- SQL inicial generado con `migrate diff --from-empty --to-schema`, revisado y envuelto en una transacción. Historial aplicado con `migrate deploy`; no se necesita shadow DB ni se usa `migrate reset` o `db push`.
- Cliente de servidor en `src/db/client.ts`, diferido y reutilizado globalmente; el adaptador gestiona su pool. `src/db/connection.ts` comparte validación TLS con B03. `pg` es dependencia de runtime, sin otra capa de repositorios.
- `DATABASE_URL` se reserva al runtime; `DIRECT_URL` es explícita para CLI y seed, sin fallback. `.env.local` se conserva. La separación de cuentas PostgreSQL se difiere hasta conectar flujos con datos reales: las credenciales del administrador del contenedor local no se sustituyen en este batch. Debe provisionarse un rol restringido antes de ese uso o de cualquier despliegue; no se presenta como seguridad ya implementada.
- Seed explícito, exclusivo de desarrollo, con `upsert` sin actualizaciones sobre el código `BITACORA_DEMO`. Sin administradores ni otros datos seed de batches posteriores.
- Cliente generado ignorado y reconstruido por `npm ci` mediante `postinstall`. Generación y build sin credenciales. Vitest añade comprobaciones de configuración e integración; se conserva el runner Node de B03.
- Paquete declarado ESM para los módulos TypeScript del cliente y los scripts compartidos con Node.js 24.
- Override limitado a `@prisma/config` → `effect` **3.22.5**, misma versión mayor, para corregir el aviso ReDoS de la dependencia transitiva original. La instalación y CLI se verifican con este parche.

## Verificación de ejecución

La integración usa una DB `bitacora_test_<uuid>` nueva por ejecución y elimina únicamente esa DB al terminar. Verifica migración aplicada dos veces, UUID, unicidad, timestamps con zona horaria, persistencia tras reconectar y seed que conserva datos editados. Exige desarrollo y conexión local; no altera tablas de `bitacora_dev`.

La migración inicial se aplicó también a desarrollo, seguida de `migrate status` y ejecuciones repetidas correctas del seed. Verificados `npm ci` y build con URLs vacías, generación sin credenciales, validación de esquema, importación del cliente sin credenciales, lint, typecheck, formato, cuatro pruebas Vitest de configuración, cinco pruebas Node de B03 e integración con PostgreSQL real. `npm audit` informa cero vulnerabilidades. Git ignora `.env.local` y el cliente generado; las migraciones quedan disponibles para versionado. No hay cambios de UI que requieran nuevos flujos de navegador.

## Fuentes técnicas

Consultar la [documentación oficial de Prisma](https://www.prisma.io/docs/orm) correspondiente a la versión elegida. La [guía actual de aplicación de migraciones](https://www.prisma.io/docs/orm/migrations/applying-a-migration) documenta cambios respecto a ORM 7; el [seed de ORM 7](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding) describe ejecución explícita y adaptadores de esa generación. No mezclar ambas configuraciones.
