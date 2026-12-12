# B14 — Personas

Implementado y verificado el 2026-12-11. Sigue a [B13](B13-asset-categories.md) en el roadmap. Reutiliza el contexto de organización y RBAC de B07–B09 y completa la relación opcional prevista en [B06](B06-users.md). Referencias en [SPEC.md](../SPEC.md), secciones 2.4–2.5, 8, 10, 32–33, 48 y 54, y en [TASK.md](../TASK.md).

## Objetivo

Gestionar el directorio de personas de una organización y buscar y seleccionar una persona activa como futura responsable de un activo. La selección se podrá comprobar en el directorio. B16 incorporará la relación con `Asset` y B17 integrará el selector en el alta.

## Arquitectura y decisiones propuestas

- Crear `Person` con UUID, `organizationId`, nombre y apellidos, número de empleado, correo, teléfono, departamento y puesto opcionales según la especificación, estado, versión y timestamps UTC. Acotar consultas y cambios por organización e indexar el orden de búsqueda. El UUID identifica la ficha. La especificación deja abierta la unicidad del número de empleado, por lo que el plan propone tratarlo como referencia opcional y permitir buscarlo. Si el dato debe ser único, definir su normalización y aplicar la regla por organización en la migración.
- Añadir `User.personId` nullable mediante una FK compuesta que exija la misma organización. Las cuentas existentes conservarán el valor nulo. La relación queda disponible en el modelo y cualquier flujo para vincular cuentas deberá definir su cardinalidad y autorización. Las altas y cambios de estado de una persona son independientes de la autenticación y de las cuentas asociadas.
- Proponer `person.view` para listar, consultar y seleccionar, y `person.view` más `person.manage` para escrituras. Incorporarlos al administrador del seed y permitir delegarlos mediante B07. Las opciones del selector devuelven únicamente el ID, el nombre visible y el número de empleado si existe, para distinguir homónimos sin exponer sus datos de contacto.
- Conservar las fichas al desactivar y permitir reactivarlas. El selector admite solo personas activas de la organización. La confirmación de una selección verifica de nuevo su estado e ID en servidor. Cuando un flujo guarde una asignación, deberá volver a validar estos datos dentro de su propia transacción.

## Archivos y ejecución

1. Ampliar `prisma/schema.prisma` con `Person`, referencias e índices. Crear una migración aditiva y transaccional. Añadir los permisos propuestos a `src/modules/permissions/catalog.ts` y extender `scripts/setup-dev-users.ts` con `SELECT`, `INSERT` y `UPDATE` sobre `Person` para el rol local.
2. Crear `src/modules/people/` con esquemas Zod, repositorio, servicio y acciones. Reutilizar `authorize` para lecturas y `authorizeOrganizationMutation` para escrituras, con verificación de versión para detectar una edición obsoleta. Implementar listado paginado con búsqueda por nombre completo o número de empleado, filtro por estado, detalle y guardado. Validar entradas y normalizar campos opcionales a `null` cuando estén vacíos.
3. Crear `/people`, `/people/new` y `/people/[id]` bajo `src/app/(dashboard)/`. Integrar navegación, breadcrumbs y proxy. Añadir un selector reutilizable con búsqueda paginada de personas activas. Desde el directorio, permitir elegir una opción y confirmar la selección abriendo su ficha. Cubrir carga, vacío, error y guardado.
4. Añadir las pruebas a los scripts correspondientes en `package.json`. Documentar en `README.md` la preparación local y el flujo manual. Actualizar `TASK.md` con las verificaciones al cerrar el batch.

## Verificación

- En PostgreSQL aislado, comprobar la migración desde cero y desde el esquema anterior con usuarios existentes, los privilegios del rol local y el rechazo de vínculos `User`–`Person` entre organizaciones. Verificar que cambiar el estado de una persona deja intactas las cuentas y sus sesiones.
- Probar listados, detalle, búsqueda, selección y mutaciones con sesión ausente, permisos de lectura o gestión y dos organizaciones. Comprobar homónimos, campos opcionales, paginación, rechazo de una persona inactiva tras cargar las opciones y conflicto al guardar dos versiones de una ficha.
- En Playwright, crear y editar una persona, encontrarla por nombre o número de empleado y seleccionarla. Desactivarla, comprobar que desaparece del selector y reactivarla desde el listado de inactivas. Verificar acceso de solo lectura y denegación por ID ajeno. Ejecutar lint, tipos, formato, validación de Prisma, pruebas y build.

## Decisiones de implementación

Se adopta el número de empleado como referencia opcional no única. La relación
`User.personId` admite varias cuentas por persona en el esquema; no hay interfaz
ni acción pública para vincular cuentas en B14. El estado de una persona no
modifica el de una cuenta. Confirmar en el directorio abre la ficha; B16–B17
validarán y persistirán la asignación al activo en su propia transacción.

## Resultado

B14 completado. Verificaciones y repeticiones enfocadas registradas en
[TASK.md](../TASK.md). La migración se aplicó al entorno local y el administrador
dispone de los nuevos permisos. La asignación persistida a activos queda para
B16–B17. No se añadieron dependencias, commits ni despliegues.
