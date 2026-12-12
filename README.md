# Bitácora

Aplicación web de gestión de activos fijos. El alcance y el modelo de dominio se
definen en [SPEC.md](SPEC.md); el progreso se registra en [TASK.md](TASK.md).

## Estado

B01 establece Next.js, React, TypeScript estricto, ESLint y Prettier. B02 añade la
estructura visual del panel con Tailwind y shadcn/ui. B03 verifica PostgreSQL local
y B04 integra Prisma, la primera migración y un seed de desarrollo. B05 añade
login, logout, sesiones revocables y protección del panel. B06 añade la gestión
de usuarios, B07 administra los roles y permisos de la organización y B08
centraliza la autorización de las consultas y cambios protegidos. B09 completa
el contexto de la organización activa, B10 permite gestionar centros y B11 añade
ubicaciones jerárquicas por centro. B12 incorpora el árbol navegable y el
selector jerárquico. B13 incorpora el catálogo de categorías de activos y B14 añade el directorio de
personas y su selector de responsables. B15 incorpora el catálogo y selector de
proveedores. B16 añade el modelo persistente de activos y B17 permite crear borradores desde
un formulario protegido.
La conexión remota sigue pendiente.

## Requisitos e instalación

- Node.js 24 LTS, con versión de referencia en `.nvmrc`.
- npm 11, incluido en el runtime usado para verificar este batch.

Instala Node.js desde su [distribución oficial](https://nodejs.org/en/download/).
Si utilizas nvm, ejecuta `nvm install` y `nvm use` en la raíz del proyecto.

```sh
npm ci
npm run dev
```

Abre <http://localhost:3000>. Para detener el servidor, pulsa `Ctrl+C`.

Sin configuración se muestra el login no disponible y se deniega el acceso al
panel. Para entrar, prepara PostgreSQL y sigue la sección de autenticación B05.
Copia `.env.example` a `.env.local` solo si este último no existe; conserva tu
configuración. Storage sigue pendiente. Solo las variables con prefijo
`NEXT_PUBLIC_` pueden exponerse al navegador. Nunca
añadas credenciales reales al repositorio y usa entornos separados para
desarrollo, staging y producción.

## Comandos

| Comando                           | Uso                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`                     | Servidor de desarrollo con recarga automática.                                      |
| `npm run lint`                    | ESLint; los avisos también hacen fallar la comprobación.                            |
| `npm run typecheck`               | Genera tipos de rutas y comprueba TypeScript sin emitir código.                     |
| `npm run format:check`            | Comprueba el formato de los archivos del proyecto.                                  |
| `npm run format`                  | Aplica Prettier.                                                                    |
| `npm run build`                   | Genera la compilación de producción.                                                |
| `npm run start`                   | Sirve la compilación generada previamente.                                          |
| `npm test`                        | Pruebas unitarias de conexión, autenticación, usuarios y ubicaciones.               |
| `npm run test:db`                 | Pruebas del diagnóstico B03, sin necesitar DB.                                      |
| `npm run test:integration`        | Migraciones y servicios de dominio en PostgreSQL temporal.                          |
| `npm run test:e2e`                | Flujos Playwright contra un servidor y una DB aislados.                             |
| `npm run auth:setup-dev`          | Prepara cuenta, secreto y rol PostgreSQL restringido locales.                       |
| `npm run users:setup-dev`         | Prepara el administrador local y los permisos PostgreSQL de la aplicación.          |
| `npm run auth:provision-dev-user` | Crea una credencial local. Lee la contraseña por stdin.                             |
| `npm run db:generate`             | Regenera el cliente Prisma, sin conectarse a PostgreSQL.                            |
| `npm run db:validate`             | Valida el esquema Prisma.                                                           |
| `npm run db:migrate`              | Aplica las migraciones versionadas mediante `DIRECT_URL`.                           |
| `npm run db:migrate:status`       | Consulta el estado de las migraciones.                                              |
| `npm run db:seed`                 | Prepara la organización, los roles, los permisos y el centro inicial en desarrollo. |

Para verificar la base:

```sh
npm ci
npm run lint
npm run typecheck
npm run format:check
npm test
npm run test:db
npm run build
npm run start
```

Comprueba estos pasos tanto con `npm run start` como con `npm run dev`:

1. Sin sesión, abre `/` y `/dashboard`: deben terminar en `/login`, sin contenido
   del panel. Con la preparación B05 completada, inicia sesión con la cuenta
   local. Deben aparecer «Vista general», el estado vacío y el título
   «Dashboard | Bitácora». Recarga para comprobar que conservas la sesión.
2. A 1280 px, verifica el panel lateral, la cabecera y la ruta «Inicio / Dashboard».
   El enlace Dashboard indica la página actual; las secciones próximas son texto,
   sin enlaces a pantallas inexistentes.
3. A 360 y 768 px, abre el menú con el botón «Abrir menú de navegación». Comprueba
   que puedes recorrerlo con Tab y Shift+Tab sin que el foco salga del menú.
   Desplaza la navegación para llegar a las últimas secciones.
4. Cierra con Escape y con «Cerrar menú»; el foco debe volver al botón de apertura.
   Vuelve a abrirlo y selecciona Dashboard: también debe cerrarse.
5. Usa «Saltar al contenido» con el teclado. Comprueba el foco visible y que no
   haya desbordamiento horizontal en los tres anchos.
6. Pulsa «Cerrar sesión» y vuelve a `/dashboard`: debes terminar en `/login`.
   Comprueba también el error al introducir una contraseña incorrecta y el estado
   de envío pendiente, sin mensajes internos ni errores de hidratación.

Estos pasos requieren la DB y la cuenta local de B05. La prueba manual de la
sección B06 cubre la gestión de usuarios.

B03 incluye `npm run test:db`, con pruebas del diagnóstico mediante el runner de
Node.js: configuración, selección de variable, bloqueo de producción, TLS y
fallos de conexión sin revelar credenciales. B01 y B02 no introducen reglas de
dominio; B02 se verifica con comprobaciones focalizadas del navegador. B04 incorpora
Vitest y B05 incorpora Playwright. El login incluye validación, envío pendiente,
error y transición de éxito; el dashboard conserva su estado vacío y verifica la
identidad en servidor.

## Estructura y decisiones de B01

- Una aplicación en la raíz, con npm y `package-lock.json` para instalaciones
  reproducibles.
- App Router en `src/app/` y alias `@/*` hacia `src/*`, siguiendo la
  [instalación oficial de Next.js](https://nextjs.org/docs/app/getting-started/installation).
- `src/app/layout.tsx` define idioma, metadatos y estilos globales;
  `src/app/page.tsx` redirige al panel desde B02.
- Las futuras funcionalidades se organizarán por dominio en `src/modules/`, según
  la especificación. Las carpetas se crearán cuando tengan implementación.
- Se conservan los valores estables de Next.js y React seleccionados por el
  generador oficial. Las versiones exactas instaladas quedan en el lockfile.
- `typecheck` ejecuta `next typegen` antes de `tsc` para funcionar también desde
  una instalación limpia, sin depender de haber arrancado el servidor.
- `next-env.d.ts` lo genera Next.js y se ignora para evitar cambios entre
  desarrollo y build. `agentRules: false` evita que `next dev` modifique el
  `AGENTS.md` propio del proyecto.
- ESLint usa configuración plana y se ejecuta por separado del build. Prettier
  conserva sin reformatear la documentación previa del proyecto, enumerada en
  `.prettierignore`.
- Se conserva ESLint 9, la versión compatible con los plugins de React,
  accesibilidad e imports de `eslint-config-next` seleccionados por el generador.
  npm avisa que esa rama está fuera de soporte; actualizar a ESLint 10 requiere
  que esos plugins declaren compatibilidad. No se fuerzan peer dependencies.
- Se usan fuentes del sistema; el build no descarga tipografías. Tailwind y
  shadcn/ui corresponden a B02.

## Estructura y decisiones de B02

- Tailwind CSS 4 con PostCSS, siguiendo su
  [guía oficial para Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs).
  Los tokens de color, espaciado y tipografía están en `src/app/globals.css`.
- shadcn/ui se inicializó con el preset Nova y primitivas Radix, siguiendo la
  [instalación para proyectos existentes](https://ui.shadcn.com/docs/installation/next).
  Solo se generaron botón, sheet y breadcrumb en `src/components/ui/`. Se adaptó
  el texto accesible al español; las utilidades pasan por `src/lib/utils.ts`.
  `shadcn` se conserva como dependencia de desarrollo por sus variantes CSS y
  para mantener los componentes con su CLI.
- `src/app/(dashboard)/layout.tsx` mantiene la estructura como componente de
  servidor. En B02 la interacción propia de cliente es el menú móvil en
  `src/components/layout/mobile-navigation.tsx`; Sheet gestiona el diálogo modal,
  Escape, foco atrapado y retorno de foco.
- `src/config/navigation.ts` define las secciones compartidas por ambas
  presentaciones. Solo `/dashboard` está disponible. Al incorporar nuevas rutas
  habrá que actualizar también los breadcrumbs y el cálculo de página activa.
- Se conserva una paleta clara con sidebar oscuro y fuentes del sistema. El
  generador proponía una fuente de Google; se retiró para mantener builds
  independientes de descargas de tipografías. No hay selector de temas.
- `.gitignore` limita la antigua exclusión Python `lib/` a `/lib/` para poder
  versionar `src/lib/`. No hay cambios de esquema ni servicios provisionados.

## PostgreSQL de desarrollo (B03)

Por indicación del usuario se prepara primero PostgreSQL local; la aceptación de
DB remota de SPEC B03 sigue pendiente. B04 añade la persistencia descrita más abajo.
Supabase ofrece tanto [servicio remoto como desarrollo local con Docker](https://supabase.com/docs/guides/local-development).
Para este batch basta un contenedor de PostgreSQL, sin Auth ni Storage.

Requiere Docker Engine activo, Docker Compose v2 y permiso para usar el servicio.
Desde la raíz del repositorio:

```sh
cp .env.example .env.local # Solo si todavía no existe: conserva tu configuración.
npm run db:up
npm run db:check
npm run db:check -- --direct
npm run test:db
```

El diagnóstico debe imprimir «conexión DATABASE_URL verificada (SELECT 1)» y
terminar con código cero; la segunda ejecución comprueba `DIRECT_URL`. Solo
consulta una constante, sin crear ni modificar datos. La configuración local usa
credenciales ficticias de desarrollo: si cambias `POSTGRES_PASSWORD`, actualiza
ambas URLs con la misma contraseña, codificando los caracteres especiales para
URL. La imagen solo aplica esas credenciales al inicializar un volumen nuevo;
cambiarlas en el archivo no cambia la contraseña de una DB existente.

Si Linux informa `permission denied` al acceder a Docker, inicia el servicio con
los permisos de tu instalación; por ejemplo:

```sh
sudo docker compose --env-file .env.local up -d --wait postgres
```

Después, `npm run db:check` puede ejecutarse como usuario normal. No hace falta
usar sudo para npm ni cambiar permisos del socket de Docker.

`compose.yaml` usa PostgreSQL 17 Alpine, una rama estable mantenida, con puerto
`54329` publicado únicamente en loopback y volumen `bitacora-dev_postgres-data`.
Se elige un puerto distinto al habitual para evitar interferir con otras bases
locales. Los timestamps de la sesión usan UTC. Para detenerlo:

```sh
npm run db:down
```

Este comando conserva el volumen. No añadas `-v` si necesitas conservar los datos.
El usuario inicial es administrador únicamente de este contenedor de desarrollo.
La separación de conexiones y sus límites se describen en B04.

El diagnóstico carga `.env.local` con `@next/env`, exige `APP_ENV=development` o
`staging`, rechaza `NODE_ENV=production` y limita conexión y consulta a cinco
segundos cada una. No imprime URLs ni mensajes crudos del driver. Estas marcas
previenen usos accidentales: las credenciales deben corresponder al entorno
correcto. El build y las páginas siguen funcionando sin DB. B04 comparte la
validación de URL y TLS con el diagnóstico; `pg` pasa a runtime como driver del
adaptador Prisma, sin añadir otro repositorio de persistencia.

### Conexión remota pendiente

Al disponer de un proyecto de desarrollo, configura `DATABASE_URL` con su URL de
aplicación y `DIRECT_URL` con la administrativa. No hay proveedor contratado ni
recurso remoto creado. Consulta la [guía de conexión de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
para elegir conexión directa o pooler según red y entorno; una conexión de sesión
puede ser alternativa a la directa cuando no haya IPv6. Desde B04,
`prisma.config.ts` selecciona `DIRECT_URL` explícitamente.

Para remoto, usa `sslmode=verify-full`. El diagnóstico solo permite desactivar TLS
en `localhost`, `127.0.0.1` o `::1`. Si el proveedor requiere una CA adicional,
descarga su certificado oficial y configura `NODE_EXTRA_CA_CERTS` con la ruta del
archivo al ejecutar Node; no desactives la validación. No combines parámetros
`sslcert`, `sslkey` o `sslrootcert` en la URL: [pg puede reemplazar la configuración TLS](https://node-postgres.com/features/ssl).
Ejecuta ambos diagnósticos para verificar cada ruta real. Guarda credenciales en
`.env.local` ignorado por Git o en el gestor de secretos del entorno; nunca en
variables `NEXT_PUBLIC_`.

## Prisma y primera migración (B04)

Se fija Prisma **7.10.1** en CLI, cliente y adaptador PostgreSQL. Se mantiene la
rama estable 7 porque [Prisma 8 sigue siendo candidata](https://www.prisma.io/docs/orm/release-status).
Se usan el generador `prisma-client` y la configuración correspondientes a
[ORM 7](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators).
El cliente generado en `src/generated/prisma/` se ignora en Git y se reconstruye
en `npm ci` mediante `postinstall`; ni la generación ni el build necesitan DB o
credenciales. `prisma.config.ts` carga el entorno como Next.js y permite generar
sin `DIRECT_URL`; los comandos que conectan sí la necesitan.
El paquete declara ESM para que Node.js 24 interprete los módulos TypeScript
compartidos con los scripts sin detección ambigua del formato.

Con el PostgreSQL de B03 activo y `.env.local` ya configurado:

```sh
npm run db:generate
npm run db:validate
npm run db:migrate
npm run db:migrate:status
npm run db:seed
npm run db:seed
npm run test:integration
```

La primera migración crea `Organization` con UUID generado en PostgreSQL, código
único, nombre, estado `ACTIVE`/`INACTIVE` y timestamps con zona horaria. El SQL
inicial está envuelto en una transacción. B05 incorpora la identidad y sus tablas
de autenticación. B06 usa la organización de la sesión para acotar la gestión
de usuarios y añade sus roles y permisos iniciales.

El seed requiere `APP_ENV=development`, rechaza `NODE_ENV=production` y usa
`DIRECT_URL`. Crea la organización con código `BITACORA_DEMO` si no existe y
completa su catálogo de roles y permisos de sistema. Repetirlo conserva el ID,
nombre, estado y timestamps de la organización. Las cuentas de acceso se preparan
por separado.
El [seed de ORM 7](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding)
es explícito: ninguna página, arranque o migración lo ejecuta automáticamente.
El adaptador posee su pool y `$disconnect()` lo cierra también ante errores.

La integración carga `.env.local` antes de que Vitest active su entorno de test.
Exige desarrollo y conexión en loopback; crea una DB `bitacora_test_<uuid>` con
`DIRECT_URL`, aplica dos veces las migraciones y comprueba UUID, unicidad,
persistencia, timestamps e idempotencia sin sobrescribir ediciones. Al terminar
elimina solo esa DB. La cuenta local necesita `CREATEDB`, disponible en el
administrador de B03. No usa `migrate reset`, SQLite ni la DB de desarrollo como
destino de las pruebas. No requiere una shadow DB: se aplica SQL versionado con
`migrate deploy`. Si el proceso se interrumpe forzosamente, puede quedar su DB
temporal; revisa su nombre antes de limpiarla manualmente.

`src/db/client.ts` expone `getDatabase()`, exclusivo del servidor. Crea un único
cliente al solicitarlo y lo reutiliza entre recargas; importar el módulo no
conecta. Los futuros repositorios accederán por esta entrada usando
`DATABASE_URL`. La CLI y el seed usan exclusivamente `DIRECT_URL`, sin fallback.
Se conserva el TLS verificado de B03 y se configura UTC para las conexiones.

En B04 ambas URLs conservaban el administrador local de B03. B05 incorpora
`auth:setup-dev` para separar `DATABASE_URL` con un rol restringido y reservar
`DIRECT_URL` a migraciones y preparación. No copiar las credenciales de ejemplo a
otros entornos; los permisos de PostgreSQL no sustituyen la autorización de aplicación.

Se aplica un override acotado a `@prisma/config` para usar `effect` 3.22.5 y
corregir el aviso ReDoS de su versión transitiva original. CLI, generación,
migración y seed se verifican con ese parche; no se fuerza una versión mayor.

Para crear futuras migraciones, revisar primero el diff del esquema y generar
SQL con la CLI instalada. Versionar el SQL revisado junto al esquema y aplicarlo
mediante `npm run db:migrate`; no usar `db push` para sustituir el historial.

## Autenticación local (B05)

Se usa **NextAuth 4.24.15 estable**, compatible con Next.js 16 y React 19, con el
[proveedor Credentials](https://next-auth.js.org/providers/credentials) y la
[integración de servidor de la rama 4](https://next-auth.js.org/configuration/nextjs).
Se conserva un único PostgreSQL local. Las credenciales se verifican mediante
Argon2id; NextAuth gestiona cifrado de tokens, cookies y CSRF. No se usa la rama
beta de NextAuth ni se requiere un servicio Supabase Auth adicional.

Con PostgreSQL activo y `.env.local` de B03 configurado:

```sh
npm run db:migrate
npm run db:seed
npm run auth:setup-dev
npm run dev
```

Abre <http://localhost:3000/login>. El comando prepara la cuenta
`desarrollo@bitacora.local` en `BITACORA_DEMO`, con contraseña aleatoria guardada
en `.bitacora-dev-auth.json` en la raíz, ignorado por Git y con permisos `0600`.
Abre ese archivo localmente para consultar la contraseña; el comando no la
imprime. No hay contraseña compartida o versionada. Repetir el comando conserva
la identidad, contraseña y secreto existentes; no reactiva usuarios ni cambia
su organización. Si se interrumpe una preparación, puede reutilizar las
credenciales locales ya guardadas sin restablecer una identidad existente.

La preparación modifica únicamente `DATABASE_URL`, y añade `AUTH_SECRET` y
`NEXTAUTH_URL` si faltan o el secreto no alcanza el mínimo; conserva el resto de
`.env.local` y restringe sus permisos a `0600`. `DIRECT_URL` permanece intacta.
Reinicia `npm run dev` si estaba abierto antes de preparar el entorno.

`bitacora_app` es el rol PostgreSQL de runtime. B05 le concede lectura de
organizaciones, usuarios y hashes, así como lectura e inserción y actualización
de sesiones y límites de login. Las migraciones y el seed usan la cuenta
administrativa. La preparación comprueba que el rol carece de atributos elevados
y de permisos para crear tablas o actualizar credenciales. Para habilitar la
gestión de usuarios, sigue la preparación de B06. Si ya hay
una cuenta de runtime personalizada o un rol homónimo con permisos elevados,
falla sin restablecer su contraseña. Este rol técnico no es un rol RBAC.

`AUTH_SECRET` debe ser aleatorio y tener al menos 32 caracteres. El comando local
genera 48 bytes aleatorios. `NEXTAUTH_URL` define el origen canónico, sin rutas ni
credenciales: HTTP solo se admite en loopback con `APP_ENV=development`; staging
y producción requieren HTTPS y cookies Secure. Los secretos son exclusivos del
servidor. Sin configuración válida, el login queda deshabilitado, el panel
redirige a `/login` y los endpoints de autenticación responden de forma controlada.

`src/auth/` encapsula NextAuth y la configuración. El proxy comprueba el token
en `/dashboard`, `/users` y `/roles`. `requireAccess()` comprueba en servidor la
sesión persistida, su vencimiento y el estado actual del usuario y su
organización. React comparte esa lectura dentro de una petición. El dashboard
es dinámico y en esta etapa muestra la vista general a las cuentas con sesión
activa.

El esquema añade `User` mínimo vinculado a `Organization`, `PasswordCredential`,
`AuthSession` y `LoginThrottle`. B06 amplía ese modelo para la gestión de usuarios.
El email se normaliza y es único globalmente
en esta fase: una identidad pertenece a una organización. PostgreSQL respalda
unicidad, normalización y relaciones; `Person` se incorporará cuando corresponda.

Las sesiones tienen un máximo absoluto de ocho horas, aunque NextAuth renueve
la cookie. Logout es POST con CSRF y revoca la sesión actual en PostgreSQL antes
de devolver éxito: copiar de nuevo una cookie cerrada no recupera el acceso.
Si falla la revocación, el handler devuelve error, conserva la cookie y permite
reintentar. El cierre de sesión afecta a la sesión actual. El cliente solo recibe
identidad básica, sin hashes ni tokens.

El login limita a diez intentos por email normalizado cada quince minutos,
incluyendo intentos concurrentes y correctos. Los mensajes no distinguen usuario
inexistente, desactivado o contraseña incorrecta. Las redirecciones solo admiten
`/dashboard` y `/login` del origen configurado. La cuenta local permite entrar al
panel. La gestión de usuarios requiere los permisos de B06.

Para verificar el flujo con cuentas y DB temporales:

```sh
npm test
npm run test:db
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

Si usas Chrome ya instalado, puedes omitir su descarga y ejecutar, por ejemplo:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/google/chrome/chrome npm run test:e2e
```

E2E requiere el build previo y un puerto `3105` libre. Crea una DB local aleatoria,
cuentas de prueba con distintos permisos y un secreto efímero. Comprueba login,
recarga, logout, replay de cookies, caducidad, estado, CSRF, teclado, estados de
envío/error y ausencia de desbordamiento a 360, 768 y 1280 px. La prueba de fallo
de logout bloquea solo una fila de su DB temporal y comprueba que no se anuncie
éxito si PostgreSQL no confirma la revocación. Se eliminan las DBs al terminar.
Las capturas quedan en `test-results/`, ignorado por Git; no se generan trazas con
contraseñas o cookies. Los tests no usan la cuenta local persistente.

Antes de exponer el servicio a Internet quedan pendientes el despliegue seguro y
el hardening de B55: límites adicionales en el perímetro y política de limpieza
de registros técnicos de sesiones e intentos. Registro público, recuperación de
contraseña, SSO y gestión de cuentas no forman parte de B05.

## Gestión de usuarios (B06)

Para un entorno nuevo, completa primero la preparación de PostgreSQL y
autenticación de B05. Con PostgreSQL en ejecución, aplica las migraciones y
habilita la cuenta local como administradora de usuarios.

```sh
npm run db:migrate
npm run users:setup-dev
npm run dev
```

`users:setup-dev` usa la cuenta guardada en `.bitacora-dev-auth.json`, le asigna
el rol `ADMIN` en `BITACORA_DEMO` y habilita en `bitacora_app` la lectura de RBAC
y los cambios autorizados en usuarios, roles y asignaciones. Si ya preparaste la cuenta de B05, puedes pasar
directamente a estos comandos.

1. Inicia sesión con el administrador local. Abre **Usuarios** en el menú y
   comprueba que puedes buscar por nombre o correo y filtrar por estado.
2. Crea un usuario de prueba, abre su ficha y edita su nombre o correo. Busca
   un término que no coincida para comprobar el estado vacío.
3. Desactiva el usuario y comprueba que aparece al filtrar por **Inactivos**.
   Reactívalo desde su ficha y verifica que vuelve a **Activos**.
4. Para comprobar el acceso de esa cuenta, habilita su credencial mientras esté
   activa. Usa un correo de prueba propio en lugar del que aparece en el ejemplo.

   ```sh
   npm run auth:provision-dev-user -- prueba@example.test
   ```

   Introduce una contraseña de prueba de 12 a 256 caracteres por stdin y
   termina la entrada con `Ctrl+D`. La terminal puede mostrar lo que escribes.
   Inicia sesión con esa cuenta en una ventana privada y abre `/users`.
   Debe aparecer una denegación de acceso. Desactiva la cuenta desde la sesión
   administrativa y comprueba que la ventana privada vuelve a pedir el login al
   cargar el panel, incluso después de reactivar la cuenta.

El alta en la interfaz crea el usuario. La credencial se habilita por separado
con el comando de desarrollo. Cambiar el correo o desactivar una cuenta revoca
sus sesiones en la misma transacción. La reactivación requiere un nuevo login.
El servidor verifica `user.view` para consultar y `user.manage` para guardar
cambios, siempre dentro de la organización de la sesión.

## Roles y permisos (B07)

Con PostgreSQL local activo y la cuenta de B05 preparada, aplica la migración y
completa el catálogo y los privilegios del administrador.

```sh
npm run db:migrate
npm run db:seed
npm run users:setup-dev
npm run dev
```

1. Inicia sesión como administrador y abre **Roles**. El seed incluye
   Administrador, Gestor de activos, Aprobador, Auditor y Consulta. Sus
   permisos se definen al preparar la organización.
2. Crea un rol personalizado, abre su ficha y añade **Consultar roles y
   permisos**. Comprueba que `role.view` aparece en su lista.
3. Abre la ficha de una cuenta de prueba en **Usuarios**, busca el rol en
   **Roles de la cuenta** y asígnalo. En otra sesión, abre `/roles` con esa
   cuenta y comprueba que puede consultar el catálogo.
4. Retira el rol y recarga `/roles` en la sesión de prueba. Debe aparecer
   **Acceso restringido** si ningún otro rol concede el permiso.

El servidor resuelve los permisos vigentes en cada consulta y mutación. Un
gestor puede delegar únicamente permisos que ya tiene. Los cambios de roles
y de estado de usuarios se serializan por organización para conservar una cuenta
administradora activa y con credencial cuando se retira acceso. Las asignaciones
de B07 cubren toda la organización. El alcance por ubicación se incorporará
cuando exista el modelo de ubicaciones y se pueda verificar en servidor.

## Servicio de permisos (B08)

`src/modules/permissions/service.ts` contiene `can(context, permission)` y
`assertPermission(context, permission)`. `authorize()` vuelve a consultar
la sesión y sus permisos efectivos, verifica los permisos requeridos y devuelve
la organización autorizada para acotar la consulta. Los servicios de escritura
de usuarios y roles autentican y autorizan la operación, esperan el bloqueo de
esa organización y vuelven a comprobar el acceso dentro de la transacción.

| Flujo                                            | Permisos requeridos                 |
| ------------------------------------------------ | ----------------------------------- |
| Listar o consultar usuarios                      | `user.view`                         |
| Crear, editar, activar o desactivar usuarios     | `user.manage`                       |
| Consultar el catálogo de roles                   | `role.view`                         |
| Crear roles o cambiar sus permisos               | `role.manage`                       |
| Consultar, asignar o retirar roles de una cuenta | `user.view` y `role.manage`         |
| Consultar o seleccionar centros                  | `location.view`                     |
| Crear o editar centros                           | `location.view` y `location.manage` |

Para probar el acceso, usa una sesión privada. Abre `/users` y `/roles` sin
sesión para comprobar la redirección al login. Entra con una cuenta de prueba
que solo tenga `user.view`. Debe poder consultar `/users`, y las rutas
`/users/new` y `/roles` deben mostrar **Acceso restringido**. Con un administrador
en otra ventana, concede y luego retira `role.view` mediante B07. Recarga
`/roles` en la sesión de prueba después de cada cambio y verifica que el acceso
refleja el permiso vigente.

## Organización activa (B09)

El seed local prepara `BITACORA_DEMO`. La organización activa es la que está
asociada a la cuenta autenticada en PostgreSQL. El contexto de acceso expone
su UUID como `organizationId` y su nombre y código en `organization`. Las
consultas y escrituras de usuarios y roles usan ese UUID para acotar los datos.
Si la organización está inactiva, se deniega el acceso al panel.

Para comprobarlo en local, inicia sesión con la cuenta preparada por
`npm run auth:setup-dev`. El encabezado debe mostrar **Organización de desarrollo**
si conservas el nombre inicial del seed. Abre **Usuarios** o **Roles** para
comprobar que se mantiene el mismo contexto al navegar. Si el entorno de pruebas
dispone de una cuenta en una segunda organización, abre una sesión privada con
esa cuenta y verifica que el encabezado muestra la organización que le corresponde.

## Centros (B10)

Con PostgreSQL local activo y la cuenta de B05 preparada, aplica la migración,
crea los datos iniciales y habilita los permisos de la aplicación.

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run users:setup-dev
npm run dev
```

1. Entra como administrador y abre **Centros**. El seed añade **Centro principal**
   a la organización de desarrollo cuando todavía no tiene centros.
2. Selecciona **Crear centro**. Introduce el nombre, un código y, si corresponde,
   la dirección. El código se guarda en mayúsculas y es único en la
   organización. Admite hasta 32 caracteres, empieza con una letra o un número
   y puede contener guiones o guiones bajos.
3. En la ficha, edita el nombre o la dirección y guarda. Regresa al listado,
   filtra por nombre, código o estado y usa **Abrir centro activo** para abrir
   la ficha de un centro de la página filtrada.
4. Cambia el estado a **Inactivo** y guarda. El filtro **Inactivos** conserva
   la ficha y permite abrirla para reactivar el centro. El selector ofrece
   los centros activos.

Las lecturas usan `location.view`. Las escrituras también requieren
`location.manage`. El servidor toma la organización de la sesión validada y
verifica que el centro pertenezca a ella. La versión de la ficha evita que una
edición antigua sobrescriba una más reciente.

## Ubicaciones (B11)

Con PostgreSQL local activo y el administrador preparado, regenera el cliente,
aplica la migración y actualiza los permisos de la cuenta PostgreSQL de la aplicación.

```sh
npm run db:generate
npm run db:migrate
npm run users:setup-dev
npm run dev
```

1. En **Ubicaciones**, selecciona **Crear ubicación** y elige un centro activo.
   Registra un edificio como **Raíz del centro** y guarda.
2. Abre **Crear ubicación subordinada** desde la ficha del edificio, registra
   un piso y guarda. Crea una sala bajo el piso. También puedes buscar la
   ubicación superior por nombre o código desde el formulario.
3. En el listado, filtra por centro o estado. Abre una ficha, guarda una edición
   y comprueba el mensaje de éxito.
4. Intenta desactivar el centro mientras tiene ubicaciones activas. En las
   fichas, desactiva primero la sala, después el piso y por último el edificio.
   Comprueba que siguen disponibles al filtrar por **Inactivas**. Reactívalas
   en el orden inverso con el centro activo.

La profundidad de la jerarquía es flexible. El código se normaliza a mayúsculas
y es único dentro de cada centro. El centro se fija al crear la ubicación y el
padre puede cambiar dentro del mismo centro. El servidor exige `location.view`
para consultar y también `location.manage` para guardar. Las asignaciones
actuales cubren toda la organización.

## Árbol de ubicaciones (B12)

1. En **Ubicaciones**, elige un centro y pulsa **Explorar jerarquía**. Abre el
   edificio, el piso y la sala. Usa Tab y Enter para expandir y contraer. El
   nombre y el código de cada ubicación enlazan a su ficha.
2. Abre una ubicación y, en **Ubicación superior**, explora otra rama o busca
   por nombre o código. Comprueba la ruta completa antes de guardar. Al editar,
   el selector omite la ubicación actual y sus descendientes.
3. Usa **Dejar en la raíz** para quitar la ubicación superior. Guarda y recarga
   la ficha para verificar el cambio. Elige otro centro y vuelve a abrir el
   árbol para consultar su jerarquía.

El árbol carga páginas de ubicaciones por rama. Permite consultar también las
inactivas. El selector ofrece padres activos del centro y el servidor vuelve
a validar la selección al guardar. B12 utiliza la migración de B11.

## Categorías de activos (B13)

Para actualizar un entorno local preparado hasta B12, ejecuta:

```sh
npm run db:generate
npm run db:migrate
npm run users:setup-dev
```

La preparación local concede a `bitacora_app` lectura, inserción y actualización
de categorías y actualiza los permisos del administrador. Puedes conceder
`category.view` a un rol de consulta desde **Roles**. Para guardar cambios se
requieren `category.view` y `category.manage`.

1. Abre **Inventario → Categorías**, crea una categoría con nombre y código y
   deja vacía la categoría superior.
2. Crea una segunda categoría, busca la primera por código en **Categoría
   superior** y selecciónala antes de guardar. El listado permite filtrar por
   nombre, código y estado. El selector pagina los resultados y, al editar,
   omite la categoría actual y sus descendientes.
3. Intenta desactivar la categoría superior. Desactiva primero la subcategoría
   y vuelve a intentarlo. Para reactivar ambas, empieza por la superior.
4. Entra con un rol que solo tenga `category.view`, abre una ficha e intenta
   entrar a `/categories/new` para comprobar el acceso de solo lectura.

El código se normaliza a mayúsculas y es único por organización. La jerarquía
admite varios niveles. El servicio bloquea cambios incompatibles en la misma
organización y pide recargar si se intenta guardar una versión anterior.

## Personas (B14)

Con PostgreSQL local activo, actualiza el esquema y los permisos del administrador:

```sh
npm run db:generate
npm run db:migrate
npm run users:setup-dev
npm run dev
```

Abre **Inventario → Personas** (`/people`). Puedes crear una persona sin cuenta
con nombre y apellidos, y añadir número de empleado, correo, teléfono,
departamento y puesto opcionales. El número de empleado es una referencia de
búsqueda, admite duplicados y no se convierte automáticamente a mayúsculas.

Prueba manual:

1. Crea una persona y edita su departamento. Comprueba los mensajes de éxito.
2. Búscala por nombre completo o número de empleado y filtra por estado.
3. En **Persona responsable**, busca una persona activa, selecciónala y pulsa
   **Confirmar selección**: se valida otra vez en servidor y se abre su ficha.
4. Desactívala y comprueba que desaparece del selector. Desde el listado de
   inactivas, abre su ficha y reactívala. No se elimina su información.
5. Desde **Roles**, concede solo `person.view` a una cuenta de prueba. Puede
   consultar y seleccionar, pero no crear ni guardar cambios. La gestión exige
   también `person.manage`.
6. Abre una ficha en dos pestañas, guarda en una y después en la otra: la segunda
   debe pedir recargar para evitar sobrescribir la primera edición.

`Person` y `User` son independientes. La relación opcional `User.personId` exige
la misma organización; B14 no incorpora un flujo para vincular cuentas. Cambiar
el estado de una persona no altera cuentas ni sesiones. El selector devuelve
solo identificador, nombre, apellidos y número de empleado. La relación con
activos se incorporará en B16–B17; confirmar aquí solo abre la ficha y no guarda
una asignación. El futuro servicio de asignación deberá validar de nuevo la
persona dentro de su propia transacción.

Las pruebas de Personas están incluidas en `npm test`, `npm run test:integration`
y `npm run test:e2e`. Integración y E2E usan bases temporales independientes de
los datos de desarrollo.

Para repetir únicamente los escenarios de navegador de Personas, usa
`npm run test:e2e -- tests/e2e/people.spec.ts`; conserva la preparación y la base
aislada del runner. Si usas Chrome instalado, configura
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` según `playwright.config.ts`.

## Proveedores (B15)

Con PostgreSQL local activo, prepara el catálogo y los permisos del administrador:

```sh
npm run db:generate
npm run db:migrate
npm run users:setup-dev
npm run dev
```

Abre **Inventario → Proveedores** (`/suppliers`). El nombre es obligatorio; la
identificación fiscal, correo, teléfono y dirección son opcionales. La
identificación fiscal conserva su formato y admite duplicados; no se impone una
validación fiscal específica de país. Los textos opcionales vacíos se guardan
como null. Los proveedores se conservan al desactivarlos y pueden reactivarse.

Prueba manual:

1. Crea **Proveedor de prueba** con identificación **DEMO-01**. Edita su dirección
   y comprueba el mensaje de éxito. Prueba también una ficha sin datos opcionales.
2. Búscala por nombre y por identificación fiscal. Prueba filtros de estado y,
   cuando haya más de 20 fichas, la paginación.
3. En **Proveedor activo**, busca **DEMO-01**, selecciónalo y pulsa **Confirmar
   selección**. Se valida su estado en servidor y se abre su ficha.
4. Desactívalo. Comprueba que desaparece del selector y sigue disponible en el
   listado de inactivos. Abre su ficha desde ese listado y reactívalo.
5. En **Roles**, concede solo `supplier.view` a una cuenta de prueba. Puede
   consultar y seleccionar, pero `/suppliers/new` restringe el acceso y la ficha
   no permite guardar. La gestión requiere también `supplier.manage`.
6. Abre una ficha en dos pestañas y guarda desde ambas: la segunda edición debe
   pedir recargar para no sobrescribir la primera.

El catálogo y todas sus acciones se limitan a la organización autenticada. El
selector entrega únicamente ID, nombre e identificación fiscal. La confirmación
abre una ficha; la relación con activos se incorporará en B16–B17 y deberá validar
el proveedor activo dentro de su propia transacción.

Las pruebas se incluyen en `npm test`, `npm run test:integration` y
`npm run test:e2e`. Para repetir solo Proveedores en móvil, tableta y escritorio:

```sh
npm run test:e2e -- tests/e2e/suppliers.spec.ts
```

El runner prepara una base aislada y requiere el build actualizado. Para usar
Chrome instalado, configura `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` como indica
`playwright.config.ts`.

## Modelo base de activos (B16)

B16 añade la tabla `Asset` y sus relaciones, todavía sin pantallas ni acciones de
creación. El formulario corresponde a B17, la numeración automática a B18 y el
listado a B19. No se habilitan altas operativas, traslados ni bajas.

Con PostgreSQL local activo:

```sh
npm run db:generate
npm run db:validate
npm run db:migrate
npm run db:migrate:status
npm run test:integration -- --no-file-parallelism
```

Las pruebas de integración usan bases temporales. La actualización conserva los
usuarios, sesiones y catálogos existentes; no crea activos de demostración en la
base de desarrollo. En B16 no se concedieron permisos sobre `Asset` al rol `bitacora_app`. B17 añade
SELECT e INSERT para el flujo autorizado de creación, sin UPDATE ni DELETE.

Contrato del modelo:

- UUID interno y `publicId` UUID aleatorio independiente, único globalmente.
  Este último no concede acceso; la resolución de URLs/QR se implementará después.
- Organización, categoría, ubicación y actores de creación y actualización
  obligatorios, con FKs que exigen la misma organización. Responsable y proveedor
  son opcionales y se comprueban con la misma regla. Las referencias no se borran
  en cascada. El actor inicial de actualización será el creador al guardar en B17.
- Solo estado `DRAFT` por ahora. El número es nullable en borradores, único por
  organización cuando existe, y nunca una cadena vacía. B18 numerará los borradores
  y endurecerá la obligatoriedad. El CHECK de número para estados distintos de
  DRAFT se conserva para los batches que amplíen el enum.
- Dinero en `Decimal(19,4)`, sin punto flotante: hasta 15 dígitos enteros y 4
  decimales. Se rechazan importes negativos y NaN. Precio y moneda se informan
  juntos; la moneda usa tres letras mayúsculas, sin asumir una moneda por defecto
  ni afirmar que esa validación sintáctica compruebe un catálogo ISO completo.
  PostgreSQL ajusta la escala decimal; B17 deberá rechazar entradas con más de
  cuatro decimales antes de persistir, en lugar de depender de su redondeo.
- Compra y fin de garantía son días civiles (`DATE`), que no cambian al convertir
  zonas horarias. `createdAt` y `updatedAt` son instantes UTC (`TIMESTAMPTZ`).
- `version` comienza en cero y queda disponible para futuros servicios con control
  de concurrencia; el esquema no la incrementa por sí solo. Prisma gestiona
  `updatedAt` en escrituras de cliente; no se añade un trigger para SQL externo.

La migración incluye CHECKs de integridad que Prisma no expresa en su modelo;
no sustituir el historial SQL por `db push`. Validar que los catálogos estén activos
y autorizar la creación será responsabilidad del servicio de B17 dentro de una
transacción: una FK comprueba pertenencia y existencia, no permisos ni actividad.

## Creación de activos (B17)

Con PostgreSQL activo y las migraciones de B16 aplicadas:

```sh
npm run db:generate
npm run db:migrate
npm run users:setup-dev
npm run dev
```

Abre **Inventario → Crear activo** (`/assets/new`). Introduce el nombre y selecciona
una categoría y ubicación activas. El selector muestra la jerarquía y el centro
para distinguir ubicaciones. Puedes añadir serie, fabricante, modelo, factura,
descripción, responsable, proveedor, compra y garantía.

**Guardar borrador** crea un DRAFT; no ejecuta un alta, traslado ni asignación.
La confirmación muestra los datos persistidos, su identificador y **Pendiente de
numeración**. B18 emitirá los números, B19 permitirá listar y B21 consultar la
ficha. B17 no enlaza a pantallas de activos aún inexistentes.

La creación exige `asset.view`, `asset.create`, `category.view` y `location.view`.
Usar responsable o proveedor requiere además `person.view` o `supplier.view`.
Si falta uno de estos permisos opcionales, puedes guardar sin ese dato. Los roles
existentes no reciben permisos adicionales automáticamente; el administrador
puede delegarlos desde Roles. La organización y actores se obtienen de la sesión.

El servidor revalida todos los IDs y estados dentro de la transacción de creación,
con el mismo bloqueo organizacional de los catálogos. No confía en la selección
previa ni acepta estado, número, identificadores o actores enviados por el cliente.
La confirmación no expone datos de contacto de personas o proveedores.

Introduce importes como texto decimal con punto, hasta 15 dígitos enteros y 4
decimales, junto a una moneda de tres letras mayúsculas. No se redondean entradas
con más decimales ni se convierten a punto flotante. Las fechas se validan como
días civiles reales; todos los campos de compra son opcionales.

Prueba manual:

1. Envía el formulario vacío para ver los errores. Crea un borrador con nombre,
   categoría y ubicación; comprueba su confirmación.
2. Pulsa **Crear otro borrador** y comprueba que empieza vacío. Esta vez añade
   responsable, proveedor, compra y garantía y revisa los datos guardados.
3. Intenta un importe con cinco decimales o sin moneda; debe rechazarse.
4. Selecciona una persona o proveedor y desactívalo desde otra pestaña antes de
   guardar: debe mostrar un error y conservar el formulario para corregirlo.
5. Entra con una cuenta sin creación o sin acceso a los catálogos obligatorios:
   `/assets/new` debe mostrar **Acceso restringido**. Una cuenta con los cuatro
   permisos obligatorios puede guardar sin responsable/proveedor.

La UI bloquea el envío mientras espera y retira el formulario tras el éxito.
Esto no garantiza idempotencia ante reintentos de red: un resultado incierto no
se reenvía automáticamente. Si se pierde la confirmación, verifica el guardado
antes de repetir la solicitud; no se incorpora una clave de idempotencia en B17.

`users:setup-dev` concede SELECT e INSERT sobre Asset, sin UPDATE ni DELETE.
Se necesita SELECT para devolver los valores persistidos mediante INSERT RETURNING;
no se expone una acción genérica de lectura de activos. No se requiere otra
migración respecto a B16. Para repetir los escenarios del formulario aislados:

```sh
npm run test:e2e -- tests/e2e/assets.spec.ts
```
