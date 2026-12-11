# B03 — PostgreSQL

Estado: conexión local implementada y verificada el 2026-11-27; alcance adaptado. Se adapta el alcance a PostgreSQL local para desarrollo tras indicar el usuario que no dispone de servicios. La conexión remota original permanece pendiente. Las restricciones de no ejecutar correspondían a la fase de planificación.

Referencias: [tarea B03](../TASK.md), [SPEC.md](../SPEC.md), secciones 3, 44–46, 48 y 54; [AGENTS.md](../AGENTS.md).

## Adaptación durante la implementación

- Se añade `compose.yaml` con PostgreSQL 17 Alpine, volumen persistente y puerto de loopback 54329. No se instala el conjunto de servicios de Supabase.
- `.env.example` documenta credenciales ficticias locales y `APP_ENV`; `.env.local` queda ignorado por Git. El diagnóstico está en `scripts/check-db.mjs`, usa `pg` y `@next/env`, y ofrece `--direct`.
- Las comprobaciones de configuración, TLS y fallos se ejecutan mediante `npm run test:db` con Node.js, sin añadir un framework antes de las reglas de dominio.
- Docker está instalado pero el usuario de esta sesión no tiene acceso al socket; sudo necesita contraseña. No se modifica la configuración de permisos del equipo. El usuario inició el contenedor; ambos diagnósticos (`DATABASE_URL` y `DIRECT_URL`) completaron `SELECT 1` con salida cero.

Verificación del 2026-11-27: lint, typecheck, formato y build correctos; cinco pruebas del diagnóstico pasan. Ambas conexiones locales reales pasan. El build mantiene las rutas estáticas de B02 y no consulta la DB. No hay cambios en modelos de dominio ni migraciones.

## Objetivo original (conexión remota pendiente)

Preparar una base PostgreSQL remota de desarrollo, documentar las variables y demostrar una conexión desde el entorno Node.js del proyecto mediante una consulta de lectura. No crear modelos, tablas, migraciones ni seed: corresponden a B04 y batches posteriores.

## Estado al preparar el plan y dependencias

No existe código de conexión, esquema ni configuración local de DB en el repositorio inspeccionado. B01 debe aportar scripts, Node.js/npm y `.env.example`. B02 es el paso anterior del roadmap, aunque la conexión no depende técnicamente del layout.

Propuesta de proveedor: Supabase PostgreSQL, conforme a SPEC. La cuenta, proyecto, región y condiciones del servicio siguen abiertas; no se presupone autorización para contratar ni crear recursos. Resolver estos datos cuando se solicite ejecutar B03, usando un entorno de desarrollo separado de producción.

## Impacto arquitectónico

Las credenciales de PostgreSQL serán privadas del servidor. La UI continuará sin depender de DB para renderizar o compilar. Para demostrar conectividad antes de Prisma se propone un comando de diagnóstico Node.js, sin endpoint público ni acceso desde React.

El diagnóstico utilizará `pg` como dependencia de desarrollo y `@next/env` como dependencia explícita de desarrollo para cargar el entorno del proyecto. Esto permite probar con el mismo entorno de ejecución sin introducir un repositorio SQL alternativo a Prisma. En B04 se revisará su reutilización o sustitución por la comprobación mediante ORM.

## Operaciones sobre archivos y recursos

| Operación | Archivo o recurso previsto | Propósito |
| --- | --- | --- |
| Crear al ejecutar y resolver las decisiones externas | PostgreSQL remoto de desarrollo | Entorno aislado con acceso seguro. |
| Configurar localmente, sin versionar | `.env.local` | Credenciales reales de desarrollo. |
| Modificar | `.env.example` | Documentar `DATABASE_URL` y `DIRECT_URL` con placeholders. |
| Modificar | `package.json`, `package-lock.json` | Dependencias de diagnóstico y script previsto `db:check`. |
| Crear | `scripts/check-db.mjs` | Carga de entorno, consulta mínima, cierre de conexión y resultado sin secretos. |
| Modificar | `README.md` | Preparación, tipos de conexión, comando y resolución de fallos. |
| Verificar y ajustar si hace falta | `.gitignore` | Excluir secretos locales y conservar el ejemplo. |
| Actualizar al finalizar | `TASK.md` | Evidencia de conexión real para completar B03. |

## Pasos de ejecución

1. Revisar B01–B02 y el estado real del repositorio. Confirmar con el usuario el proyecto de desarrollo, cuenta y región antes de crear recursos que dependan de esas decisiones.
2. Crear o usar un proyecto remoto de desarrollo autorizado. Obtener desde el proveedor las cadenas reales; no construir hosts por deducción ni imprimir credenciales.
3. Elegir el endpoint según el entorno: conexión de aplicación y conexión administrativa para futuras migraciones. En Supabase, comprobar disponibilidad IPv4/IPv6 y modo de pooler. No usar un pooler transaccional como sustituto automático de conexión administrativa.
4. Configurar TLS según el proveedor y verificar certificados cuando corresponda; no resolver errores deshabilitando su validación. Guardar credenciales únicamente en el entorno local o gestor de secretos del entorno.
5. Documentar `DATABASE_URL` para acceso de aplicación y reservar `DIRECT_URL` para la conexión administrativa de B04. Si la conexión directa no es alcanzable, documentar la alternativa soportada antes de declarar preparada esa ruta. No asumir que Prisma leerá `DIRECT_URL` automáticamente: su configuración se resolverá en B04.
6. Añadir el diagnóstico Node.js: cargar entorno con `@next/env`, exigir una URL no vacía, conectar con timeout finito, ejecutar `SELECT 1 AS ok`, comprobar el resultado y cerrar el cliente en `finally`. No mostrar URL, contraseña ni errores completos que puedan incluir secretos.
7. Registrar `db:check` para ejecutar ese archivo. Cuando se pruebe la conexión administrativa, permitir seleccionar explícitamente `DIRECT_URL` con una opción que no acepte secretos por línea de comandos.
8. Verificar resultados de éxito y fallos controlados. Mantener el build independiente de la presencia de credenciales y no añadir una comprobación DB al arranque de cada página.
9. Documentar configuración y evidencia de conexión sin información sensible. Si faltan acceso o credenciales, dejar B03 pendiente y explicar el bloqueo; un mock no satisface la aceptación.

## Estrategia de verificación

- Ejecutar el futuro `npm run db:check` con la DB real de desarrollo; exigir resultado esperado y código de salida cero. La consulta no crea ni modifica datos.
- Verificar la conexión administrativa seleccionando su variable si está configurada; registrar por separado cualquier limitación de red.
- Probar variable ausente y endpoint de prueba inaccesible: salida no cero, tiempo acotado, mensaje útil sin secretos y proceso que termina sin conexiones abiertas. No cambiar credenciales de un servicio real para simular fallos.
- Ejecutar lint, tipos, formato y build con los scripts reales. Comprobar que el build no necesita conectarse a PostgreSQL.
- Revisar exclusiones de `.env.local` y ausencia de credenciales en el diff y los mensajes de diagnóstico.

El criterio original de conexión remota queda diferido. Para el alcance local adaptado, ambos diagnósticos se ejecutaron contra PostgreSQL real desde Node.js y terminaron con salida cero. No se usa un mock como evidencia de conexión.

## Riesgos y decisiones abiertas

- Cuenta, región, proyecto y credenciales son requisitos pendientes para ejecutar B03; no impiden guardar este plan.
- La conectividad depende del modo de conexión, red y TLS del proveedor. Verificar las opciones vigentes antes de configurarlas.
- El diagnóstico previo a Prisma añade una dependencia limitada a herramientas de desarrollo; revisar su necesidad en B04 sin conservar una segunda capa de persistencia.
- No configurar Supabase Auth, Storage, políticas de tablas, backups de producción ni despliegues en este batch. Las políticas sobre datos de negocio deberán diseñarse al crear el esquema.
- No hay migraciones ni cambios de datos de negocio en B03.

## Fuentes técnicas

La [guía oficial de conexiones de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) distingue conexión directa y poolers, incluyendo restricciones de red y uso por entorno. Volver a comprobar las opciones al ejecutar.
