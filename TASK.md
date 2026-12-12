# Tareas del proyecto

Seguimiento del roadmap de [SPEC.md](SPEC.md), sección 48. Conserva los identificadores B01–B62 y su orden recomendado. Consulta la especificación completa y [AGENTS.md](AGENTS.md) antes de planificar o implementar una tarea.

## Uso del seguimiento

- Todas las tareas comienzan pendientes. Marca una casilla solo cuando la implementación cumpla sus criterios de aceptación y la Definition of Done de la sección 54 de `SPEC.md`.
- Para indicar trabajo iniciado, añade `En curso` junto al título sin marcar la casilla. Si hay un bloqueo, describe la causa junto a la tarea.
- Implementa únicamente la tarea o el alcance solicitado; esta lista no inicia B01.
- Las pruebas y las reglas de seguridad se aplican desde que una funcionalidad las necesite. B55–B58 consolidan esas comprobaciones; no justifican posponerlas.
- Los hitos MVP 1, MVP 2 y MVP 3 están definidos en la sección 49 de `SPEC.md`. Esta lista conserva el orden del roadmap y no redefine esos hitos.

## Planes

La carpeta `plans/` contiene los planes de estas tareas. Cuando se solicite planificar una tarea, crea su archivo con el formato `plans/Bxx-nombre-descriptivo.md` y enlázalo desde la entrada correspondiente.

Un plan describe alcance, pasos, dependencias, decisiones y verificación de su tarea. B01–B17 están completados para desarrollo local. El aprovisionamiento remoto de B03 se difiere. La siguiente tarea es B18.

## Tareas completadas

- [x] **B01 — Bootstrap**

  Plan: [B01 — Bootstrap](plans/B01-bootstrap.md).

  Alcance: Crear Next.js. TypeScript. ESLint. Prettier. Configuración básica. `.env.example`. README inicial.

  Aceptación: `npm run dev` funciona. `npm run lint` funciona. `npm run build` funciona.

  Verificado el 2026-11-26: `npm ci`, lint, typecheck, formato y build. Desarrollo y producción responden HTTP 200; Chrome comprueba título, idioma español, contenido, ausencia de errores de consola y ausencia de desbordamiento a 360, 768 y 1280 px. Sin DB ni credenciales. Node.js 24.22.3 y npm 11.19.1; preparación y comandos en [README.md](README.md). ESLint 9 se conserva por compatibilidad con los plugins de Next.js; su aviso de fin de soporte queda documentado.

- [x] **B02 — UI base**

  Plan: [B02 — UI base](plans/B02-ui-base.md).

  Alcance: Tailwind. shadcn/ui. Layout dashboard. Sidebar. Header. Breadcrumbs. Responsive básico.

  Aceptación: Dashboard shell visible. Navegación responsive. No lógica de dominio todavía.

  Verificado el 2026-11-26: `npm ci`, lint, typecheck, formato y build correctos; auditoría de npm sin vulnerabilidades detectadas. `/` redirige a `/dashboard`; el panel responde HTTP 200 en desarrollo y producción. Chrome comprueba 360, 768 y 1280 px sin desbordamiento ni errores de consola; menú móvil por teclado, foco atrapado, Escape, retorno de foco, cierre al seleccionar enlace, botón de cierre y salto al contenido. Capturas de escritorio, móvil y menú revisadas. Sin lógica de dominio, datos simulados, DB ni autenticación. Estructura y prueba manual en [README.md](README.md).

- [x] **B03 — PostgreSQL** (alcance adaptado a desarrollo local)

  Plan: [B03 — PostgreSQL](plans/B03-postgresql.md).

  Alcance adaptado: Crear DB local de desarrollo. Configurar variables. Verificar conexión. El aprovisionamiento remoto del alcance original se difiere.

  Aceptación: Aplicación conecta a PostgreSQL.

  Adaptación del 2026-11-27: el usuario no dispone de servicios y se prepara PostgreSQL local con Docker Compose, entorno local y diagnóstico Node.js (`SELECT 1`). La conexión remota original permanece pendiente. El usuario inició el servicio Docker con permisos locales; `npm run db:check` y `npm run db:check -- --direct` verificaron la conexión real con resultado correcto. Verificación: lint, typecheck, formato, cinco pruebas `test:db` y build correctos; auditoría de instalación npm sin vulnerabilidades. No hay modelos ni migraciones de B04.

- [x] **B04 — Prisma**

  Plan: [B04 — Prisma](plans/B04-prisma.md).

  Alcance: Instalar Prisma. Schema inicial. Primera migración. Seed infrastructure.

  Aceptación: Migraciones reproducibles. `prisma generate` funciona.

  Verificado el 2026-11-27: Prisma CLI, cliente y adaptador PostgreSQL 7.10.1, cliente exclusivo del servidor e inicialización diferida. Único modelo `Organization` con UUID, código único, estados y timestamps UTC; adelanta solo la tabla mínima de B09 según el plan. Migración SQL transaccional aplicada a desarrollo y reproducida dos veces en una DB temporal independiente. Seed explícito de desarrollo repetido sin duplicar ni sobrescribir datos editados. `npm ci` y build sin credenciales, generación, validación, lint, typecheck, formato, cuatro pruebas Vitest, cinco pruebas B03 e integración PostgreSQL correctos. `npm audit`: cero vulnerabilidades tras el override acotado de `effect`. `.env.local` conservado; separación de variables runtime/administración implementada, pero el rol PostgreSQL restringido sigue pendiente antes de usar datos reales o desplegar. Detalles y prueba manual en [README.md](README.md).

- [x] **B05 — Authentication**

  Plan: [B05 — Authentication](plans/B05-authentication.md).

  Alcance: Login. Logout. Session. Middleware/protección. Página login.

  Aceptación: Usuario no autenticado no entra al dashboard.

  Verificado el 2026-11-27: NextAuth 4.24.15 estable, Argon2id, React Hook Form/Zod, login responsive y logout con revocación persistida. Proxy verifica JWT; layout y página verifican en servidor sesión, vencimiento y estado actual de usuario y organización. `User` mínimo, credenciales, sesiones y límite atómico de intentos se añaden mediante migración transaccional; CRUD y RBAC siguen pendientes. Cuenta real local generada sin contraseña versionada y verificada con el rol PostgreSQL restringido `bitacora_app`; preparación repetida sin sobrescribir credenciales, `.env.local` conservado salvo las variables necesarias. Instalación limpia, lint, typecheck, formato, nueve pruebas Vitest, cinco pruebas B03, seis pruebas de integración PostgreSQL y build sin credenciales correctos. Diez casos Playwright pasan a 360, 768 y 1280 px; dos duplicados del fallo de persistencia se omiten intencionalmente porque se ejecuta en escritorio. Se verificaron CSRF, cookies manipuladas/vencidas, replay tras logout, revocación fallida y recuperación. Capturas revisadas y `npm audit` sin vulnerabilidades. Credenciales locales en `.bitacora-dev-auth.json`, ignorado por Git; uso y límites en [README.md](README.md).

- [x] **B06 — Users**

  Plan: [B06 — Users](plans/B06-users.md).

  Alcance: Modelo User. CRUD mínimo. Activar/desactivar usuario.

  Aceptación: Admin puede ver usuarios.

  Verificado el 2026-12-07. El administrador local puede listar, buscar, crear, editar, desactivar y reactivar cuentas de su organización. La migración añade los modelos de RBAC y se asignan `user.view` y `user.manage` mediante un comando local. Pasaron lint, tipos, formato, build, validación de Prisma, 18 pruebas unitarias, 15 de integración en serie y 13 de Playwright. Dos casos de autenticación se omiten por configuración en móvil y tableta. La preparación y prueba manual están en [README.md](README.md#gestión-de-usuarios-b06).

- [x] **B07 — Roles y permisos**

  Alcance: Role. Permission. UserRole. RolePermission. Seed de permisos.

  Aceptación: Permisos persistidos y asignables.

  Verificado el 2026-12-07. El seed idempotente incorpora cinco roles de sistema y 25 permisos. Desde `/roles` se crean roles personalizados y se añaden o retiran permisos. Desde la ficha de usuario se asignan o retiran roles dentro de su organización. El servidor limita la delegación a los permisos vigentes del actor y conserva el acceso administrativo bajo concurrencia. La cuarta migración está aplicada en PostgreSQL local. Pasaron lint, tipos, formato, build, validación de Prisma, 18 pruebas unitarias, 16 de integración en serie y 16 de Playwright. Playwright cubrió la asignación y retirada de acceso en móvil, tableta y escritorio. Las dos omisiones corresponden al escenario de autenticación de B05 que se ejecuta en escritorio. Preparación y prueba manual en [README.md](README.md#roles-y-permisos-b07).

- [x] **B08 — Servicio de permisos**

  Alcance: Crear: `can(user, permission); assertPermission()`.

  Aceptación: Rutas/acciones sensibles validan permisos en servidor.

  Verificado el 2026-12-07. Usuarios y roles usan las mismas comprobaciones de sesión y permisos en el servidor. Las mutaciones vuelven a autorizar al actor tras tomar el bloqueo de su organización. El proxy cubre el catálogo de roles. Pasaron lint, tipos, formato, build, 18 pruebas unitarias, 17 de integración en serie y 16 de Playwright. Las dos omisiones de autenticación de móvil y tableta están previstas por configuración y ese caso se ejecutó en escritorio. Matriz de permisos y prueba manual en [README.md](README.md#servicio-de-permisos-b08).

- [x] **B09 — Organización**

  Alcance: Modelo Organization. Organización inicial. Contexto de organización.

  Aceptación: Datos principales asociados a `organizationId`.

  Verificado el 2026-12-07. Se reutilizan el modelo `Organization` y el seed `BITACORA_DEMO`, activo en desarrollo local. El contexto de la sesión proporciona el UUID, nombre y código de la organización de la cuenta. El encabezado muestra su nombre, y usuarios y roles se acotan por `organizationId`. Pasaron lint, tipos, formato, build, validación de Prisma, 18 pruebas unitarias, 17 de integración y 19 de Playwright. Playwright comprobó el encabezado con dos organizaciones en móvil, tableta y escritorio. Dos repeticiones de autenticación se omiten por configuración. Prueba manual en [README.md](README.md#organización-activa-b09).

- [x] **B10 — Centros**

  Alcance: Modelo Site. CRUD. Select de Site.

  Aceptación: Un centro puede crearse y editarse.

  Verificado el 2026-12-07. `/sites` permite buscar, filtrar, crear, editar, desactivar, reactivar y seleccionar centros activos. El servidor comprueba la organización y los permisos de lectura y gestión. PostgreSQL garantiza la unicidad del código por organización y la ficha detecta ediciones obsoletas. La quinta migración está aplicada en desarrollo local con el centro inicial `PRINCIPAL`. Pasaron lint, tipos, formato, build, validación de Prisma, 18 pruebas unitarias, 20 de integración y la suite de Playwright. El flujo de centros se verificó en móvil, tableta y escritorio. Prueba manual en [README.md](README.md#centros-b10).

- [x] **B11 — Locations**

  Plan: [B11 — Ubicaciones](plans/B11-locations.md).

  Alcance: Modelo Location. Parent/child. CRUD.

  Aceptación: Árbol de ubicaciones funcional.

  Verificado el 2026-12-08. `/locations` permite consultar, crear, editar y activar o desactivar ubicaciones raíz y subordinadas por centro. PostgreSQL exige que los centros y padres pertenezcan a la organización correspondiente. El servidor impide los ciclos y serializa cambios de padre y estado. Se aplicó la migración en `bitacora_dev` y se verificaron los privilegios de `bitacora_app`. Pasaron lint, tipos, formato, build, generación y validación de Prisma, 15 pruebas unitarias, 5 de diagnóstico, 24 de integración en serie y 25 de Playwright. Las dos omisiones de B05 corresponden al escenario ejecutado en escritorio. Prueba manual en [README.md](README.md#ubicaciones-b11).

- [x] **B12 — Location tree UI**

  Plan: [B12 — Árbol de ubicaciones](plans/B12-location-tree-ui.md).

  Alcance: Vista árbol. Expand/collapse. Selector jerárquico.

  Aceptación: Navegación usable con múltiples niveles.

  Verificado el 2026-12-08. `/locations` permite explorar un árbol por centro con ramas paginadas, teclado y reintento de carga. El formulario muestra la ruta de la ubicación superior y excluye de la selección la ubicación en edición y sus descendientes. Se reutiliza el esquema de B11. Pasaron lint, tipos, formato, validación de Prisma, build, 16 pruebas unitarias, 25 de integración y 25 de Playwright. El flujo se verificó en móvil, tableta y escritorio. Las dos omisiones previstas corresponden al caso de revocación ejecutado en escritorio. Prueba manual en [README.md](README.md#árbol-de-ubicaciones-b12).

- [x] **B13 — Asset categories**

  Plan: [B13 — Categorías de activos](plans/B13-asset-categories.md).

  Alcance: Modelo. CRUD. Parent/child opcional.

  Aceptación: Categorías gestionables.

  Verificado el 2026-12-11. `/categories` permite buscar, crear, editar, desactivar y reactivar categorías con un padre opcional. Se comprobó el aislamiento por organización, la unicidad del código, el rechazo de ciclos y las escrituras concurrentes. La migración se aplicó a `bitacora_dev` y se verificaron los privilegios de `bitacora_app`. Pasaron lint, tipos, formato, build, generación y validación de Prisma, 16 pruebas unitarias, 5 de diagnóstico y 29 de integración. En Playwright pasaron los 25 casos existentes y, en una repetición enfocada, los 3 casos de categorías en móvil, tableta y escritorio. Se mantuvieron las dos omisiones previstas de autenticación. Prueba manual en [README.md](README.md#categorías-de-activos-b13).

- [x] **B14 — People**

  Plan: [B14 — Personas](plans/B14-people.md).

  Alcance: Modelo Person. CRUD. Búsqueda.

  Aceptación: Persona seleccionable como responsable.

  Verificado el 2026-12-11. `/people` permite crear, editar, buscar por nombre completo o número de empleado, filtrar, desactivar y reactivar personas. El selector pagina personas activas y revalida la selección en servidor antes de abrir su ficha. Se añadió `User.personId` opcional con aislamiento por organización, sin vinculación pública de cuentas ni cambios en sus sesiones. La migración aditiva se aplicó a `bitacora_dev`; se comprobaron los privilegios de `bitacora_app`. Pasaron generación y validación de Prisma, lint, tipos, formato, build, 17 pruebas unitarias y 5 de diagnóstico. Los 34 casos de integración quedaron verificados con una repetición enfocada de ubicaciones tras un timeout. En Playwright pasaron los 28 casos anteriores y los 3 nuevos de Personas en una repetición enfocada, tras corregir localizadores y sincronización de la prueba; se mantienen las dos omisiones previstas de autenticación. La prueba de migración conserva usuarios, credenciales y sesiones existentes. Se verificó visualmente el directorio local con la cuenta de desarrollo. Prueba manual en [README.md](README.md#personas-b14).

- [x] **B15 — Suppliers**

  Plan: [B15 — Proveedores](plans/B15-suppliers.md).

  Alcance: Modelo Supplier. CRUD.

  Aceptación: Proveedor asignable a activos.

  Verificado el 2026-12-11. `/suppliers` permite crear, editar, buscar por nombre o identificación fiscal, filtrar por estado, desactivar y reactivar proveedores. El selector pagina proveedores activos y revalida la selección en servidor antes de abrir su ficha. La relación persistida con activos queda para B16–B17. Se añadió el modelo, la migración aditiva y los permisos `supplier.view` y `supplier.manage`, con aislamiento por organización y control de versiones. La migración se aplicó a `bitacora_dev`; el rol runtime dispone de SELECT, INSERT y UPDATE, sin DELETE. Pasaron generación y validación de Prisma, lint, tipos, formato, build, 18 pruebas unitarias, 5 de diagnóstico y los 39 casos de integración en serie. Playwright pasó completo por proyectos: 11 casos en móvil, 11 en tableta y 12 en escritorio; se mantienen las dos omisiones previstas de autenticación. La ejecución conjunta inicial fue interrumpida por SIGTERM y se repitió por proyectos, sin fallos de prueba. Se verificaron visualmente el directorio y formulario con la cuenta local, sin crear datos de prueba en desarrollo. Prueba manual en [README.md](README.md#proveedores-b15).

- [x] **B16 — Asset base model**

  Plan: [B16 — Modelo base de activos](plans/B16-asset-base-model.md).

  Alcance: Modelo Asset. Relación categoría. Ubicación. Responsable. Proveedor.

  Aceptación: Migración creada.

  Verificado el 2026-12-11. Se añadió `Asset` con siete FKs que preservan la organización y referencias, identificadores UUID internos y públicos independientes, estado inicial DRAFT, numeración nullable para borradores hasta B18, importe Decimal(19,4), días civiles DATE y timestamps UTC. La migración aditiva incorpora seis CHECKs y se aplicó a `bitacora_dev`; no se detectó drift respecto al esquema Prisma, no se crearon activos de prueba y el rol runtime no recibió acceso anticipado a Asset. Pasaron generación y validación Prisma, lint, tipos, formato, build, 18 pruebas unitarias, 5 diagnósticos y los 46 casos de integración en serie. La actualización desde B15 conserva usuarios, sesiones y catálogos. Pasaron los 4 casos de regresión de autenticación de escritorio en Playwright; no se añadió UI ni se ejecutó la batería completa de navegador para este batch de persistencia. Preparación y contrato en [README.md](README.md#modelo-base-de-activos-b16).

- [x] **B17 — Asset create**

  Plan: [B17 — Creación de activos](plans/B17-asset-create.md).

  Alcance: Formulario. Zod. Service. Server action.

  Aceptación: Puede crearse un activo válido.

  Verificado el 2026-12-11. `/assets/new` permite guardar borradores DRAFT con categoría y ubicación obligatorias, selecciones opcionales de persona/proveedor y datos de compra. El servicio valida permisos, organización, jerarquías y actividad dentro de una única transacción con el bloqueo compartido de catálogos; no acepta actores, estado, número ni IDs internos enviados por el cliente. La confirmación devuelve los datos persistidos y permite iniciar otro borrador. Los importes se procesan como texto y Decimal, sin punto flotante ni redondeo de entradas inválidas. Se reutiliza B16 sin migración nueva; se prepararon SELECT e INSERT para el rol runtime, sin UPDATE ni DELETE. Pasaron lint, tipos, formato, build, 20 pruebas unitarias, 5 diagnósticos y los 51 casos de integración en serie. Playwright pasó los 6 casos nuevos de activos en móvil, tableta y escritorio y los 7 de regresión de autenticación/usuarios de escritorio; no se ejecutó la suite completa de navegador. Se revisó el formulario local y su captura móvil sin desbordamiento ni creación de activos de prueba en desarrollo. No hay idempotencia de red ni reenvíos automáticos; numeración, listado, detalle y alta operativa siguen sus batches. Prueba manual en [README.md](README.md#creación-de-activos-b17).

## Roadmap pendiente

- [ ] **B18 — Inventory number generator**

  Plan: [B18 — Generador de números de inventario](plans/B18-inventory-number-generator.md).

  Alcance: Definir formato inicial. Secuencia. Evitar duplicados.

  Aceptación: Cada activo recibe número único.

- [ ] **B19 — Asset list**

  Plan: [B19 — Listado de activos](plans/B19-asset-list.md).

  Alcance: Tabla. Paginación. Orden. Búsqueda.

  Aceptación: No cargar todos los registros de golpe.

- [ ] **B20 — Asset filters**

  Alcance: Categoría. Estado. Ubicación. Responsable.

  Aceptación: Filtros combinables.

- [ ] **B21 — Asset detail**

  Alcance: Header. Datos. Metadata. Acciones.

  Aceptación: Página completa de detalle.

- [ ] **B22 — Dynamic attributes**

  Alcance: Definiciones. Valores. Inputs dinámicos.

  Aceptación: Categoría puede definir atributos.

- [ ] **B23 — Object storage**

  Alcance: Configurar storage. Upload service. Seguridad.

  Aceptación: Archivo subido y referenciado desde DB.

- [ ] **B24 — Asset documents**

  Alcance: Adjuntar documento. Listar. Descargar. Eliminar según permisos.

  Aceptación: Fotos/facturas utilizables.

- [ ] **B25 — Public asset ID**

  Alcance: Crear `publicId`. Resolver activo desde public ID.

  Aceptación: URLs no exponen ID secuencial.

- [ ] **B26 — QR**

  Alcance: Generar QR. Vista escaneable. Página `/a/[publicId]`.

  Aceptación: Escanear QR abre el activo correcto.

- [ ] **B27 — Label V1**

  Alcance: Plantilla fija. QR. Número. Nombre. PDF.

  Aceptación: Etiqueta imprimible.

- [ ] **B28 — Operation model**

  Alcance: Operation. OperationAsset. Enums. Migración.

  Aceptación: Operaciones persistidas.

- [ ] **B29 — Operation state machine**

  Alcance: Definir transiciones válidas. Ejemplo: `DRAFT -> SUBMITTED; SUBMITTED -> PENDING_APPROVAL; PENDING_APPROVAL -> APPROVED; APPROVED -> EXECUTING; EXECUTING -> COMPLETED`.

  Aceptación: Transiciones inválidas rechazadas.

- [ ] **B30 — Registration operation**

  Alcance: Formalizar alta mediante operación. Relacionar asset/operation.

  Aceptación: Alta deja historial.

- [ ] **B31 — Transfer operation**

  Alcance: Seleccionar activos. Origen. Destino. Motivo.

  Aceptación: Traslado creado sin modificar aún activo.

- [ ] **B32 — Transfer execution**

  Alcance: Validar. Transacción. Cambiar location. Completar operación.

  Aceptación: Transferencia atómica.

- [ ] **B33 — Disposal operation**

  Alcance: Crear solicitud. Motivo. Fecha. Adjuntos.

  Aceptación: Baja no elimina asset.

- [ ] **B34 — Disposal execution**

  Alcance: Cambiar estado. Conservar datos. Registrar fecha.

  Aceptación: Activo queda `DISPOSED`.

- [ ] **B35 — AuditLog**

  Alcance: Modelo. Audit service. Eventos principales.

  Aceptación: Altas/traslados/bajas generan auditoría.

- [ ] **B36 — Asset timeline**

  Alcance: Query timeline. UI cronológica.

  Aceptación: Historial legible.

- [ ] **B37 — ApprovalWorkflow**

  Alcance: Workflow model. CRUD básico.

  Aceptación: Workflow configurable.

- [ ] **B38 — Approval steps**

  Alcance: Steps. Orden. Roles/users.

  Aceptación: Workflow multi-step.

- [ ] **B39 — Submit operation**

  Alcance: Resolver workflow. Crear ApprovalRequest. Cambiar estado.

  Aceptación: Operación entra en aprobación.

- [ ] **B40 — Approval inbox**

  Alcance: Vista: `Pendientes de mi aprobación`.

  Aceptación: Usuario solo ve solicitudes relevantes.

- [ ] **B41 — Approve operation**

  Alcance: Validar permiso. Validar step. Registrar decisión.

  Aceptación: Avanza al siguiente step.

- [ ] **B42 — Reject operation**

  Alcance: Comentario. Decision. Estado operación.

  Aceptación: Rechazo trazable.

- [ ] **B43 — Anti self-approval**

  Alcance: Validar requester. Configuración workflow.

  Aceptación: Solicitante no aprueba su propia operación cuando esté prohibido.

- [ ] **B44 — Dashboard KPIs**

  Alcance: Total activos. Valor. Estados. Pendientes.

  Aceptación: KPIs calculados desde DB.

- [ ] **B45 — Dashboard charts**

  Alcance: Categorías. Ubicaciones. Altas/bajas.

  Aceptación: Charts responsive.

- [ ] **B46 — Location dashboard**

  Alcance: Dashboard filtrado por árbol.

  Aceptación: KPIs de un subárbol de ubicación.

- [ ] **B47 — InventorySession**

  Alcance: Modelo. Crear sesión.

  Aceptación: Sesión determina activos esperados.

- [ ] **B48 — Inventory scanning**

  Alcance: Escáner QR web. Registrar scan.

  Aceptación: Funciona desde móvil.

- [ ] **B49 — Inventory reconciliation**

  Alcance: Clasificar: `FOUND; MISSING; WRONG_LOCATION; UNREGISTERED`.

  Aceptación: Resumen automático.

- [ ] **B50 — Close inventory**

  Alcance: Cierre. Bloqueo de nuevos scans. Reporte final.

  Aceptación: Sesión cerrada inmutable.

- [ ] **B51 — Reports CSV**

  Alcance: Export activos. Filtros.

  Aceptación: CSV respeta filtros.

- [ ] **B52 — Reports XLSX**

  Alcance: Export Excel.

  Aceptación: Columnas y formatos correctos.

- [ ] **B53 — Internal notifications**

  Alcance: Modelo. Badge. Inbox.

  Aceptación: Eventos de aprobación crean notificación.

- [ ] **B54 — Email notifications**

  Alcance: Provider. Templates. Eventos.

  Aceptación: Error email no rompe operación principal.

- [ ] **B55 — Security hardening**

  Alcance: Rate limiting. Headers. Review permisos. Validación inputs.

  Aceptación: Checklist de seguridad completado.

- [ ] **B56 — Unit tests**

  Alcance: Cubrir: Permissions. Operation states. Inventory numbers. Approvals. Self approval.

  Aceptación: Tests automáticos en CI.

- [ ] **B57 — Integration tests**

  Alcance: DB test. Transactions.

  Aceptación: Servicios críticos probados.

- [ ] **B58 — Playwright E2E**

  Alcance: Login. Create asset. Transfer. Approval. Disposal. Inventory.

  Aceptación: Happy paths automatizados.

- [ ] **B59 — Observability**

  Alcance: Structured logging. Error monitoring. Correlation IDs.

  Aceptación: Errores productivos diagnosticables.

- [ ] **B60 — Backup and restore**

  Alcance: Configuración. Documentar restore. Realizar restore de prueba.

  Aceptación: Restauración validada.

- [ ] **B61 — CI/CD**

  Alcance: Pipeline: `install; lint; typecheck; test; build; deploy staging`.

  Aceptación: Pull requests verificadas automáticamente.

- [ ] **B62 — Production deploy**

  Alcance: Production DB. Storage. Env. Domain. Monitoring.

  Aceptación: Release inicial accesible.
