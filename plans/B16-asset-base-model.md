# B16 — Modelo base de activos

Plan pendiente de implementación. Depende de B13–B15 y prepara [B17](B17-asset-create.md),
[B18](B18-inventory-number-generator.md) y [B19](B19-asset-list.md).
Referencias: [SPEC.md](../SPEC.md), secciones 2.2, 10–11, 25, 32–36, 48 y 54;
[seguimiento](../TASK.md).

## Objetivo y aceptación

Crear `Asset` y sus relaciones con categoría, ubicación, persona responsable y
proveedor mediante una migración reproducible. Este batch no incorpora pantallas,
servicios de alta ni operaciones de negocio.

## Estado verificado y dependencias

Existen `AssetCategory`, `Location`, `Person`, `Supplier`, `User` y `Organization`,
con UUID y claves compuestas organización/ID. Todavía no existe el módulo de
activos. Los permisos `asset.view`, `asset.create` y `asset.edit` ya están en el
catálogo RBAC. PostgreSQL y Prisma están configurados; las pruebas disponen de
`tests/helpers/postgres.ts` para crear bases temporales.

## Impacto arquitectónico y propuestas

- Añadir `Asset` a Prisma con los campos de la sección 10: identificadores,
  organización, nombre, descripción, categoría, ubicación, responsable, estado,
  serie, fabricante, modelo, compra, importe, moneda, proveedor, factura, garantía,
  actores de creación/actualización y timestamps. Añadir `version` para futuras
  escrituras concurrentes; no exponer cambios operativos como edición directa.
- Usar UUID interno y `publicId` aleatorio, único y no secuencial, generado en
  servidor/DB. Tener ese identificador no concede acceso. B25–B26 resolverán URLs
  y QR; B16 no añade rutas públicas ni promete acceso anónimo.
- Aplicar FKs compuestas con `organizationId` para categoría, ubicación, responsable,
  proveedor, `createdBy` y `updatedBy`. Las relaciones obligatorias son categoría,
  ubicación y actor de creación; responsable y proveedor son opcionales. Proponer
  actor de actualización obligatorio, inicialmente igual al creador.
- Conservar referencias con `onDelete: Restrict`; el rol de aplicación no recibe
  DELETE sobre Asset. No añadir borrado lógico separado del estado por iniciativa
  propia. Definir índices por organización, fecha de creación e ID para B19 y
  claves únicas organización/ID y organización/número de inventario.
- Proponer estado inicial `DRAFT`. Incluir solamente los estados necesarios para
  estos batches; revisar los estados sugeridos de SPEC al implementar operaciones.
  No introducir transiciones, activación ni asignaciones operativas en B16–B19.
- Proponer `inventoryNumber` nullable únicamente para borradores previos a B18;
  no usar números manuales ni temporales que parezcan definitivos. La restricción
  de unicidad admite varios null en PostgreSQL. Un CHECK debe impedir un activo
  fuera de DRAFT sin número; su adaptación se revisará al ampliar estados.
- Proponer `Decimal(19,4)` para importes y CHECK de importe no negativo. No usar
  `number` de JavaScript para convertir dinero. Precio y moneda deben estar ambos
  informados o ambos vacíos; no asumir USD ni convertir divisas.
- Guardar timestamps como `Timestamptz(3)` en UTC. Proponer `Date` de PostgreSQL
  para compra y vencimiento de garantía, que representan días civiles; no convertir
  un día civil a otro por zona horaria. Documentar esa distinción.

## Operaciones de archivos

- Modificar `prisma/schema.prisma`: modelo, enum, relaciones inversas, índices y FKs.
- Añadir una migración nueva bajo `prisma/migrations/`, aditiva y transaccional,
  con CHECKs explícitos donde Prisma no los represente.
- Añadir `tests/assets/model.integration.test.ts` y enlazarlo al script real de
  integración en `package.json`.
- Actualizar `README.md`, `TASK.md` y, cuando corresponda, los privilegios locales
  en `scripts/setup-dev-users.ts`. Conceder solo lo que consuma el batch; B17
  añadirá INSERT y B18 los privilegios mínimos de numeración.

## Ejecución ordenada

1. Revisar las propuestas pendientes y fijar el contrato que usarán B17–B19.
2. Ampliar el esquema, generar y revisar SQL sin modificar migraciones existentes.
3. Generar Prisma y probar restricciones en PostgreSQL aislado.
4. Aplicar la migración aditiva en desarrollo cuando las pruebas pasen. Comprobar
   ausencia de drift y conservación de usuarios y catálogos existentes.
5. Documentar contrato, límites y verificaciones reales. No marcar el batch como
   completado solo por haber generado el archivo SQL.

## Estrategia de pruebas

- Migración desde cero, repetición sin pendientes y actualización desde B15 con
  usuarios, categorías, ubicaciones, personas y proveedores existentes.
- Insertar un borrador mínimo y uno con campos opcionales; verificar defaults,
  UUID, publicId único, persistencia, fechas y precisión decimal al reconectar.
- Intentar referencias cruzadas entre dos organizaciones para cada FK, incluidos
  los actores. Admitir null en relaciones opcionales y rechazar las obligatorias
  ausentes. Rechazar eliminación de entidades referenciadas.
- Probar números duplicados en una organización, permitir el mismo número en
  organizaciones distintas y varios borradores sin número. Rechazar importes
  negativos y pares precio/moneda incompletos.
- Ejecutar los scripts existentes: `db:generate`, `db:validate`, `lint`,
  `typecheck`, `format:check`, `test`, `test:db`, `test:integration` y `build`.
  No añadir E2E artificial para un batch que aún no tiene UI; ejecutar la suite
  existente si el cambio afecta sus fixtures o preparación.

## Riesgos y decisiones abiertas

El modelo incluye propuestas de precisión monetaria, fechas civiles, actores,
estado y nulabilidad que deben ratificarse al comenzar B16; este plan no las
convierte en decisiones ya implementadas. La nulabilidad del número es una
transición acotada a B16–B17, con cierre explícito en B18. El formato de numeración,
la moneda predeterminada, los estados finales y el acceso público siguen abiertos.
No crear `Operation` ni `AuditLog` anticipadamente; tampoco permitir altas activas
que eludan esos futuros controles. No se ha iniciado implementación.
