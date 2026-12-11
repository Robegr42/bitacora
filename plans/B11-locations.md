# B11 — Ubicaciones

Implementado en desarrollo local el 2026-12-08. Depende del contexto de organización de B09 y de los centros de B10. Referencias en [SPEC.md](../SPEC.md), secciones 7, 9, 32–33, 36, 48 y 54, y en [TASK.md](../TASK.md).

## Objetivo

Crear y mantener ubicaciones raíz y subordinadas dentro de un centro. El batch se puede probar desde un listado paginado y formularios de alta y edición. La vista expandible y el selector jerárquico corresponden a [B12](B12-location-tree-ui.md).

## Arquitectura y decisiones propuestas

- Agregar `Location` con UUID, organización, centro, padre opcional, nombre, código, tipo, estado, versión y timestamps UTC. Tomar los tipos de la sección 7 de la especificación y admitir cualquier profundidad. Proponer códigos normalizados y únicos por centro, de modo que dos centros puedan usar el mismo código para sus espacios.
- Usar FK compuestas para asegurar que el centro pertenezca a la organización y que el padre pertenezca a la misma organización y centro. Indexar las consultas por organización, centro y padre. Conservar el centro de una ubicación tras el alta.
- Reutilizar el bloqueo transaccional de organización. Validar la cadena de ascendientes antes de guardar un cambio de padre y rechazar autorreferencias o ciclos. La versión de edición protege contra formularios obsoletos. El mismo bloqueo debe cubrir la desactivación del centro para que no compita con el alta o la reactivación de una ubicación.
- Proponer desactivación sin borrado, con una regla comprobable para el catálogo: una ubicación activa requiere centro y ascendientes activos. Rechazar desactivar un centro con ubicaciones activas o una ubicación con descendientes activos. Conservar ubicaciones inactivas para consulta y reactivación.
- Consultas con `location.view` y escrituras con `location.view` y `location.manage`, usando la organización de la sesión. El sistema vigente solo dispone de asignaciones de alcance organizacional. La asignación por subárbol sigue pendiente en B07/B08 y requiere diseño explícito de recursos y delegación. Antes de habilitarla, aplicar su filtro en servidor a centros, listados, detalles, selectores y mutaciones. Un permiso acotado a un subárbol nunca debe convertirse en un permiso general por cómo `resolveAccess` reúne los códigos.

## Archivos y ejecución

1. Ampliar `prisma/schema.prisma` y agregar una migración transaccional para `Location`. Extender `scripts/setup-dev-users.ts` con `SELECT`, `INSERT` y `UPDATE` para el rol local sobre la nueva tabla. Verificar acceso con ese rol.
2. Crear `src/modules/locations/` con esquemas Zod, repositorio acotado, servicio y acciones. Implementar listado paginado por centro, detalle, alta, edición y cambio de estado. Revisar `src/modules/sites/service.ts` y su repositorio para la comprobación de ubicaciones activas al desactivar un centro.
3. Crear `/locations`, `/locations/new` y `/locations/[id]` bajo `src/app/(dashboard)/`. Reutilizar el selector de centros activos y ofrecer un campo de padre con búsqueda paginada por centro. Integrar el menú, los breadcrumbs y el proxy. Cubrir carga, vacío, error, guardado y conflictos.
4. Añadir las pruebas a los scripts de `package.json` que enumeran archivos. Documentar migración, preparación local y prueba manual en `README.md`. Registrar la verificación en `TASK.md` tras completar el batch.

## Verificación

- En PostgreSQL aislado, aplicar las migraciones desde cero y desde B10. Comprobar FK, códigos únicos por centro, padres de otro centro u organización, autorreferencia, ciclos de varios niveles, edición obsoleta y cambio de estado. Ejecutar dos cambios de padre que juntos formarían un ciclo y una carrera entre desactivar el centro y activar una ubicación. En ambos casos debe preservarse la jerarquía.
- Verificar en servidor la matriz de acceso con dos organizaciones y cuentas sin permiso, de lectura y de gestión. Comprobar también IDs introducidos directamente en acciones y formularios.
- En Playwright, crear una raíz y un descendiente, editarlos y comprobar la denegación de acceso directo. Probar manualmente la desactivación y reactivación en el orden que exige la jerarquía.
- Ejecutar lint, tipos, formato, validación de Prisma, pruebas unitarias e integración y build antes de Playwright.

## Resultado

- Se aplicó la migración aditiva en `bitacora_dev` sobre B10 y se reprodujo desde cero con las bases aisladas de integración. Se verificaron los privilegios de consulta, inserción y actualización de `bitacora_app` sobre `Location`.
- Pasaron 15 pruebas unitarias, 5 del diagnóstico de PostgreSQL, 24 de integración en serie y 25 de Playwright con Chrome. Dos repeticiones del caso de revocación de B05 se omiten por configuración en móvil y tableta. B11 se probó en los tres tamaños.
- La preparación y la prueba manual están en [README.md](../README.md#ubicaciones-b11). La vista expandible se implementará en [B12](B12-location-tree-ui.md).
