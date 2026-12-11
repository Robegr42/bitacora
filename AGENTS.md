# Instrucciones para agentes

## Propósito y fuente de referencia

Bitácora es una aplicación web de gestión de activos fijos con operaciones, aprobaciones, auditoría e inventario físico. Lee [SPEC.md](SPEC.md) antes de modificar código y consulta los apartados relevantes para cada tarea.

El archivo de especificación se llama `SPEC.md`. Las referencias a `PROJECT_SPEC.md` en sus prompts de ejemplo aluden a ese mismo documento; no crees una segunda especificación.

Este archivo convierte la especificación en reglas de trabajo. No sustituye su modelo de dominio ni su roadmap. Respeta las instrucciones explícitas del usuario; si una tarea exige apartarse de la especificación, explica la discrepancia antes de ampliar el alcance.

## Estado inicial y alcance del trabajo

El repositorio parte de una especificación, sin aplicación ni herramientas de desarrollo configuradas. La creación de este archivo no inicia B01 ni autoriza instalar dependencias, generar el proyecto o provisionar servicios.

Cuando se solicite implementación:

- Implementa únicamente el batch o alcance pedido. La secuencia recomendada comienza en B01; no adelantes batches posteriores por iniciativa propia.
- Revisa primero el estado real del repositorio, las instrucciones aplicables y los cambios existentes. Conserva el trabajo ajeno.
- Mantén cambios pequeños, revisables y centrados en la tarea. Evita refactors y dependencias sin necesidad clara.
- Usa los criterios de aceptación del batch y la Definition of Done de `SPEC.md` para verificar el resultado.
- Documenta brevemente las decisiones arquitectónicas no resueltas por la especificación cuando sean necesarias para el alcance actual. No cierres decisiones futuras de forma anticipada.
- Un batch debe poder revisarse como una unidad independiente. No crees commits, PR ni despliegues solo porque el roadmap los recomiende; sigue el encargo del usuario.

## Arquitectura y stack

- Construye un monolito modular en TypeScript strict con Next.js y React.
- Sigue el stack recomendado: Tailwind CSS, shadcn/ui, React Hook Form, Zod, PostgreSQL y Prisma estable; Vitest y Playwright para pruebas.
- Supabase es la opción inicial recomendada para PostgreSQL y storage. Autenticación, proveedor de archivos y demás alternativas abiertas se decidirán cuando corresponda implementarlas; no las presentes como decisiones ya tomadas.
- Usa versiones estables compatibles y conserva el gestor de paquetes y lockfile que se establezcan al iniciar el proyecto. No inventes comandos que todavía no existen.
- Organiza el código por dominios bajo `src/modules/`, siguiendo la estructura sugerida en `SPEC.md`. Crea módulos y carpetas cuando se necesiten.
- Respeta las capas: UI → Server Actions / Route Handlers → servicios de aplicación → reglas de dominio → repositorios / Prisma → PostgreSQL.
- Mantén las reglas de negocio fuera de React y los servicios de dominio independientes de Next.js. Prioriza Server Actions y usa Route Handlers donde convenga; no construyas una API pública completa anticipadamente.
- Comparte componentes de UI en `src/components/ui/` y centraliza la lógica de permisos para evitar duplicación.
- No uses `any` salvo excepción justificada y documentada. Valida entradas con Zod en el servidor.

## Reglas de dominio que deben preservarse

La regla central es: **`Asset` representa el estado actual; `Operation` explica la intención, autorización y cambio; `AuditLog` conserva la evidencia histórica.**

- Los cambios de ubicación, responsable o estado que sean operaciones de negocio deben pasar por operaciones; no los habilites como edición directa del activo.
- Separa solicitud, aprobación y ejecución. Aprobar una operación no equivale a ejecutarla. Valida las transiciones de estado en el servidor.
- Ejecuta los cambios críticos en una transacción: validar, actualizar activos, completar la operación y registrar auditoría. Un fallo debe revertir el conjunto.
- Evita ejecuciones duplicadas y operaciones simultáneas incompatibles sobre un activo mediante controles de estado, concurrencia y transacciones adecuados.
- La auditoría es append-only: la aplicación inserta eventos, nunca actualiza ni elimina los existentes. Registra actor, cambios y operación asociada cuando corresponda.
- Configura workflows y pasos de aprobación como datos. Respeta orden, aprobadores y mínimos requeridos. `allowSelfApproval` comienza en `false`.
- Mantén `Person` y `User` separados: una persona puede existir sin cuenta de acceso.
- Conserva jerarquías flexibles de ubicaciones y categorías. No impongas una profundidad fija ni añadas columnas de activo para cada atributo específico.
- Genera números de inventario automáticamente, con unicidad segura ante concurrencia. Nunca reutilices números dados de baja o eliminados.
- Usa identificadores internos UUID/CUID o equivalentes y `publicId` no secuencial para QR y URLs de activos. Un identificador público no concede acceso por sí mismo.
- Una baja conserva el activo y su historial. Evita borrar entidades relevantes del negocio; usa estado o archivado según corresponda.
- Guarda fechas en UTC y conviértelas a la zona del usuario al mostrarlas. Usa decimales para dinero, nunca punto flotante.
- Guarda archivos en object storage y sus metadatos en PostgreSQL.
- Cerrar una sesión de inventario bloquea nuevos escaneos y conserva su resultado. Las discrepancias físicas no deben eludir los controles de operaciones.

## Seguridad y aislamiento

- Verifica autenticación, permisos RBAC y alcance en el servidor para cada acción y consulta protegida. Ocultar botones no es autorización.
- Obtén la organización activa de un contexto autenticado y autorizado. Valida `organizationId` y pertenencia de entidades relacionadas en lecturas y escrituras, incluso al buscar por ID.
- Aplica los scopes de permisos por ubicación cuando correspondan. Impide acceso entre organizaciones y escalada horizontal.
- Protege documentos, exportaciones y datos expuestos por QR con las mismas reglas de acceso. La vista anónima solo puede mostrar la información que se decida publicar.
- No subas secretos al repositorio ni los expongas en logs o variables públicas del cliente. Documenta nombres de configuración con valores ficticios en `.env.example` cuando se cree.
- Separa development, staging y production. No desarrolles ni ejecutes pruebas contra producción.

## UI, errores y operación

- Construye una interfaz empresarial clara y responsive, usable en escritorio y en móvil para escanear QR.
- Incluye estados de carga, vacío, error y éxito en los flujos implementados.
- Presenta errores de dominio comprensibles; no expongas mensajes crudos de PostgreSQL.
- Pagina y filtra consultas en el servidor. No cargues todos los activos en memoria para listarlos.
- Calcula KPIs y reportes desde datos persistidos, respetando organización, permisos y filtros.
- Usa logging estructurado y correlation IDs para acciones importantes cuando se implemente observabilidad. Un fallo de email no debe romper la operación principal.

## Verificación y entrega

Cuando exista código ejecutable:

- Ejecuta lint, comprobación de tipos, pruebas pertinentes y build con los scripts reales del proyecto. Informa cualquier comprobación que no pueda ejecutarse y su causa.
- Cubre con pruebas las reglas críticas: permisos y aislamiento, numeración, estados, aprobaciones, prohibición de autoaprobación, traslados, bajas y conciliación.
- Usa pruebas de integración con PostgreSQL para servicios críticos, atomicidad y concurrencia; Playwright para los flujos de usuario definidos en `SPEC.md`, según el alcance implementado.
- Incluye migraciones reproducibles si cambia el esquema. No apliques migraciones destructivas ni pierdas datos para resolver un error de desarrollo.
- Actualiza documentación y configuración de ejemplo cuando el cambio lo requiera. Indica cómo probar manualmente el resultado.
- Al terminar, resume archivos afectados, comportamiento resultante, decisiones relevantes, verificaciones ejecutadas y limitaciones pendientes. No declares que una comprobación pasó si no se ejecutó.

En tareas solo documentales, revisa coherencia con `SPEC.md`, enlaces y diff; no instales herramientas ni generes una aplicación para poder ejecutar pruebas.

## Límites del MVP

Sigue los hitos MVP 1, MVP 2 y MVP 3 de `SPEC.md`. No introduzcas microservicios, Kubernetes, Kafka, RabbitMQ, GraphQL, CQRS, event sourcing completo, Elasticsearch, aplicaciones móviles nativas, motor BPM, data warehouse, ZPL, integración ERP ni depreciación contable en el MVP.

Prioriza, en este orden: integridad de datos, seguridad y permisos, trazabilidad, reglas de negocio, usabilidad, apariencia y optimización.
