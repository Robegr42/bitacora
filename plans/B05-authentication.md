# B05 — Authentication

Estado: implementado y verificado el 2026-11-27. Las decisiones y resultados ejecutados se registran al final.

Referencias: [TASK.md](../TASK.md), [SPEC.md](../SPEC.md), secciones 3, 8–9, 32, 45–48 y 54; [AGENTS.md](../AGENTS.md). Depende de [B04](B04-prisma.md) y prepara [B06](B06-users.md).

## Objetivo

Implementar login, logout, sesión y protección efectiva del dashboard. Un visitante sin sesión válida debe terminar en `/login` y no recibir contenido protegido. Mantener el flujo utilizable en móvil y escritorio.

## Base al iniciar B05 y dependencias

Al iniciar B05 el panel era público y estático. `src/app/(dashboard)/layout.tsx` construía el shell sin verificar sesión y `app-header.tsx` no incluía logout. B04 ya aportaba Prisma, `Organization`, Vitest e integración PostgreSQL. No existían proveedor de autenticación, usuarios, formularios ni Playwright. `.env.example` reservaba `AUTH_SECRET` sin decidir proveedor. PostgreSQL local por sí solo no proporciona Supabase Auth.

B04 debe estar verificado antes de persistir información de autenticación. Un proveedor externo puede gestionar identidad y sesión antes del modelo de usuario de B06, pero eso no concede permisos sobre datos de negocio.

## Alternativas evaluadas

Resolver al iniciar esta fase con versiones estables compatibles con Next.js y React reales:

| Opción de SPEC | Encaje | Requisitos y límites |
| --- | --- | --- |
| Supabase Auth | Gestiona contraseñas y sesión en un servicio de identidad. | Necesita proyecto remoto o stack local Supabase; el contenedor PostgreSQL de B03 no basta. Si se usa local, evitar conflicto de puertos y definir qué DB gobierna Prisma. |
| Auth.js | Permite integrar autenticación en Next.js y conservar PostgreSQL local. | Verificar versión estable compatible y estrategia de credenciales; no asumir que Credentials crea usuarios o almacena hashes. La guía consultada propone `next-auth@beta`, por lo que no se adopta automáticamente. |

Se eligió **NextAuth 4.24.15 estable**: sus peer dependencies admiten Next.js 16 y React 19 y su integración usa `await` para cookies, headers y params de las APIs actuales. Se verificó el código oficial de esa versión antes de integrarla. Esto conserva PostgreSQL local sin añadir servicios. Se comunicó al usuario la elección y el adelanto mínimo de `User` antes de ampliar el esquema. Las contraseñas usan Argon2id mediante la librería `argon2`; NextAuth conserva cookies, cifrado y CSRF. No se adopta `next-auth@beta` ni se construye criptografía propia.

## Impacto arquitectónico

- Encapsular la integración en `src/auth/` y exponer una comprobación de sesión exclusiva del servidor, por ejemplo `requireSession()`. Separar verificación de identidad de autorización de negocio.
- Añadir `src/modules/auth/` para schemas Zod, acciones y UI del flujo. Validar credenciales en servidor; no registrar contraseñas ni tokens.
- Proteger la página y cada futura entrada de datos; el layout y `src/proxy.ts` pueden ayudar a redirigir, pero no sustituyen validación en acciones y servicios. En Next.js 16 comprobar la convención Proxy compatible con la librería elegida.
- Usar las cookies y mecanismos CSRF del proveedor, con atributos seguros según HTTP local/HTTPS. El logout debe invalidar la sesión según la estrategia elegida y limpiar el estado del navegador; documentar si la revocación de otras sesiones requiere soporte adicional.
- Redirecciones posteriores al login solo a rutas internas admitidas. Tratar sesión ausente, expirada, manipulada y fallo del proveedor sin filtrar detalles.
- Si el proveedor requiere tablas de identidad, crearlas mediante migración acotada. Si exige un `User` de aplicación, adelantar solo ese mínimo de B06 y documentarlo; no implementar su gestión todavía. No confundir identidad externa, `User` y futura `Person`.

## Operaciones sobre archivos

| Operación | Área prevista | Propósito |
| --- | --- | --- |
| Crear | `src/app/(auth)/login/page.tsx` | Entrada pública de autenticación. |
| Crear | `src/modules/auth/{schemas,actions,components}/` | Login/logout, validación y formulario. |
| Crear | `src/auth/` | Adaptador del proveedor, sesión verificada y tipos de identidad. |
| Modificar | Layout/página del dashboard y `app-header.tsx` | Protección en servidor y botón de salida. |
| Crear si procede | `src/proxy.ts`, rutas callback/handler | Integración exigida por el proveedor. |
| Ajustar si procede | Modelo y migración de identidad | Solo persistencia indispensable para el proveedor elegido. |
| Añadir | Vitest, Playwright y pruebas focalizadas | Comprobación de sesión y flujo login/logout. |
| Modificar | Dependencias, `.env.example`, `README.md`, `TASK.md` | Configuración reproducible y evidencia. |

Crear únicamente componentes shadcn/ui usados. Usar React Hook Form con Zod si se necesita gestión de formulario en cliente; la validación del servidor sigue siendo obligatoria.

## Pasos de ejecución

1. Verificar B04, elegir proveedor y documentar sus requisitos, versión estable y forma de proporcionar una cuenta local de prueba sin contraseña versionada.
2. Configurar servicio y variables de desarrollo necesarios, con claves privadas solo en servidor. Si hay clave pública del proveedor, distinguirla explícitamente de claves administrativas.
3. Integrar sesión y guardas en servidor; añadir solo handlers/callbacks necesarios. Nunca confiar en una cookie meramente presente o datos sin verificar.
4. Crear login accesible con estado inicial, envío pendiente, errores genéricos y redirección de éxito. Sin registro público, recuperación de contraseña, SSO o invitaciones en este batch.
5. Proteger `/dashboard` y accesos directos; añadir logout mediante el mecanismo adecuado del proveedor, sin mutaciones por GET.
6. Probar autenticación real con un usuario de desarrollo y documentar preparación reproducible y limpieza de las cuentas de prueba.
7. Ejecutar pruebas, scripts de calidad y build; registrar limitaciones del proveedor y resultados reales.

## Estrategia de verificación y aceptación

- Vitest: sesión válida/ausente/expirada/manipulada, entradas inválidas y rechazo de redirecciones externas. Usar mocks solo para fallos controlados; no como única evidencia de autenticación.
- Playwright: visita anónima a dashboard, credenciales incorrectas, login correcto, recarga con sesión, logout y nuevo acceso denegado. Comprobar URL directa y navegación desde `/`.
- Probar las entradas protegidas directamente en servidor: ocultar elementos de UI no basta.
- Verificar 360, 768 y 1280 px, teclado, etiquetas y mensajes, carga y fallo del servicio; ninguna contraseña o token aparece en logs o HTML.
- Ejecutar lint, typecheck, formato, pruebas existentes y nuevas, y build. No exigir servicio de identidad accesible durante compilación; la ausencia de configuración en runtime debe denegar el acceso de forma controlada.

Aceptación: el visitante no autenticado no entra al dashboard; una cuenta real de desarrollo inicia y cierra sesión. El shell sigue sin datos de negocio hasta disponer de usuario, organización y autorización.

## Límites pendientes

La identidad no concede permisos de gestión: B06–B09 siguen pendientes. La cuenta local sirve únicamente para entrar al shell sin datos de negocio. B06 debe revocar sesiones en la transacción de desactivación para evitar que una reactivación reviva sesiones anteriores. El despliegue y el hardening adicional de B55, incluidos límites de perímetro y limpieza de registros técnicos, siguen pendientes. No hay registro público, recuperación de contraseña ni SSO.

## Decisiones ejecutadas

- `User` mínimo con `organizationId`, email normalizado único globalmente, nombre, estado y timestamps; credenciales Argon2id separadas en `PasswordCredential`. Sin `Person`, CRUD, roles ni permisos de negocio. Una identidad pertenece a una organización en esta fase.
- `AuthSession` conserva un identificador aleatorio ligado al JWT de NextAuth, vencimiento absoluto de ocho horas y revocación. El token cifrado permanece en la cookie del proveedor; la DB no conserva tokens bearer. La sesión se comprueba en servidor contra el estado actual de usuario y organización.
- `LoginThrottle` limita a diez intentos por correo normalizado cada quince minutos con un UPSERT atómico, también bajo concurrencia. Credenciales inválidas, identidades inexistentes y desactivadas producen el mismo error visible.
- `src/auth/` encapsula proveedor y guardas. Proxy realiza la comprobación inicial del JWT; layout y página realizan la verificación persistida, compartida solo dentro de la petición. El dashboard se declara dinámico para que un build sin configuración no fije una redirección estática.
- Logout usa el POST/CSRF de NextAuth y revoca su sesión persistida. NextAuth captura errores de sus eventos; el wrapper del handler detecta una revocación fallida y responde 503 sin devolver las cookies de borrado ni anunciar éxito. El cliente permite reintentar. Las demás sesiones permanecen abiertas.
- Redirecciones limitadas a `/dashboard` y `/login` del origen canónico. Cookies HttpOnly/SameSite y Secure en HTTPS; HTTP solo en loopback de desarrollo. Configuración ausente o inválida deniega el acceso sin exigir credenciales durante build. Respuestas de autenticación con `private, no-store`.
- Formulario React Hook Form/Zod y componente compartido `Input`, con estados de validación, pendiente, error y éxito. La validación se repite en servidor; ninguna contraseña o token se entrega al HTML o a logs.
- `auth:setup-dev` prepara explícitamente un secreto aleatorio, la cuenta `desarrollo@bitacora.local` y el rol PostgreSQL `bitacora_app`. El rol puede leer identidad y actualizar solo sesiones/límites; no tiene DDL ni escritura sobre usuarios. `DIRECT_URL` conserva administración. Se actualizan únicamente las variables necesarias de `.env.local`, con permisos `0600`; la contraseña aleatoria queda en `.bitacora-dev-auth.json`, también `0600` e ignorada por Git. Repetir el comando conserva credenciales y estados existentes.
- Playwright se ejecuta sobre un build de producción con DB, cuentas y secreto efímeros, sin afectar la cuenta persistida. Prueba tres anchos y falla explícitamente si se intenta ejecutar sin el runner aislado. No genera trazas que capturen credenciales o cookies.

## Evidencia de ejecución

La migración transaccional añade únicamente las tablas de autenticación y se aplicó a desarrollo después de verificarla en DBs temporales. Dos ejecuciones de `auth:setup-dev` y ambos diagnósticos de conexión pasaron. La cuenta real de desarrollo completó login, sesión y revocación con el rol restringido, sin imprimir secretos.

La primera ejecución de Playwright detectó selectores ambiguos entre alertas de formulario y el anunciador accesible de Next.js; se corrigieron. Después pasaron diez casos E2E con Chrome a 360, 768 y 1280 px. Se omiten intencionalmente dos duplicados del fallo de persistencia, que se ejecuta en escritorio. Se revisaron capturas de login, error móvil y dashboard móvil. La prueba de fallo bloquea una fila de su DB temporal y comprueba que logout conserva la cookie y permite reintentar cuando no puede confirmar la revocación.

Verificación final completada: `npm ci`, lint, typecheck y formato correctos; nueve pruebas Vitest, cinco pruebas Node B03, seis pruebas de integración PostgreSQL y diez casos E2E correctos. Se omiten solo dos duplicados del fallo de persistencia, ejecutado en escritorio. El build funciona con configuración de DB y autenticación vacías y mantiene dashboard/login dinámicos. `npm audit` no detecta vulnerabilidades. Git ignora entorno, credenciales y capturas. La documentación incluye comandos reales y verificación manual.

## Fuentes técnicas

La [guía de autenticación de Next.js](https://nextjs.org/docs/app/guides/authentication) distingue autenticación, sesión y autorización y recomienda librerías mantenidas. Consultar la [instalación de Auth.js](https://authjs.dev/getting-started/installation) antes de elegir versión, y la [integración SSR de Supabase](https://supabase.com/docs/guides/auth/server-side/nextjs) para validación y actualización de sesión en servidor.

La implementación usa la [integración de servidor de NextAuth 4](https://next-auth.js.org/configuration/nextjs), su [proveedor Credentials](https://next-auth.js.org/providers/credentials), [callbacks](https://next-auth.js.org/configuration/callbacks) y [eventos](https://next-auth.js.org/configuration/events). Se comprobó el [código oficial de 4.24.15](https://github.com/nextauthjs/next-auth/blob/next-auth%404.24.15/packages/next-auth/src/next/index.ts) para las APIs asíncronas de Next.js.
