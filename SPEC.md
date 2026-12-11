# Fixed Assets Management System — Project Specification

> Documento base para iniciar el desarrollo con Codex.
>
> Objetivo: construir una aplicación web moderna para la gestión, trazabilidad, aprobación, auditoría e inventario físico de activos fijos de una organización, centro, negocio o edificio.

---

## 1. Visión general

El sistema permitirá gestionar activos fijos asociados a una organización, centro, edificio, planta, departamento, oficina, local u otra ubicación física.

Las capacidades principales serán:

- Alta y registro de activos.
- Generación automática de número de inventario.
- Generación de código QR por activo.
- Generación de etiquetas imprimibles.
- Gestión jerárquica de ubicaciones.
- Gestión de responsables/custodios.
- Roles y permisos.
- Operaciones sobre activos:
  - Alta/adquisición.
  - Traslado.
  - Asignación.
  - Devolución.
  - Ajuste.
  - Baja.
- Flujos configurables de aprobación.
- Separación de responsabilidades para reducir fraude.
- Trazabilidad completa de cambios y operaciones.
- Auditoría append-only.
- Adjuntos y documentos.
- Dashboard global y por ubicación.
- Inventarios físicos mediante QR.
- Reportes y exportaciones.

El sistema debe comenzar como una aplicación web y poder evolucionar posteriormente a PWA o aplicación móvil.

---

# 2. Principios de diseño

## 2.1 Monolito modular

No usar microservicios inicialmente.

La aplicación debe ser un monolito modular, dividido por dominios funcionales.

Ventajas:

- Menor complejidad operativa.
- Menos despliegues.
- Menos infraestructura.
- Transacciones más sencillas.
- Desarrollo inicial más rápido.
- Fácil extracción futura de módulos si fuese necesario.

---

## 2.2 Las operaciones sensibles no deben ser CRUD directo

Un activo no debe cambiar directamente de ubicación, estado o responsable cuando el cambio represente una operación de negocio.

Ejemplo incorrecto:

```text
Editar activo
Ubicación:
Oficina 201 -> Oficina 402
Guardar
```

Ejemplo correcto:

```text
Crear solicitud de traslado
Activo: INV-000123
Origen: Oficina 201
Destino: Oficina 402
Motivo: Cambio de departamento
```

Flujo:

```text
Solicitud
  ↓
Aprobación
  ↓
Ejecución
  ↓
Actualización del activo
  ↓
Registro de auditoría
```

Esto permite conocer:

- Quién solicitó el cambio.
- Cuándo.
- Por qué.
- Quién lo aprobó.
- Quién lo rechazó si aplica.
- Cuándo se ejecutó.
- Qué valores existían antes.
- Qué valores quedaron después.

---

## 2.3 La auditoría debe ser append-only

Los eventos de auditoría no deben modificarse ni borrarse desde la aplicación.

No permitir:

```sql
UPDATE audit_log ...
DELETE FROM audit_log ...
```

La aplicación solo debe insertar nuevos eventos.

---

## 2.4 Persona y usuario son conceptos distintos

`Person` representa una persona física que puede ser:

- Responsable de un activo.
- Custodio.
- Empleado.
- Receptor de una asignación.

`User` representa una identidad que puede iniciar sesión.

Una persona puede existir sin usuario.

Opcionalmente:

```text
User -> Person
```

---

## 2.5 Diseñar para múltiples organizaciones desde el inicio

Aunque inicialmente exista una sola empresa, las entidades principales deben estar vinculadas mediante:

```text
organizationId
```

Esto permitirá evolucionar a:

```text
Organization
├── Empresa A
├── Empresa B
└── Empresa C
```

sin rediseñar completamente la base de datos.

---

# 3. Stack tecnológico recomendado

## Lenguaje

- TypeScript.

## Aplicación web

- Next.js.
- React.

## UI

- Tailwind CSS.
- shadcn/ui.

## Formularios

- React Hook Form.

## Validación

- Zod.

## Base de datos

- PostgreSQL.

## ORM

- Prisma ORM.

Preferir versión estable.

## Hosting inicial de base de datos

Opción recomendada:

- Supabase PostgreSQL.

Alternativas:

- Neon.
- AWS RDS.
- Azure Database for PostgreSQL.
- PostgreSQL administrado equivalente.

## Storage

- Supabase Storage o almacenamiento S3-compatible.

Los archivos no deben almacenarse como blobs dentro de PostgreSQL salvo casos excepcionales.

## Autenticación

Opciones:

- Supabase Auth.
- Auth.js.

La primera versión puede usar:

- Email.
- Contraseña.

La arquitectura debe permitir posteriormente:

- Microsoft.
- Google Workspace.
- SSO.
- LDAP / Active Directory.
- Passkeys.

## QR

Usar una librería JavaScript/TypeScript madura para generación de QR.

## PDF

Para etiquetas y reportes:

- React PDF, pdf-lib o equivalente.

## Gráficos

- Recharts.

## Testing

- Vitest.
- Playwright.

## Deploy

Inicial:

- Vercel para aplicación.
- Supabase para DB/storage.

Alternativa:

- Docker.

## CI/CD

- GitHub Actions.

---

# 4. Arquitectura

```text
                     INTERNET
                        │
                        ▼
                  ┌──────────┐
                  │ Next.js  │
                  │          │
                  │ React UI │
                  │ API      │
                  │ Actions  │
                  │ Services │
                  └────┬─────┘
                       │
                     Prisma
                       │
             ┌─────────┴──────────┐
             ▼                    ▼
        PostgreSQL          Object Storage
```

Arquitectura interna:

```text
UI
↓
Server Actions / Route Handlers
↓
Application Services
↓
Domain Rules
↓
Repository / Prisma
↓
PostgreSQL
```

Las reglas importantes de negocio no deben vivir en componentes React.

---

# 5. Estructura sugerida del repositorio

```text
src/
│
├── app/
│   ├── (auth)/
│   ├── (dashboard)/
│   └── api/
│
├── modules/
│   │
│   ├── assets/
│   │   ├── actions/
│   │   ├── components/
│   │   ├── queries/
│   │   ├── services/
│   │   ├── schemas/
│   │   ├── repositories/
│   │   └── types/
│   │
│   ├── operations/
│   ├── approvals/
│   ├── locations/
│   ├── organizations/
│   ├── inventory/
│   ├── people/
│   ├── suppliers/
│   ├── auth/
│   ├── users/
│   ├── roles/
│   ├── audit/
│   ├── documents/
│   ├── labels/
│   ├── dashboard/
│   └── reports/
│
├── components/
│   └── ui/
│
├── lib/
├── db/
├── auth/
└── config/
```

---

# 6. Modelo de dominio

Entidades iniciales:

```text
Organization
Site
Location

User
Person

Role
Permission
UserRole
RolePermission

Asset
AssetCategory
AssetAttributeDefinition
AssetAttributeValue
AssetDocument

Supplier

Operation
OperationAsset

ApprovalWorkflow
ApprovalWorkflowStep

ApprovalRequest
ApprovalDecision

InventorySession
InventorySessionItem

AuditLog

LabelTemplate
```

---

# 7. Organización y ubicaciones

## Organization

Representa una empresa u organización.

Campos sugeridos:

```text
id
name
code
status
createdAt
updatedAt
```

---

## Site

Representa un centro, campus, complejo o instalación.

Ejemplo:

```text
Empresa
└── Centro Principal
```

Campos:

```text
id
organizationId
name
code
address
status
createdAt
updatedAt
```

---

## Location

Las ubicaciones deben ser jerárquicas.

Ejemplo:

```text
Centro A
├── Edificio Administrativo
│   ├── Planta Baja
│   │   ├── Recepción
│   │   └── Almacén
│   └── Planta 1
│       ├── Administración
│       │   ├── Oficina 101
│       │   └── Oficina 102
│       └── Dirección
└── Nave Industrial
```

Modelo:

```text
Location

id
organizationId
siteId
parentId nullable

name
code
type

status

createdAt
updatedAt
```

Tipos posibles:

```text
SITE
BUILDING
FLOOR
DEPARTMENT
ROOM
OFFICE
WAREHOUSE
AREA
OTHER
```

No asumir que todos los clientes usarán exactamente la misma jerarquía.

---

# 8. Personas y usuarios

## Person

```text
id
organizationId

employeeNumber nullable
firstName
lastName
email nullable
phone nullable

department nullable
position nullable

status

createdAt
updatedAt
```

---

## User

```text
id
organizationId
personId nullable

email
name
status

createdAt
updatedAt
```

---

# 9. Roles y permisos

No limitar el sistema a:

```text
ADMIN
USER
```

Implementar RBAC basado en permisos.

Ejemplos de permisos:

```text
asset.view
asset.create
asset.edit
asset.transfer
asset.dispose

operation.view
operation.create
operation.submit
operation.cancel
operation.approve

inventory.view
inventory.create
inventory.scan
inventory.close

dashboard.view

report.view
report.export

audit.view

user.view
user.manage

role.view
role.manage

location.view
location.manage

settings.manage
```

Modelos:

```text
Role

id
organizationId
name
code
description
isSystem
```

```text
Permission

id
code
description
```

```text
RolePermission

roleId
permissionId
```

```text
UserRole

userId
roleId
scopeType nullable
scopeId nullable
```

El scope permitirá cosas como:

> Usuario A puede gestionar activos únicamente del edificio X.

---

# 10. Activos

## Asset

Campos iniciales:

```text
id
organizationId

publicId

inventoryNumber

name
description nullable

categoryId
locationId

responsiblePersonId nullable

status

serialNumber nullable
manufacturer nullable
model nullable

purchaseDate nullable
purchasePrice nullable
currency nullable

supplierId nullable
invoiceNumber nullable

warrantyUntil nullable

createdAt
createdBy

updatedAt
updatedBy
```

`publicId` debe ser un identificador no secuencial para URLs públicas y QR.

No utilizar IDs incrementales como identificador expuesto:

```text
/assets/123
```

Preferir:

```text
/a/K8J4X2PQ
```

---

# 11. Estados de activos

Estados iniciales sugeridos:

```text
DRAFT
ACTIVE
AVAILABLE
ASSIGNED
IN_MAINTENANCE
LOANED
MISSING
PENDING_TRANSFER
PENDING_DISPOSAL
DISPOSED
ARCHIVED
```

Los estados finales deben revisarse durante la implementación para evitar estados redundantes.

---

# 12. Categorías

## AssetCategory

```text
id
organizationId
parentId nullable

name
code
description nullable

status
```

Ejemplo:

```text
Tecnología
├── Ordenadores
├── Monitores
├── Impresoras
└── Networking

Mobiliario
├── Escritorios
├── Sillas
└── Archivadores
```

---

# 13. Atributos dinámicos

Evitar crear una columna en `Asset` para cada propiedad específica.

Modelos:

```text
AssetAttributeDefinition

id
organizationId
categoryId nullable

name
code

type

required
options nullable
```

Tipos:

```text
TEXT
NUMBER
BOOLEAN
DATE
SELECT
MULTISELECT
```

```text
AssetAttributeValue

id
assetId
attributeDefinitionId

valueText nullable
valueNumber nullable
valueBoolean nullable
valueDate nullable
valueJson nullable
```

Ejemplos:

Ordenador:

```text
RAM = 32 GB
CPU = Ryzen 7
Storage = 1 TB
```

Aire acondicionado:

```text
BTU = 24000
Refrigerant = R410A
```

---

# 14. Proveedores

```text
Supplier

id
organizationId

name
taxId nullable
email nullable
phone nullable
address nullable

status

createdAt
updatedAt
```

---

# 15. Documentos y fotografías

## AssetDocument

```text
id
organizationId
assetId

type
fileName
mimeType
size
storageKey

uploadedBy
uploadedAt
```

Tipos posibles:

```text
PHOTO
INVOICE
WARRANTY
MANUAL
CERTIFICATE
DISPOSAL_DOCUMENT
OTHER
```

El archivo debe almacenarse en object storage.

---

# 16. Operaciones

## Operation

Debe existir una entidad genérica de operación.

Tipos iniciales:

```text
ACQUISITION
REGISTRATION
TRANSFER
ASSIGNMENT
RETURN
ADJUSTMENT
DISPOSAL
```

Estados:

```text
DRAFT
SUBMITTED
PENDING_APPROVAL
APPROVED
REJECTED
CANCELLED
EXECUTING
COMPLETED
FAILED
```

Campos:

```text
id
organizationId

operationNumber

type
status

requestedBy
requestedAt nullable

reason
notes nullable

effectiveDate nullable

sourceLocationId nullable
destinationLocationId nullable

workflowId nullable

approvedAt nullable
completedAt nullable

createdAt
updatedAt
```

---

# 17. Operaciones con varios activos

Una operación puede afectar uno o varios activos.

```text
OperationAsset

id
operationId
assetId

metadata nullable
```

Ejemplo:

```text
Traslado TR-2026-000231

Activos:
- INV-000120
- INV-000121
- INV-000122
- INV-000123
```

Esto permite trasladar 80 activos en una misma operación.

---

# 18. Flujo de aprobación

Los workflows no deben codificarse directamente con `if` específicos.

Crear configuración.

## ApprovalWorkflow

```text
id
organizationId

name
code

operationType

active
allowSelfApproval

conditionsJson nullable

createdAt
updatedAt
```

---

## ApprovalWorkflowStep

```text
id
workflowId

stepOrder

name

approverType

roleId nullable
userId nullable

minimumApprovals

conditionsJson nullable
```

`approverType` podría ser:

```text
ROLE
USER
SOURCE_LOCATION_MANAGER
DESTINATION_LOCATION_MANAGER
ASSET_RESPONSIBLE
REQUESTER_MANAGER
```

---

# 19. Ejemplos de workflows

## Traslado interno sencillo

```text
Workflow:
Traslado interno

1. Responsable del área origen
2. Responsable del área destino
```

---

## Baja de activo de alto valor

```text
Workflow:
Baja de activo > 5000

1. Responsable del área
2. Contabilidad
3. Dirección
```

---

## Operación sin aprobación

Ejemplo:

```text
Traslado dentro de la misma oficina
```

Puede ejecutarse automáticamente si las reglas del negocio lo permiten.

---

# 20. Separación de responsabilidades

Regla inicial:

```text
allowSelfApproval = false
```

Si una operación requiere aprobación:

> El solicitante no puede aprobar su propia solicitud.

Otras posibles reglas:

```text
Compra > 10,000
→ mínimo 2 aprobadores

Baja > 5,000
→ financiero + director

Traslado entre edificios
→ origen + destino
```

---

# 21. Solicitudes y decisiones de aprobación

## ApprovalRequest

```text
id
organizationId
operationId
workflowId

currentStep

status

createdAt
completedAt nullable
```

---

## ApprovalDecision

```text
id
approvalRequestId
workflowStepId

userId

decision

comment nullable

createdAt
```

Decisiones:

```text
APPROVED
REJECTED
```

---

# 22. Ejecución de operaciones

Una operación aprobada no debe considerarse necesariamente ejecutada.

Flujo:

```text
DRAFT
↓
SUBMITTED
↓
PENDING_APPROVAL
↓
APPROVED
↓
EXECUTING
↓
COMPLETED
```

La fase `EXECUTING` aplica los cambios reales.

Ejemplo de traslado:

Antes:

```text
asset.locationId = Office201
```

Después:

```text
asset.locationId = Office402
```

La ejecución debe producir también el evento de auditoría.

---

# 23. Auditoría

## AuditLog

```text
id
organizationId

timestamp

userId nullable

action

entityType
entityId

beforeJson nullable
afterJson nullable

operationId nullable

ipAddress nullable
userAgent nullable

correlationId nullable
```

Ejemplo:

```text
2026-11-24 10:42

Usuario:
rgomez

Acción:
ASSET_TRANSFER

Activo:
INV-000234

Antes:
location = Office 201

Después:
location = Office 402

Operación:
TR-2026-00192
```

---

# 24. Timeline del activo

Cada activo tendrá un historial visual.

Ejemplo:

```text
Dell Optiplex — INV-000327

● 18 nov 2026
  Inventario físico confirmado
  por Roberto García

● 7 oct 2026
  Traslado
  Oficina 203 → Oficina 407
  OP TR-000293

● 4 feb 2026
  Asignado a Juan Pérez

● 2 feb 2026
  Alta de activo
  OP AL-000223
```

La timeline se construirá principalmente a partir de operaciones y eventos de auditoría.

---

# 25. Número de inventario

Debe generarse automáticamente.

Formato inicial configurable.

Ejemplo:

```text
CENTRO-CATEGORIA-SECUENCIA
```

Resultado:

```text
HQ-IT-000237
```

Configuración futura:

```text
prefix
siteCode
categoryCode
year
sequence
separator
padding
```

Ejemplo:

```text
MIAMI-IT-2026-000237
```

Nunca reutilizar números de inventario eliminados o dados de baja.

---

# 26. QR

El QR debe apuntar a un identificador público.

Ejemplo:

```text
https://inventario.example.com/a/K8J4X2PQ
```

No:

```text
/assets/123
```

La información visible dependerá de la sesión y permisos.

Vista anónima posible:

```text
Activo: INV-000234
Nombre: Dell Optiplex 7010
Estado: Activo
Ubicación: Administración
```

Vista autenticada:

- Información completa.
- Responsable.
- Documentación.
- Timeline.
- Operaciones.

---

# 27. Etiquetas

Primera versión:

- Generar PDF.
- Plantilla fija.
- QR.
- Número de inventario.
- Nombre del activo.
- Organización.

Ejemplo:

```text
┌─────────────────────────┐
│ CENTRO XYZ              │
│                         │
│      [ QR CODE ]        │
│                         │
│ INV: IT-000283          │
│ Dell Optiplex 7010      │
└─────────────────────────┘
```

Posteriormente:

- Plantillas configurables.
- Tamaños personalizados.
- Avery.
- Zebra.
- ZPL.

No implementar ZPL en MVP.

---

# 28. Inventarios físicos

## InventorySession

Ejemplo:

```text
Inventario físico Planta 2
Noviembre 2026
```

Campos:

```text
id
organizationId

name

locationId

status

startedAt nullable
closedAt nullable

createdBy
createdAt
```

Estados:

```text
DRAFT
ACTIVE
CLOSED
CANCELLED
```

---

## InventorySessionItem

```text
id
inventorySessionId
assetId

expectedLocationId
foundLocationId nullable

status

scannedBy nullable
scannedAt nullable

notes nullable
```

Estados:

```text
PENDING
FOUND
MISSING
WRONG_LOCATION
UNREGISTERED
```

---

# 29. Flujo de inventario físico

```text
Crear sesión
↓
Determinar activos esperados
↓
Activar sesión
↓
Escanear QR desde móvil
↓
Registrar encontrado
↓
Comparar ubicación
↓
Cerrar sesión
↓
Generar conciliación
```

Resumen:

```text
Esperados:        327
Encontrados:      319
No encontrados:     8
No registrados:     3
Ubicación errónea:  6
```

---

# 30. Dashboard

## KPIs generales

```text
Activos totales
Valor registrado
Altas este mes
Bajas este mes
Traslados este mes
Operaciones pendientes
Activos sin responsable
Activos sin verificar
```

---

## Gráficos

```text
Activos por categoría
Activos por ubicación
Valor por centro
Altas/bajas por mes
Estado del inventario
Operaciones pendientes
Activos adquiridos por año
```

---

## Dashboard jerárquico

Debe ser posible navegar:

```text
Organización
↓
Centro
↓
Edificio
↓
Planta
↓
Departamento
↓
Oficina
```

y calcular KPIs para cada nivel.

---

# 31. Búsqueda y filtros

El listado de activos debe permitir:

- Búsqueda libre.
- Número de inventario.
- Serial.
- Nombre.
- Modelo.
- Categoría.
- Estado.
- Ubicación.
- Responsable.
- Fecha de compra.
- Rango de precio.
- Proveedor.

Debe existir paginación.

No cargar todos los activos en memoria.

---

# 32. Seguridad

## Reglas básicas

- Autenticación obligatoria para panel interno.
- Comprobación de permisos en servidor.
- Nunca confiar solo en ocultar botones.
- Validación con Zod.
- Protección contra escalada horizontal.
- Validar `organizationId`.
- Validar scope de usuario.
- Rate limiting en endpoints sensibles.
- Headers de seguridad.
- Logging de acciones críticas.

---

## Regla de autorización

Nunca:

```text
La UI oculta "Eliminar", por tanto está protegido.
```

Siempre:

```text
UI
+
Server Action / API
+
Service
+
Permission Check
```

---

# 33. Multi-tenancy

Todas las consultas importantes deben estar limitadas por:

```text
organizationId
```

Nunca:

```ts
prisma.asset.findUnique({
  where: { id }
})
```

sin verificar que el activo pertenece a la organización del usuario.

Preferir patrones equivalentes a:

```text
asset.id = X
AND
asset.organizationId = currentOrganization
```

---

# 34. Gestión de errores

Crear errores de dominio:

```text
AssetNotFoundError
PermissionDeniedError
InvalidOperationStateError
ApprovalRequiredError
SelfApprovalNotAllowedError
InventoryNumberConflictError
OperationAlreadyCompletedError
```

La UI no debe depender de mensajes crudos de PostgreSQL.

---

# 35. Transacciones

Las operaciones críticas deben utilizar transacciones DB.

Ejemplo:

```text
BEGIN

validar operación
actualizar activo
marcar operación completada
crear audit log

COMMIT
```

Si algo falla:

```text
ROLLBACK
```

---

# 36. Concurrencia

Cuando una operación modifique activos se debe impedir que dos operaciones incompatibles actúen simultáneamente sobre el mismo activo.

Opciones:

- Validación de estado.
- Transacciones.
- Optimistic locking.
- Campo `version`.
- Bloqueos DB cuando sea necesario.

No implementar infraestructura compleja inicialmente.

---

# 37. Notificaciones

Primera fase:

- Notificaciones internas.

Eventos:

```text
APPROVAL_REQUIRED
OPERATION_APPROVED
OPERATION_REJECTED
INVENTORY_ASSIGNED
```

Segunda fase:

- Email.

No bloquear una transacción principal porque falle un email.

---

# 38. Reportes

Exportaciones iniciales:

- CSV.
- XLSX.
- PDF.

Reportes:

```text
Inventario general
Inventario por ubicación
Activos por categoría
Activos por responsable
Altas
Bajas
Traslados
Operaciones pendientes
Inventario físico
Auditoría
```

---

# 39. UI / UX

Objetivo visual:

- Moderno.
- Empresarial.
- Limpio.
- Buen uso de espacios.
- Responsive.
- Optimizado para escritorio.
- Escaneo móvil usable.

Layout:

```text
┌─────────────────────────────────────────────────────────┐
│ Inventario                           Buscar      User ▼  │
├─────────────┬───────────────────────────────────────────┤
│ Dashboard   │                                           │
│ Activos     │                                           │
│ Operaciones │                                           │
│ Aprobaciones│                                           │
│ Ubicaciones │                                           │
│ Inventarios │                                           │
│ Personas    │                                           │
│ Reportes    │                                           │
│ Auditoría   │                                           │
│ Ajustes     │                                           │
└─────────────┴───────────────────────────────────────────┘
```

---

# 40. Navegación inicial

Sidebar:

```text
Dashboard

Inventario
  Activos
  Categorías
  Ubicaciones
  Personas
  Proveedores

Operaciones
  Todas
  Altas
  Traslados
  Bajas

Aprobaciones
  Pendientes
  Historial

Inventario físico

Reportes

Administración
  Usuarios
  Roles
  Workflows
  Etiquetas

Auditoría

Configuración
```

---

# 41. API y servicios

No crear una API pública completa si todavía no se necesita.

Priorizar:

- Server Actions.
- Route Handlers cuando sea conveniente.

Pero mantener servicios de dominio independientes de Next.js.

Ejemplo:

```text
AssetService.create()
AssetService.getById()

OperationService.create()
OperationService.submit()
OperationService.execute()

ApprovalService.approve()
ApprovalService.reject()

InventoryService.scan()

PermissionService.can()
AuditService.log()
```

---

# 42. Testing

## Unit tests

Prioridad alta:

- Permisos.
- Generación número inventario.
- Reglas de workflows.
- Prohibición self-approval.
- Estados de operación.
- Ejecución de traslado.
- Baja.
- Conciliación inventario.

---

## Integration tests

- Prisma + PostgreSQL.
- Transacciones.
- Servicios principales.

---

## E2E

Playwright.

Flujos mínimos:

```text
Login
Crear activo
Buscar activo
Generar QR
Crear traslado
Enviar traslado
Aprobar traslado
Ejecutar traslado
Crear baja
Rechazar baja
Crear inventario físico
Escanear activo
Cerrar inventario
```

---

# 43. Observabilidad

Mínimo:

- Logging estructurado.
- Registro de errores.
- Correlation ID para operaciones importantes.

Posteriormente:

- Sentry o equivalente.
- Métricas.
- Alertas.

---

# 44. Backups

La base de datos no debe ser local en producción.

Configurar:

- Backups automáticos.
- Política de retención.
- Restauración probada.

Importante:

> Un backup no existe realmente hasta haber probado que puede restaurarse.

---

# 45. Entornos

Crear al menos:

```text
development
staging
production
```

Nunca desarrollar directamente contra producción.

---

# 46. Variables de entorno

Ejemplo:

```text
DATABASE_URL=
DIRECT_URL=

NEXT_PUBLIC_APP_URL=

AUTH_SECRET=

STORAGE_URL=
STORAGE_KEY=
```

Nunca subir secretos al repositorio.

Crear:

```text
.env.example
```

---

# 47. Datos seed

Crear seed inicial:

```text
Organization
Admin User

Roles:
ADMIN
ASSET_MANAGER
APPROVER
AUDITOR
VIEWER

Permissions

Asset categories

Example site

Example locations
```

---

# 48. Roadmap por batches pequeños

Cada batch debe:

- Ser pequeño.
- Poder revisarse.
- Poder probarse.
- Dejar el proyecto funcionando.
- No mezclar demasiadas áreas.

---

## B01 — Bootstrap

### Tareas

- Crear Next.js.
- TypeScript.
- ESLint.
- Prettier.
- Configuración básica.
- `.env.example`.
- README inicial.

### Criterios de aceptación

- `npm run dev` funciona.
- `npm run lint` funciona.
- `npm run build` funciona.

---

## B02 — UI base

### Tareas

- Tailwind.
- shadcn/ui.
- Layout dashboard.
- Sidebar.
- Header.
- Breadcrumbs.
- Responsive básico.

### Criterios

- Dashboard shell visible.
- Navegación responsive.
- No lógica de dominio todavía.

---

## B03 — PostgreSQL

### Tareas

- Crear DB remota.
- Configurar variables.
- Verificar conexión.

### Criterios

- Aplicación conecta a PostgreSQL.

---

## B04 — Prisma

### Tareas

- Instalar Prisma.
- Schema inicial.
- Primera migración.
- Seed infrastructure.

### Criterios

- Migraciones reproducibles.
- `prisma generate` funciona.

---

## B05 — Authentication

### Tareas

- Login.
- Logout.
- Session.
- Middleware/protección.
- Página login.

### Criterios

- Usuario no autenticado no entra al dashboard.

---

## B06 — Users

### Tareas

- Modelo User.
- CRUD mínimo.
- Activar/desactivar usuario.

### Criterios

- Admin puede ver usuarios.

---

## B07 — Roles y permissions

### Tareas

- Role.
- Permission.
- UserRole.
- RolePermission.
- Seed de permisos.

### Criterios

- Permisos persistidos y asignables.

---

## B08 — Permission service

### Tareas

Crear:

```text
can(user, permission)
assertPermission()
```

### Criterios

- Rutas/acciones sensibles validan permisos en servidor.

---

## B09 — Organization

### Tareas

- Modelo Organization.
- Organización inicial.
- Contexto de organización.

### Criterios

- Datos principales asociados a `organizationId`.

---

## B10 — Sites

### Tareas

- Modelo Site.
- CRUD.
- Select de Site.

### Criterios

- Un centro puede crearse y editarse.

---

## B11 — Locations

### Tareas

- Modelo Location.
- Parent/child.
- CRUD.

### Criterios

- Árbol de ubicaciones funcional.

---

## B12 — Location tree UI

### Tareas

- Vista árbol.
- Expand/collapse.
- Selector jerárquico.

### Criterios

- Navegación usable con múltiples niveles.

---

## B13 — Asset categories

### Tareas

- Modelo.
- CRUD.
- Parent/child opcional.

### Criterios

- Categorías gestionables.

---

## B14 — People

### Tareas

- Modelo Person.
- CRUD.
- Búsqueda.

### Criterios

- Persona seleccionable como responsable.

---

## B15 — Suppliers

### Tareas

- Modelo Supplier.
- CRUD.

### Criterios

- Proveedor asignable a activos.

---

## B16 — Asset base model

### Tareas

- Modelo Asset.
- Relación categoría.
- Ubicación.
- Responsable.
- Proveedor.

### Criterios

- Migración creada.

---

## B17 — Asset create

### Tareas

- Formulario.
- Zod.
- Service.
- Server action.

### Criterios

- Puede crearse un activo válido.

---

## B18 — Inventory number generator

### Tareas

- Definir formato inicial.
- Secuencia.
- Evitar duplicados.

### Criterios

- Cada activo recibe número único.

---

## B19 — Asset list

### Tareas

- Tabla.
- Paginación.
- Orden.
- Búsqueda.

### Criterios

- No cargar todos los registros de golpe.

---

## B20 — Asset filters

### Tareas

- Categoría.
- Estado.
- Ubicación.
- Responsable.

### Criterios

- Filtros combinables.

---

## B21 — Asset detail

### Tareas

- Header.
- Datos.
- Metadata.
- Acciones.

### Criterios

- Página completa de detalle.

---

## B22 — Dynamic attributes

### Tareas

- Definiciones.
- Valores.
- Inputs dinámicos.

### Criterios

- Categoría puede definir atributos.

---

## B23 — Object storage

### Tareas

- Configurar storage.
- Upload service.
- Seguridad.

### Criterios

- Archivo subido y referenciado desde DB.

---

## B24 — Asset documents

### Tareas

- Adjuntar documento.
- Listar.
- Descargar.
- Eliminar según permisos.

### Criterios

- Fotos/facturas utilizables.

---

## B25 — Public asset ID

### Tareas

- Crear `publicId`.
- Resolver activo desde public ID.

### Criterios

- URLs no exponen ID secuencial.

---

## B26 — QR

### Tareas

- Generar QR.
- Vista escaneable.
- Página `/a/[publicId]`.

### Criterios

- Escanear QR abre el activo correcto.

---

## B27 — Label V1

### Tareas

- Plantilla fija.
- QR.
- Número.
- Nombre.
- PDF.

### Criterios

- Etiqueta imprimible.

---

## B28 — Operation model

### Tareas

- Operation.
- OperationAsset.
- Enums.
- Migración.

### Criterios

- Operaciones persistidas.

---

## B29 — Operation state machine

### Tareas

Definir transiciones válidas.

Ejemplo:

```text
DRAFT -> SUBMITTED
SUBMITTED -> PENDING_APPROVAL
PENDING_APPROVAL -> APPROVED
APPROVED -> EXECUTING
EXECUTING -> COMPLETED
```

### Criterios

- Transiciones inválidas rechazadas.

---

## B30 — Registration operation

### Tareas

- Formalizar alta mediante operación.
- Relacionar asset/operation.

### Criterios

- Alta deja historial.

---

## B31 — Transfer operation

### Tareas

- Seleccionar activos.
- Origen.
- Destino.
- Motivo.

### Criterios

- Traslado creado sin modificar aún activo.

---

## B32 — Transfer execution

### Tareas

- Validar.
- Transacción.
- Cambiar location.
- Completar operación.

### Criterios

- Transferencia atómica.

---

## B33 — Disposal operation

### Tareas

- Crear solicitud.
- Motivo.
- Fecha.
- Adjuntos.

### Criterios

- Baja no elimina asset.

---

## B34 — Disposal execution

### Tareas

- Cambiar estado.
- Conservar datos.
- Registrar fecha.

### Criterios

- Activo queda `DISPOSED`.

---

## B35 — AuditLog

### Tareas

- Modelo.
- Audit service.
- Eventos principales.

### Criterios

- Altas/traslados/bajas generan auditoría.

---

## B36 — Asset timeline

### Tareas

- Query timeline.
- UI cronológica.

### Criterios

- Historial legible.

---

## B37 — ApprovalWorkflow

### Tareas

- Workflow model.
- CRUD básico.

### Criterios

- Workflow configurable.

---

## B38 — Approval steps

### Tareas

- Steps.
- Orden.
- Roles/users.

### Criterios

- Workflow multi-step.

---

## B39 — Submit operation

### Tareas

- Resolver workflow.
- Crear ApprovalRequest.
- Cambiar estado.

### Criterios

- Operación entra en aprobación.

---

## B40 — Approval inbox

### Tareas

Vista:

```text
Pendientes de mi aprobación
```

### Criterios

- Usuario solo ve solicitudes relevantes.

---

## B41 — Approve operation

### Tareas

- Validar permiso.
- Validar step.
- Registrar decisión.

### Criterios

- Avanza al siguiente step.

---

## B42 — Reject operation

### Tareas

- Comentario.
- Decision.
- Estado operación.

### Criterios

- Rechazo trazable.

---

## B43 — Anti self-approval

### Tareas

- Validar requester.
- Configuración workflow.

### Criterios

- Solicitante no aprueba su propia operación cuando esté prohibido.

---

## B44 — Dashboard KPIs

### Tareas

- Total activos.
- Valor.
- Estados.
- Pendientes.

### Criterios

- KPIs calculados desde DB.

---

## B45 — Dashboard charts

### Tareas

- Categorías.
- Ubicaciones.
- Altas/bajas.

### Criterios

- Charts responsive.

---

## B46 — Location dashboard

### Tareas

- Dashboard filtrado por árbol.

### Criterios

- KPIs de un subárbol de ubicación.

---

## B47 — InventorySession

### Tareas

- Modelo.
- Crear sesión.

### Criterios

- Sesión determina activos esperados.

---

## B48 — Inventory scanning

### Tareas

- Escáner QR web.
- Registrar scan.

### Criterios

- Funciona desde móvil.

---

## B49 — Inventory reconciliation

### Tareas

Clasificar:

```text
FOUND
MISSING
WRONG_LOCATION
UNREGISTERED
```

### Criterios

- Resumen automático.

---

## B50 — Close inventory

### Tareas

- Cierre.
- Bloqueo de nuevos scans.
- Reporte final.

### Criterios

- Sesión cerrada inmutable.

---

## B51 — Reports CSV

### Tareas

- Export activos.
- Filtros.

### Criterios

- CSV respeta filtros.

---

## B52 — Reports XLSX

### Tareas

- Export Excel.

### Criterios

- Columnas y formatos correctos.

---

## B53 — Internal notifications

### Tareas

- Modelo.
- Badge.
- Inbox.

### Criterios

- Eventos de aprobación crean notificación.

---

## B54 — Email notifications

### Tareas

- Provider.
- Templates.
- Eventos.

### Criterios

- Error email no rompe operación principal.

---

## B55 — Security hardening

### Tareas

- Rate limiting.
- Headers.
- Review permisos.
- Validación inputs.

### Criterios

- Checklist de seguridad completado.

---

## B56 — Unit tests

### Tareas

Cubrir:

- Permissions.
- Operation states.
- Inventory numbers.
- Approvals.
- Self approval.

### Criterios

- Tests automáticos en CI.

---

## B57 — Integration tests

### Tareas

- DB test.
- Transactions.

### Criterios

- Servicios críticos probados.

---

## B58 — Playwright E2E

### Tareas

- Login.
- Create asset.
- Transfer.
- Approval.
- Disposal.
- Inventory.

### Criterios

- Happy paths automatizados.

---

## B59 — Observability

### Tareas

- Structured logging.
- Error monitoring.
- Correlation IDs.

### Criterios

- Errores productivos diagnosticables.

---

## B60 — Backup and restore

### Tareas

- Configuración.
- Documentar restore.
- Realizar restore de prueba.

### Criterios

- Restauración validada.

---

## B61 — CI/CD

### Tareas

Pipeline:

```text
install
lint
typecheck
test
build
deploy staging
```

### Criterios

- Pull requests verificadas automáticamente.

---

## B62 — Production deploy

### Tareas

- Production DB.
- Storage.
- Env.
- Domain.
- Monitoring.

### Criterios

- Release inicial accesible.

---

# 49. Hitos

## MVP 1 — Inventario básico

Incluye:

```text
Authentication
Users
Roles
Permissions
Organizations
Sites
Locations
Categories
People
Suppliers
Assets
Inventory numbers
Search
Filters
QR
Labels
Documents
Basic audit
```

Resultado:

> El sistema ya puede reemplazar una hoja Excel de inventario.

---

## MVP 2 — Operaciones y control

Incluye:

```text
Operations
Transfers
Disposals
Approval workflows
Approvals
Anti-fraud rules
Audit timeline
Notifications
```

Resultado:

> El sistema gestiona procesos controlados, no solo registros.

---

## MVP 3 — Inventario físico y management

Incluye:

```text
Dashboard
Location dashboard
Inventory sessions
QR scanning
Reconciliation
Reports
Exports
Email
```

Resultado:

> Sistema operativo completo para gestión física de activos.

---

# 50. Fuera del MVP

No construir inicialmente:

```text
Microservices
Kubernetes
Kafka
RabbitMQ
GraphQL
CQRS
Full event sourcing
Elasticsearch
Native Android
Native iOS
BPM engine
Data warehouse
ZPL
ERP integration
Accounting depreciation engine
```

Revisar cuando exista una necesidad real.

---

# 51. Posibles funcionalidades futuras

- Depreciación contable.
- Mantenimiento preventivo.
- Mantenimiento correctivo.
- Órdenes de trabajo.
- Préstamos temporales.
- Reservas de activos.
- Integración ERP.
- Integración compras.
- API pública.
- Webhooks.
- SSO empresarial.
- PWA offline.
- Aplicación móvil.
- NFC.
- RFID.
- Importación masiva.
- Firma digital de recepciones.
- Geolocalización de inventarios.
- Custom dashboards.
- Custom label designer.
- ZPL/Zebra.
- Lifecycle cost analysis.

---

# 52. Convenciones recomendadas

## IDs

Internamente:

- UUID / CUID / equivalente.

Externamente:

- `publicId` corto y no secuencial.

---

## Fechas

Guardar UTC en DB.

Convertir a timezone de usuario en UI.

---

## Dinero

No usar `float`.

Usar decimal.

Ejemplo:

```text
purchasePrice Decimal(12,2)
```

---

## Soft delete

No borrar entidades relevantes del negocio.

Usar:

```text
status
archivedAt
```

Para tablas puramente de configuración puede evaluarse delete físico.

---

# 53. Reglas de Codex para este proyecto

Al implementar tareas:

1. No modificar módulos no relacionados salvo necesidad clara.
2. No introducir dependencias pesadas sin justificación.
3. Mantener TypeScript strict.
4. No usar `any` salvo caso excepcional documentado.
5. Mantener lógica de negocio fuera de componentes React.
6. Validar inputs con Zod.
7. Verificar permisos en servidor.
8. Mantener aislamiento por `organizationId`.
9. Crear tests para reglas críticas.
10. Ejecutar lint/typecheck/tests antes de finalizar un batch.
11. No introducir microservicios.
12. No duplicar lógica de permisos.
13. No cambiar estados de operaciones directamente desde UI.
14. Usar transacciones para ejecución de operaciones.
15. Registrar eventos de auditoría en acciones sensibles.

---

# 54. Definition of Done por batch

Un batch se considera terminado cuando:

- El código compila.
- TypeScript no tiene errores.
- Lint pasa.
- Tests existentes pasan.
- Nuevas reglas importantes tienen test.
- Migraciones están incluidas si aplica.
- No hay secretos en git.
- UI tiene estados:
  - loading.
  - empty.
  - error.
  - success.
- Permisos se verifican en servidor.
- La funcionalidad puede probarse manualmente.
- README/documentación se actualiza cuando sea necesario.

---

# 55. Primera secuencia recomendada para Codex

No pedir a Codex implementar todo el sistema en una sola ejecución.

Comenzar así:

```text
B01
B02
B03
B04
```

Luego:

```text
B05
B06
B07
B08
```

Después:

```text
B09
B10
B11
B12
```

Y continuar.

Cada batch debería ser un commit o PR independiente cuando sea posible.

---

# 56. Prompt inicial sugerido para Codex

Copiar como primer prompt:

```text
Estamos desarrollando el sistema descrito en PROJECT_SPEC.md.

Lee PROJECT_SPEC.md completo antes de modificar código.

Quiero implementar únicamente el batch B01 — Bootstrap.

Reglas:

- No implementes batches posteriores.
- Mantén TypeScript strict.
- No añadas dependencias innecesarias.
- Deja el proyecto compilando.
- Ejecuta lint y build antes de terminar.
- Si tomas una decisión arquitectónica no especificada, documenta brevemente el motivo en el README.
- Al finalizar, resume:
  1. archivos creados/modificados,
  2. decisiones tomadas,
  3. comandos de verificación ejecutados,
  4. posibles riesgos o tareas pendientes.

Implementa B01.
```

Para el siguiente batch:

```text
Lee PROJECT_SPEC.md y revisa el estado actual del repositorio.

Implementa únicamente B02 — UI base.

No adelantes tareas de otros batches.

Respeta las decisiones ya existentes salvo que haya un problema claro.

Ejecuta lint, typecheck, tests relevantes y build al finalizar.

Resume cambios y cualquier decisión de arquitectura.
```

---

# 57. Recomendación de estrategia de desarrollo

Flujo sugerido:

```text
main
│
├── feature/B01-bootstrap
├── feature/B02-ui-shell
├── feature/B03-database
├── feature/B04-prisma
└── ...
```

Idealmente:

```text
1 batch
=
1 issue
=
1 branch
=
1 PR
```

Esto facilita:

- revisar código generado por IA;
- revertir cambios;
- detectar regresiones;
- mantener contexto limitado;
- evitar que Codex modifique demasiadas cosas a la vez.

---

# 58. Prioridad de calidad

Prioridades del proyecto:

```text
1. Integridad de datos
2. Seguridad y permisos
3. Trazabilidad
4. Reglas de negocio
5. Usabilidad
6. Apariencia
7. Optimización
```

La apariencia debe ser buena, pero nunca a costa de integridad o auditabilidad.

---

# 59. Regla arquitectónica central

La regla más importante del sistema es:

> Un activo representa el estado actual, mientras que una operación explica cómo y por qué ese estado cambió.

Por tanto:

```text
Asset
=
estado actual

Operation
=
intención + autorización + cambio

AuditLog
=
evidencia histórica
```

Este principio debe conservarse durante todo el desarrollo.

---

# 60. Diagrama conceptual final

```text
Organization
│
├── Site
│   └── Location
│       └── Location
│           └── Asset
│
├── Person
├── User
│   └── Role
│       └── Permission
│
├── AssetCategory
│
├── Supplier
│
├── Asset
│   ├── AssetAttribute
│   ├── AssetDocument
│   └── OperationAsset
│       └── Operation
│           ├── ApprovalRequest
│           │   └── ApprovalDecision
│           └── AuditLog
│
├── ApprovalWorkflow
│   └── ApprovalWorkflowStep
│
└── InventorySession
    └── InventorySessionItem
```

---

# 61. Objetivo del primer release usable

El primer release debería permitir que un administrador:

1. Inicie sesión.
2. Cree una organización.
3. Configure ubicaciones.
4. Configure categorías.
5. Registre personas.
6. Registre proveedores.
7. Cree activos.
8. Obtenga automáticamente un número de inventario.
9. Genere QR.
10. Imprima una etiqueta.
11. Busque y filtre activos.
12. Consulte el historial.
13. Realice un traslado mediante operación.
14. Solicite aprobación.
15. Apruebe/rechace.
16. Ejecute el traslado.
17. Dé de baja un activo.
18. Consulte auditoría.
19. Visualice dashboard.
20. Ejecute inventario físico mediante QR.

---

# 62. Próximo paso

Comenzar por B01.

No intentar resolver todas las decisiones futuras antes de tener feedback real del uso.

Las áreas que deben mantenerse especialmente flexibles son:

- workflows;
- etiquetas;
- atributos dinámicos;
- estructura de ubicaciones;
- scopes de permisos;
- reportes.

La arquitectura inicial debe ser simple y explícita.
