# B15 — Proveedores

Implementado y verificado el 2026-12-11. El plan se guardó antes de iniciar la
implementación y sigue a [B14](B14-people.md).
Referencias: [SPEC.md](../SPEC.md), secciones 14, 32–33, 48 y 54.

## Objetivo

Gestionar proveedores por organización y permitir buscar y seleccionar un
proveedor activo. La confirmación en el catálogo abre su ficha; la relación
persistida con activos se incorporará en B16–B17.

## Impacto arquitectónico y decisiones

- Añadir `Supplier` con UUID, organización, nombre obligatorio y `taxId`, correo,
  teléfono y dirección opcionales. Estado ACTIVE/INACTIVE, versión de edición y
  timestamps UTC. Usar FK de organización, clave compuesta organización/ID e
  índice para ordenar y paginar por nombre e ID.
- `taxId` es una referencia opcional de hasta 64 caracteres. Conservar su formato,
  permitir duplicados y buscarlo como texto literal, sin imponer reglas fiscales
  de una jurisdicción que la especificación no define. Permitir nombres repetidos.
- Incorporar `supplier.view` y `supplier.manage` al catálogo RBAC. Todas las
  lecturas, búsquedas y selecciones requieren consulta; las escrituras requieren
  ambos permisos. Reutilizar el contexto autenticado, `authorize` y
  `authorizeOrganizationMutation`, sin aceptar organización desde el formulario.
- Crear repositorio, servicio y Server Actions independientes de React. Validar
  entradas con Zod; normalizar textos opcionales vacíos a null. Usar transacciones
  y control de versión para rechazar ediciones obsoletas.
- Conservar fichas al desactivar y permitir reactivarlas. El selector solo devuelve
  ID, nombre e identificación fiscal de proveedores activos, sin datos de contacto.
  Confirmar revalida organización y estado. El futuro servicio de activos deberá
  repetir esa validación dentro de su transacción de asignación.
- Mantener patrones visuales existentes, paginación en servidor y estados de carga,
  vacío, error y éxito. No añadir dependencias ni generalizar otros catálogos.

## Operaciones de archivos

1. Ampliar `prisma/schema.prisma` y crear una migración SQL aditiva y transaccional.
2. Crear `src/modules/suppliers/` con esquemas, errores, repositorio, servicio,
   acciones, formulario y selector reutilizable.
3. Añadir `/suppliers`, `/suppliers/new` y `/suppliers/[id]`, loading y error bajo
   `src/app/(dashboard)/`. Integrar navegación, breadcrumbs y proxy.
4. Ampliar catálogo de permisos y preparación local de privilegios PostgreSQL con
   SELECT, INSERT y UPDATE sobre Supplier; conservar la prohibición de borrado.
5. Añadir pruebas en `tests/suppliers/` y `tests/e2e/suppliers.spec.ts`, actualizar
   scripts reales y fixtures aisladas. Documentar uso en README y progreso en TASK.

## Pasos de ejecución

1. Crear el modelo y la migración, regenerar Prisma y añadir RBAC.
2. Implementar listado paginado, búsqueda literal por nombre/taxId, detalle,
   creación, edición, desactivación/reactivación y selección validada.
3. Construir pantallas y selector, reutilizando los patrones de B14.
4. Añadir pruebas y ejecutar lint, tipos, formato, validación Prisma, unitarias,
   diagnóstico DB, integración PostgreSQL y build. Ejecutar Playwright después del
   build para evitar verificar una compilación anterior.
5. Aplicar la migración no destructiva en desarrollo, actualizar los permisos del
   administrador y verificar los privilegios del rol runtime. Reiniciar la vista
   local compilada al finalizar y comprobarla en navegador sin imprimir secretos.
6. Registrar resultados reales, limitaciones y prueba manual en la documentación.

## Estrategia de pruebas

- Zod: nombre obligatorio, límites de campos, correo, espacios y entradas ajenas.
- PostgreSQL temporal: migración reproducible, organización obligatoria, lectura y
  escritura autorizadas, dos organizaciones y consultas por ID ajeno. Verificar
  ausencia de sesión y permisos en cada método protegido.
- Verificar opcionales null, nombre/taxId repetidos, búsqueda literal de %, _ y
  barra invertida, paginación del catálogo y selector, filtro de inactivos y
  rechazo de selección tras desactivar un proveedor ya cargado.
- Probar versiones obsoletas y dos escrituras concurrentes: solo una puede ganar.
- Playwright en móvil, tableta y escritorio: crear, editar, buscar, confirmar,
  desactivar, excluir del selector y reactivar. Verificar consulta sin edición,
  acceso ajeno denegado y ausencia de desbordamiento horizontal. Esperar la ficha
  antes de interactuar con su formulario y acotar localizadores al contenido.

## Riesgos y decisiones pendientes

El equipo ha mostrado un filesystem lento: ejecutar integración en serie y evitar
compilar desarrollo simultáneamente con los flujos de navegador. No modificar
límites de producción para acomodar pruebas. No se implementan activos,
operaciones, auditoría general ni reglas fiscales adicionales. Los cambios de B14
existentes se conservan y no se crean commits, PR ni despliegues.

## Resultado

B15 completado. Se implementaron modelo y migración, módulo de proveedores,
pantallas, selector, RBAC, configuración local y pruebas. Pasaron lint, tipos,
formato, generación y validación Prisma, build, 18 pruebas unitarias, 5 de
diagnóstico y 39 de integración en PostgreSQL aislado. Playwright se completó
por proyectos con 34 casos correctos y 2 omisiones previstas de autenticación.
La ejecución conjunta inicial fue interrumpida por SIGTERM; el servidor y la
base temporal identificada de esa ejecución se limpiaron antes de repetirla.

La migración y los privilegios se aplicaron en desarrollo. El directorio y el
formulario se verificaron con la cuenta local y capturas revisadas. La aplicación
compilada queda disponible en el puerto 3000. No se añadieron dependencias,
commits, PR ni despliegues. La asociación persistida a activos queda para B16–B17.
