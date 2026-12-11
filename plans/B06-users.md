# B06 — Users

Estado: implementado y verificado el 2026-12-07.

Referencias: [TASK.md](../TASK.md), [SPEC.md](../SPEC.md), secciones 2.4–2.5, 7–9, 32, 47–48, 53–54; [AGENTS.md](../AGENTS.md). Depende de [B04](B04-prisma.md) y [B05](B05-authentication.md).

## Objetivo

Permitir a un administrador autorizado listar, crear, consultar, editar y activar/desactivar usuarios de su organización. Conservar historial e identificadores al desactivar; no incluir borrado físico. Separar usuario de acceso, identidad del proveedor y futura persona responsable de activos.

## Base y dependencia de seguridad

Al comenzar B06, B04 ya aportaba `Organization` y B05 aportaba `User`, `PasswordCredential`, sesiones revocables y NextAuth 4 sobre PostgreSQL local. B06 extiende ese mismo usuario y mantiene una organización por identidad.

B06 incorpora los modelos de RBAC y los permisos `user.view` y `user.manage` para proteger el CRUD. El comando `users:setup-dev` asigna esos permisos al administrador local. Los servicios resuelven la organización desde la sesión activa y el esquema impide asignar roles de otra organización. El catálogo inicial y la asignación de roles y permisos se completan en B07. B08 amplía el servicio de permisos y B09 completa el contexto de organización.

## Impacto arquitectónico

- Modelo `User`: ID interno no secuencial, `organizationId` obligatorio con FK, nombre, email, estado y timestamps UTC; vínculo de identidad verificado según B05. Normalizar email antes de comprobar duplicados y respaldar la unicidad en PostgreSQL.
- Definir explícitamente la cardinalidad inicial de identidad y organización conforme al `User.organizationId` de SPEC. No crear membresías multiempresa ni enlazar identidades automáticamente por coincidencia de email. Si una identidad solo representa un usuario en esta etapa, respaldarlo con una restricción única.
- No crear `Person` para satisfacer un campo anticipado: añadir la relación nullable en B14, cuando exista ese modelo. Desactivar un usuario no elimina ni cambia una persona.
- `src/modules/users/` sigue UI → acciones/queries → servicios → repositorios. Los schemas Zod validan entradas en servidor; las reglas no dependen de Next.js.
- Obtener usuario activo, organización activa y permisos desde contexto autenticado; consultar y actualizar por ID más organización. Rechazar también organización desactivada y entidades ajenas. No aceptar `organizationId`, roles ni identificador del proveedor como campos editables del formulario.
- Invalidar el acceso de usuarios desactivados en cada petición protegida consultando su estado actual. No confiar en un estado `ACTIVE` antiguo dentro del token. La reactivación exige nueva autenticación o una estrategia de revocación documentada que impida revivir sesiones anteriores.
- Actualizar campos por lista explícita; traducir errores de unicidad y concurrencia a mensajes de dominio sin exponer Prisma/PostgreSQL.

## Operaciones sobre archivos

| Operación | Área prevista | Propósito |
| --- | --- | --- |
| Modificar | Modelos y nueva migración de Prisma | `User`, FK, unicidad e índices; solo fundamentos de RBAC acordados. |
| Crear/ampliar | `src/auth/` y servicio central de permisos | Contexto verificado, estado actual, organización y autorización compartida. |
| Crear | `src/modules/users/{schemas,services,repositories,queries,actions,components}/` | Casos de uso y presentación separados. |
| Crear | `src/app/(dashboard)/users/` | Lista y formulario con estados de carga, vacío, error y éxito. |
| Modificar | `src/config/navigation.ts`, sidebar y breadcrumbs | Enlace Usuarios y ruta activa según permiso, sin duplicar reglas. |
| Ajustar | Seed o comando administrativo explícito | Primer administrador local y permisos mínimos, sin secretos fijos. |
| Crear | Pruebas unitarias, PostgreSQL y E2E | Autorización, aislamiento, estado y flujo administrativo. |
| Modificar | `README.md`, `.env.example` si procede, `TASK.md` | Configuración, uso y evidencia real. |

## Pasos de ejecución

1. Verificar B04–B05 y resolver el ajuste de dependencias de autorización. Documentar la distribución de responsabilidades con B07–B09 antes de ampliar esquema.
2. Definir el vínculo de identidad y política de alta. Si B05 necesita un `User` mínimo, extenderlo mediante migración, sin crear un segundo modelo incompatible.
3. Implementar modelo, restricciones e índices, y aplicar migración sin pérdida de datos. Preparar fixtures de dos organizaciones y usuarios con permisos distintos en DB de pruebas.
4. Implementar contexto y permisos centrales mínimos acordados; preparar un administrador local por un procedimiento explícito, sin primer registro privilegiado ni endpoint público de bootstrap.
5. Crear servicios de listado paginado y búsqueda, detalle, alta, edición de nombre/email según proveedor y cambio de estado. Proteger cada entrada y cada consulta en servidor.
6. Para altas, distinguir creación del usuario de aplicación de creación de credenciales: elegir el mecanismo del proveedor de B05, sin contraseñas en el CRUD. No introducir invitaciones/email por defecto. Si hay una llamada al proveedor y otra a PostgreSQL, diseñar idempotencia y recuperación de fallos parciales; una transacción SQL no abarca el servicio externo.
7. Añadir tabla, formulario y confirmación de desactivación; bloquear o resolver explícitamente autodesactivación y pérdida del último administrador. Si esta última regla se implementa, protegerla también frente a solicitudes concurrentes.
8. Aplicar la verificación del estado actual a todo el panel y entradas protegidas. Documentar qué sucede con sesiones al desactivar/reactivar.
9. Completar pruebas y documentación. No marcar B06 terminado si el administrador no puede usar la gestión con autorización real.

## Estrategia de verificación y aceptación

- Vitest: validación, normalización, campos permitidos, reglas de estado y decisiones de autorización.
- PostgreSQL real: migración reproducible, unicidad, FK, paginación y actualizaciones atómicas; alta repetida y fallos parciales según proveedor. Una DB de pruebas separada, sin reset del desarrollo existente.
- Matriz de acceso: anónimo, usuario sin permisos, usuario con solo `user.view` y administrador con `user.manage`. Probar listar, buscar, detalle y cada mutación directamente, no solo botones.
- Aislamiento: alterar IDs, parámetros y formularios hacia la segunda organización no permite leer, editar, desactivar ni inferir datos privados de ella. Ningún payload concede permisos o cambia organización.
- Estado: desactivar con una sesión ya abierta impide la siguiente petición protegida; verificar reactivación y rechazo de sesiones revocadas.
- Playwright: administrador ve usuarios, crea uno válido, edita, desactiva y reactiva; usuario sin permiso no entra. Verificar estados de UI y uso móvil/teclado.
- Ejecutar lint, typecheck, formato, pruebas anteriores y nuevas, y build. Documentar pruebas no ejecutables y su causa; no declararlas aprobadas.

## Resultado y verificación

- `/users` permite consultar, buscar, filtrar y paginar usuarios. Los administradores pueden crear, editar, activar y desactivar cuentas de su organización. La desactivación preserva la cuenta, revoca sesiones en la transacción y protege al último administrador ante concurrencia.
- El alta crea la cuenta de aplicación. El comando local `auth:provision-dev-user` habilita su primera credencial por stdin. La edición del correo conserva la credencial y revoca las sesiones vigentes. La auditoría de cambios corresponde a B35.
- Se verificaron las tres migraciones en desarrollo y su reproducción en bases temporales. Pasaron lint, tipos, formato, build, validación de Prisma, 18 pruebas unitarias, 15 de integración y 13 de Playwright. Integración pasó en serie tras un timeout al crear bases temporales en paralelo. Playwright ejecutó el flujo de usuarios en móvil, tableta y escritorio. Dos repeticiones del fallo de revocación de B05 se omiten por configuración.
- La preparación del administrador y la prueba manual están en [README.md](../README.md#gestión-de-usuarios-b06).

## Fuentes técnicas

La [guía de autenticación de Next.js](https://nextjs.org/docs/app/guides/authentication) fundamenta la separación de sesión y autorización y las verificaciones junto al acceso a datos. El modelo de usuario, RBAC y aislamiento se rige por SPEC, no por los modelos de ejemplo del proveedor.
