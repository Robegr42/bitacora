# B13 — Categorías de activos

Implementado y verificado para desarrollo local. Sigue a [B12](B12-location-tree-ui.md) en el roadmap y reutiliza el contexto de organización y RBAC de B07–B09. Referencias en [SPEC.md](../SPEC.md), secciones 12, 32–33, 48 y 54, y en [TASK.md](../TASK.md).

## Objetivo

Permitir consultar, crear, editar, desactivar y reactivar categorías de activos, con un padre opcional de la misma organización. Dejar el catálogo disponible para que B16 pueda referenciarlo y B22 pueda definir atributos por categoría.

## Arquitectura y decisiones

- Crear `AssetCategory` con UUID, organización, padre opcional, nombre, código, descripción opcional, estado, versión y timestamps UTC. Proponer código normalizado y único por organización, con índice para búsquedas paginadas y FK compuesta para impedir padres de otra organización.
- Admitir categorías raíz y subcategorías a cualquier profundidad. Rechazar autorreferencias, ciclos y ediciones obsoletas. Reutilizar el bloqueo de organización para validar y aplicar cambios de padre y de estado en la misma transacción. Una categoría activa requiere ascendientes activos. Desactivar conserva la ficha y exige desactivar primero sus descendientes activos.
- Proponer `category.view` para consultas y `category.view` más `category.manage` para escrituras. Añadir ambos al administrador del seed y permitir delegarlos siguiendo B07. De este modo se puede conceder acceso al catálogo independientemente del acceso a activos o a configuración general. La organización se obtiene de la sesión y se aplica a cada consulta y modificación.

## Archivos y ejecución

1. Ampliar `prisma/schema.prisma` con una migración transaccional. Añadir los permisos al catálogo y seed existentes. Extender `scripts/setup-dev-users.ts` con `SELECT`, `INSERT` y `UPDATE` sobre la nueva tabla.
2. Crear `src/modules/categories/` con esquemas Zod, repositorio, servicios, acciones y componentes. Implementar listado con búsqueda y paginación en servidor, detalle, alta, edición y cambio de estado. Ofrecer un selector paginado de padres válidos, con nombre y código.
3. Crear `/categories`, `/categories/new` y `/categories/[id]` bajo `src/app/(dashboard)/`. Integrar menú, breadcrumbs y proxy. Cubrir carga, vacío, error y éxito con los patrones de centros.
4. Incluir las pruebas en los scripts del proyecto y documentar en `README.md` cómo migrar, actualizar el seed, preparar privilegios locales y verificar el flujo. Registrar resultados en `TASK.md` al completar la tarea.

## Verificación

- En PostgreSQL aislado, reproducir la migración y el seed. Verificar duplicado dentro de la misma organización, reutilización del código en otra, rechazo de padres ajenos, ciclos directos e indirectos, escrituras concurrentes y conservación de categorías inactivas. Comprobar que el rol local restringido puede operar con los privilegios previstos.
- Probar consultas y mutaciones con permisos de lectura y gestión, sesión ausente y cuentas de otra organización. En Playwright, crear una raíz y una subcategoría, editar, buscar, desactivar y comprobar acceso de solo lectura.
- Ejecutar lint, tipos, formato, validación de Prisma, pruebas unitarias e integración y build antes de Playwright.
