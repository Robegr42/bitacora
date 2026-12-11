# Bitácora

Consulta [SPEC.md](SPEC.md) y el [seguimiento](TASK.md).

Requiere Node.js 24 y npm 11. Ejecuta npm ci y npm run dev para iniciar el proyecto.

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
