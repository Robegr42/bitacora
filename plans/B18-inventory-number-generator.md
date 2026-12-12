# B18 — Generador de números de inventario

Plan pendiente de implementación. Depende de [B16](B16-asset-base-model.md) y
[B17](B17-asset-create.md); precede a [B19](B19-asset-list.md).
Referencias: [SPEC.md](../SPEC.md), secciones 10, 25, 32–36, 48 y 54;
[seguimiento](../TASK.md).

## Objetivo y aceptación

Cada activo recibe automáticamente un número único dentro de su organización.
No reutilizar números de activos dados de baja, archivados o eliminados. La
asignación debe ser segura con peticiones concurrentes y repetidas, e integrarse
en la creación de borradores sin activarlos.

## Estado y contrato de entrada

El código actual todavía no tiene generador ni contador. Según los planes B16–B17,
pueden existir borradores con `inventoryNumber = null` y ya debe existir una clave
única organización/número. Los permisos y los catálogos se obtienen del contexto
autenticado. No hay una pantalla de configuración de numeración.

## Impacto arquitectónico y propuestas

- Mantener número de inventario, UUID interno y publicId como identidades distintas.
  El usuario no escribe ni cambia el número; cambiar categoría o códigos de
  centros en el futuro no renumera activos existentes.
- Proponer formato inicial `ACT-000001`, configurable por organización mediante
  datos persistidos de política (prefijo y padding), sin editor de formatos en UI.
  La secuencia no se reinicia por año, categoría o centro. Es una propuesta que
  debe ratificarse; los ejemplos de SPEC con centro/categoría no son una decisión
  adoptada. Si se elige ese formato, usar los códigos vigentes solo al emitir y
  conservar el texto emitido sin recalcularlo al leer.
- Proponer un contador por organización, actualizado atómicamente bajo bloqueo,
  y un registro de asignaciones con organización, ordinal, número emitido y fecha.
  El registro es independiente de la vida del activo y conserva números aunque
  se elimine una fila por un procedimiento administrativo. No es el AuditLog de
  operaciones ni una arquitectura de event sourcing.
- El registro de asignaciones debe ser append-only desde la cuenta de aplicación,
  con unicidad organización/ordinal y organización/número. Una asignación se
  vincula como máximo a un activo; modelar la relación sin que borrar el activo
  borre la reserva. Retener el contador y las reservas sin reinicios ni DELETE
  en runtime. Separar los permisos del contador de los del registro de emisiones.
- Asignar un ordinal con una actualización atómica y generar el texto en servidor,
  validando prefijo, padding y límites. No calcular `MAX(inventoryNumber) + 1`,
  usar conteos de activos ni confiar exclusivamente en un lock de JavaScript.
- Dentro de la misma transacción que crea el activo: autorizar, validar catálogos,
  asignar ordinal, insertar reserva e insertar el activo. Un error revierte el
  conjunto. Un ordinal de una transacción revertida no se considera emitido;
  no ofrecer una garantía de numeración sin huecos.
- Una repetición para un activo ya numerado devuelve su número y no consume otra
  reserva. Dos peticiones para el mismo activo deben dar el mismo resultado.
  Para dos altas distintas, siempre números distintos. La idempotencia de la
  solicitud de creación sigue siendo un contrato separado del de numeración.

## Operaciones de archivos

- Ampliar `prisma/schema.prisma` con política/contador y registro de asignaciones,
  índices y relación con Asset. Resolver nombres finales al implementar.
- Añadir migraciones nuevas y reproducibles: primero infraestructura compatible
  con borradores existentes y después endurecimiento del contrato de Asset.
- Crear dentro de `src/modules/assets/` el generador de dominio puro y el servicio
  de numeración/repositorio transaccional. Usar enteros seguros o bigint sin
  conversiones que pierdan precisión; no serializar bigint directamente al cliente.
- Integrar numeración en el servicio de creación B17 y mostrar el número devuelto
  en su confirmación. No añadir una acción pública que acepte números manuales.
- Añadir script administrativo de backfill acotado a desarrollo y privilegios
  mínimos en `scripts/setup-dev-users.ts`. No ejecutar el backfill al abrir una
  página ni desde el arranque automático de Next.js.
- Añadir pruebas unitarias e integración, actualizar fixtures y E2E de creación,
  scripts reales, README y TASK. No añadir dependencias sin necesidad demostrada.

## Ejecución y migración de borradores

1. Ratificar formato inicial, configuración mínima y estrategia de reservas.
2. Crear infraestructura y verificar reglas de acceso. Mantener una estrategia
   uniforme de bloqueo: organización antes de contador/activo para evitar deadlocks.
3. Integrar creación y asignación idempotente por activo con restricciones DB.
4. Con las escrituras pausadas o una compatibilidad transitoria comprobada,
   numerar borradores existentes por organización, con orden estable de
   `createdAt, id`, usando el mismo servicio. El script debe admitir reanudación
   y omitir activos ya numerados; nunca recrear reservas ni reiniciar contadores.
5. Verificar que no quedan activos sin número y añadir NOT NULL y la relación
   obligatoria de reserva en una migración posterior. Si el backfill falla,
   conservar datos y documentar el punto de reanudación; no usar migrate reset.
6. Verificar alta, backfill y privilegios en desarrollo y actualizar documentación.

## Estrategia de pruebas

- Unitarias del formato: prefijo y padding válidos/ inválidos, desbordamiento,
  padding mínimo frente a números más largos y preservación del número emitido.
- PostgreSQL aislado: emitir muchas altas concurrentes dentro de una organización
  y en dos organizaciones; verificar cardinalidad, unicidad, reservas y relaciones.
- Dos asignaciones concurrentes para el mismo activo devuelven el mismo número.
  Probar rollback forzado entre contador, reserva y Asset; no quedan reservas ni
  activos parciales. Simular conflictos y reintentos solo cuando sean seguros.
- Archivar/dar de baja mediante fixtures de los estados que existan, y simular la
  eliminación administrativa únicamente en una DB temporal: el siguiente número
  no reutiliza el anterior. Verificar que runtime no borra ni modifica reservas.
- Probar formato cambiado sin renumeración, contador sin reinicios, colisiones
  rechazadas por DB y errores que no revelen mensajes internos.
- Migrar una base de B17 con borradores sin número; ejecutar backfill dos veces,
  reanudar una ejecución parcial y comprobar que el endurecimiento solo se aplica
  tras completar datos. No modificar catálogos ni actores históricos.
- Playwright: crear borrador y ver número automático, sin input editable de número.
  Ejecutar generación/validación Prisma, lint, tipos, formato, unitarias,
  diagnóstico, integración, build y E2E con los scripts existentes.

## Riesgos y decisiones abiertas

Formato, prefijo, padding, límites, esquema final de reservas y permisos mínimos
son propuestas pendientes, no configuración contratada. Una secuencia global de
PostgreSQL sería una alternativa si se acuerda abandonar la secuencia por
organización; no mezclar ambas estrategias. La reserva persistente es necesaria
si se exige resistir eliminaciones administrativas de Asset sin reutilizar números.
Los scopes futuros, editor de configuración, reinicios anuales e importaciones no
pertenecen a este batch. No se ha iniciado implementación.
