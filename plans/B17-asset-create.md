# B17 — Creación de activos

Implementado y verificado el 2026-12-11. Depende de [B16](B16-asset-base-model.md) y de
los catálogos B13–B15. [B18](B18-inventory-number-generator.md) añadirá numeración;
[B19](B19-asset-list.md) añadirá el listado. Referencias: [SPEC.md](../SPEC.md),
secciones 2.2, 10, 32–36, 39, 48 y 54; [seguimiento](../TASK.md).

## Objetivo y aceptación

Crear un activo válido desde un formulario con Zod, servicio y Server Action.
Se propone guardar exclusivamente borradores DRAFT. La pantalla debe dejar claro
que guardar no da de alta operativa al activo ni ejecuta una asignación.

## Estado verificado y dependencias

Los módulos `people` y `suppliers` tienen esquemas, repositorio, servicio,
acciones y pickers con búsqueda paginada. Sus métodos de confirmación abren
fichas y no persisten asignaciones. Categorías tiene `searchParents`, orientado
a jerarquías, y ubicaciones tiene `branch` en modo selección y rutas completas.
`authorizeOrganizationMutation` bloquea la organización y vuelve a verificar
permisos en READ COMMITTED. Aún no existen permisos por ubicación en el esquema:
la autorización actual es organizacional y no debe presentarse como scope local.

## Impacto arquitectónico y propuestas

- Crear `src/modules/assets/` respetando UI → acción → servicio → repositorio.
  El servicio no depende de Next.js. La acción obtiene el principal autenticado;
  organización y actores proceden del contexto de servidor.
- Exigir `asset.view` y `asset.create` para guardar y verificar ambos en servidor.
  Los selectores consultan cada catálogo solo con sus permisos de lectura actuales:
  `category.view`, `location.view`, `person.view` y `supplier.view` cuando se usen.
  No ampliar roles por defecto sin una necesidad documentada. Si falta acceso a
  un catálogo obligatorio, explicar el bloqueo; los opcionales pueden omitirse.
- Validar nombres, longitudes, UUID, opcionales, correo si se mostrase como dato
  de catálogo, días civiles e importe/moneda según el contrato de B16. No aceptar
  `organizationId`, actores, status, publicId ni inventoryNumber desde el cliente.
  Procesar el importe como cadena decimal validada y construir Prisma.Decimal.
- En una única transacción autorizada, comprobar categoría activa, ubicación y
  su cadena de ancestros/centro activos, y persona/proveedor activos si se indican.
  Todas las entidades deben pertenecer a la organización actual. Revalidar sus
  estados dentro de esta transacción, aunque el picker las validase antes.
- Reutilizar el bloqueo organizacional compartido con los catálogos para evitar
  que una desactivación concurrente invalide la comprobación antes de insertar.
  No llamar desde la transacción a servicios públicos que abran otra transacción;
  usar validadores y consultas con el mismo `tx`.
- Guardar DRAFT con la ubicación/responsable propuestos, sin movimientos ni
  cambios posteriores de esos campos. La regla de estado se decide en servidor.
  Hasta B18, número vacío con mensaje «Pendiente de numeración»; nunca manual.
- B17 no activa activos, no implementa traslados ni historial. B30 formalizará el
  alta mediante operación y B35 su auditoría general. No afirmar que un borrador
  ya forma parte del inventario operativo ni construir un flujo paralelo de alta.

## Operaciones de archivos

- Crear en `src/modules/assets/`: `schemas.ts`, `errors.ts`, `repository.ts`,
  `service.ts`, `actions.ts` y `components/asset-form.tsx`.
- Crear adaptadores de selección donde se necesiten. Reutilizar PersonPicker y
  SupplierPicker sin cambiar su contrato. Añadir búsqueda de categorías activas
  para este uso; no reutilizar a ciegas parámetros de edición de una jerarquía.
  Revisar/adaptar `LocationTree` o `ParentPicker`: una ubicación de activo no es
  una ubicación superior de otra ficha.
- Crear `src/app/(dashboard)/assets/new/page.tsx`, loading y error, e integrar
  proxy y breadcrumbs. Añadir un acceso «Crear activo» mientras `/assets` aún
  no exista; B19 lo integrará bajo el enlace principal de Activos.
- Mostrar confirmación en la propia pantalla con los datos guardados y permitir
  iniciar otro borrador. No enlazar a una ficha `/assets/[id]` inexistente: B21
  la implementará. Mostrar el resultado persistido, no solo el formulario enviado.
- Añadir pruebas de esquemas, servicio y E2E, scripts/fixtures y privilegios locales
  de INSERT. No añadir UPDATE o DELETE de Asset sin un consumidor autorizado.
- Actualizar README y TASK. No se prevé migración adicional salvo que la revisión
  del contrato de B16 la justifique; no modificar una migración ya aplicada.

## Ejecución ordenada

1. Confirmar que B16 está aplicado y que el contrato permite borradores sin número.
2. Implementar esquemas y validaciones de relaciones con aislamiento y transacción.
3. Implementar inserción y acción con errores de dominio, logging seguro y
   correlation ID. Manejar pendiente y deshabilitar envíos repetidos en UI; no
   prometer idempotencia de red solo por deshabilitar un botón.
4. Construir formulario responsive y selectores paginados, con carga, vacío,
   errores por campo, restricciones de acceso y confirmación de guardado.
5. Ejecutar pruebas y verificaciones; preparar entorno local y documentar prueba
   manual de creación mínima, completa, inválida y sin permisos.

## Estrategia de pruebas

- Unitarias de Zod: campos obligatorios, límites, precisión y rango decimal,
  formato de moneda, opcionales, fechas imposibles y campos protegidos inyectados.
- PostgreSQL aislado: creación DRAFT mínima/completa con actores correctos,
  rollback ante cualquier referencia inválida y rechazo de IDs ajenos en todos
  los catálogos. Verificar sesión ausente, permisos insuficientes/revocados y
  falta de permisos de lectura del catálogo utilizado.
- Desactivar una opción después de cargarla y antes de guardar; debe rechazarse.
  Probar carreras con desactivación y asegurar orden consistente con el bloqueo.
  Verificar que no se guarda número temporal, activación ni un cambio operativo.
- Playwright en móvil, tableta y escritorio: completar selectores, guardar,
  comprobar confirmación persistida, crear otro borrador y mostrar errores de
  datos y acceso. No usar IDs de fixtures de otra organización como opciones.
- Ejecutar lint, tipos, formato, pruebas unitarias, diagnóstico, integración,
  build y E2E con los scripts reales. No compilar desarrollo simultáneamente con
  E2E si el filesystem vuelve a mostrar lentitud.

## Riesgos y decisiones abiertas

Se adoptó la creación DRAFT para conciliar el orden B17 → B18 → B30 sin
eludir la regla central de operaciones. Si se requiere alta operativa inmediata,
habrá que acordar una modificación del alcance antes de implementarla. La
idempotencia ante reintentos de red no se implementa en B17; los límites de
campos están definidos en Zod. No confundir número único con solicitud idempotente.
No implementar aquí operaciones, auditoría general, archivos, QR, filtros
avanzados ni una pantalla de detalle completa. B17 se completó con las decisiones y verificaciones indicadas abajo.

## Decisiones aplicadas

Se crean solo DRAFT y se devuelve una confirmación con proyección persistida.
No hay numeración, edición, activación ni enlaces a fichas futuras. Los selectores
de categoría y ubicación son específicos del alta, con búsqueda paginada y rutas
activas completas. Los pickers de personas y proveedores se reutilizan sin cambios.
La creación exige los cuatro permisos obligatorios y los de catálogos opcionales
cuando se incluyen sus IDs. No se amplían roles por defecto ni se crean scopes
por ubicación inexistentes. Los importes se validan como cadenas y se convierten
a Decimal en servidor. No se añade idempotencia de red ni reintentos automáticos;
la UI bloquea envíos pendientes y muestra el resultado antes de permitir otro.

## Resultado y verificaciones

B17 completado con módulo, formulario, ruta protegida, selectores, servicio,
acción, privilegios locales y pruebas. No se modificó el esquema de B16 ni se
añadieron migraciones o dependencias. Pasaron lint, tipos, formato, build, 20
pruebas unitarias, 5 diagnósticos y 51 de integración. Los 6 escenarios de activos
en los tres tamaños y 7 casos de autenticación/usuarios de escritorio pasaron
en Playwright. No se ejecutó toda la suite E2E.

Se comprobaron los privilegios SELECT/INSERT, sin UPDATE/DELETE, y el formulario
con la cuenta local. Se revisó la captura móvil sin desbordamiento, sin insertar
activos de prueba en desarrollo. La aplicación queda activa en el puerto 3000.
El procedimiento manual está en [README.md](../README.md#creación-de-activos-b17).
No se crearon commits, PR ni despliegues. B18 implementará numeración.
