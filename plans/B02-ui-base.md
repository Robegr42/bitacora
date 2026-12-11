# B02 — UI base

Estado: implementado y verificado el 2026-11-26, autorizado después de completar B01.

Referencias: [tarea B02](../TASK.md), [SPEC.md](../SPEC.md), secciones 5, 39–40, 48 y 54; [AGENTS.md](../AGENTS.md).

## Objetivo

Construir la estructura visual del dashboard con Tailwind CSS y shadcn/ui: sidebar, cabecera, breadcrumbs y navegación responsive. Debe poder revisarse como interfaz sin datos ni reglas de dominio.

## Estado verificado y dependencias

B01 está implementado y verificado, según [su plan](B01-bootstrap.md) y el seguimiento. B02 conserva Node.js 24, npm, Next.js 16.4.6, React 19.3.0, scripts, alias y lockfile.

Añadir únicamente las dependencias necesarias para Tailwind y los componentes usados de shadcn/ui. Seleccionar versiones compatibles con el Next.js/React reales; no copiar configuraciones de otra versión de Tailwind ni instalar formularios, gráficos o autenticación anticipadamente.

## Impacto arquitectónico

Introducir un layout compartido en `src/app/(dashboard)/` y componentes visuales reutilizables. Mantener el layout como componente de servidor; limitar componentes de cliente al menú móvil y otros controles que necesiten interacción. El grupo `(dashboard)` no forma parte de la URL.

Propuesta de rutas: `/` lleva a `/dashboard`, que muestra una pantalla inicial vacía. Las secciones futuras de SPEC se identifican como pendientes y no enlazan a rutas inexistentes ni ofrecen operaciones simuladas. La protección del panel se implementará en B05; esta estructura contiene únicamente información estática.

## Operaciones sobre archivos

| Operación | Archivos previstos | Propósito |
| --- | --- | --- |
| Modificar | `package.json`, `package-lock.json` | Dependencias visuales necesarias. |
| Crear o ajustar | `postcss.config.mjs`, `components.json`, `src/app/globals.css` | Integración de Tailwind y configuración de shadcn/ui, según versiones. |
| Crear | `src/lib/utils.ts`, `src/components/ui/*` | Utilidades y solo los componentes de shadcn/ui utilizados. |
| Crear | `src/config/navigation.ts` | Definición compartida de etiquetas, rutas y secciones pendientes. |
| Crear | `src/components/layout/app-sidebar.tsx`, `app-header.tsx`, `app-breadcrumbs.tsx` | Estructura y navegación compartidas. |
| Crear | `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/dashboard/page.tsx` | Layout del panel y ruta inicial. |
| Modificar | `src/app/page.tsx`, `README.md` | Entrada al panel y documentación de estructura visual. |
| Actualizar al finalizar | `TASK.md` | Registrar el resultado de B02. |

## Pasos de ejecución

1. Verificar la base de B01 y revisar la configuración antes de añadir dependencias.
2. Integrar Tailwind siguiendo su documentación para la versión seleccionada. Inicializar shadcn/ui sobre el proyecto existente; revisar el diff del generador para conservar estilos y convenciones.
3. Definir tokens de color, tipografía y espaciado sobrios en los estilos globales. Usar una fuente del sistema para evitar descargas obligatorias durante build.
4. Añadir solo componentes necesarios, por ejemplo botón, sidebar o sheet para móvil, separador y breadcrumb. No instalar un catálogo completo de UI.
5. Crear la configuración de navegación basada en la sección 40 de SPEC. Usar enlaces reales para las rutas disponibles y una presentación no interactiva claramente pendiente para las demás.
6. Montar el layout del dashboard: sidebar visible en escritorio, cabecera, contenido principal y breadcrumbs. Evitar duplicar la definición de navegación entre móvil y escritorio.
7. Implementar apertura y cierre del menú móvil, foco accesible, cierre con Escape y retorno de foco al disparador. Marcar ruta activa con `aria-current` y nombrar controles de iconos.
8. Mostrar en `/dashboard` una bienvenida y estado vacío coherentes con la ausencia de datos. Evitar KPIs inventados, llamadas a DB, permisos ficticios y controles de negocio sin comportamiento.
9. Revisar la adaptación visual y actualizar README y el seguimiento solo después de verificar.

## Estrategia de verificación

- Ejecutar los scripts reales de lint, tipos, formato y build heredados de B01.
- Abrir `/` y `/dashboard`; verificar entrada al panel, sidebar, cabecera y breadcrumbs sin errores de hidratación o consola.
- Revisar anchos de 360, 768 y 1280 px: sin desbordamiento horizontal, contenido legible y menú utilizable.
- Recorrer con teclado los controles, comprobar foco visible y apertura/cierre del menú. Verificar nombres accesibles y ruta activa.
- Comprobar que no haya enlaces internos rotos ni apariencia de datos reales donde solo existe una estructura visual.
- No instalar Playwright ni crear una suite E2E completa para este batch. Si al ejecutar ya existe infraestructura apropiada, aprovecharla para una comprobación focalizada de navegación.

La aceptación exige estructura de dashboard visible, navegación responsive y ausencia de lógica de dominio. Durante la implementación pasaron lint, typecheck, formato y build. `/` devuelve una redirección 307 a `/dashboard`, que responde HTTP 200. Chrome verificó en desarrollo y producción los anchos 360, 768 y 1280 px, breadcrumbs, enlace activo, estado vacío, ausencia de enlaces a rutas futuras, desbordamiento y errores de consola. Se comprobaron apertura por teclado, foco atrapado con Tab y Shift+Tab, desplazamiento del menú, Escape, retorno de foco, cierre al seleccionar Dashboard y salto al contenido. También se verificó el botón de cierre en desarrollo. Se revisaron visualmente capturas de escritorio, móvil y menú abierto. No se instaló Playwright ni una suite E2E, conforme al alcance; se usó una comprobación focalizada temporal con Chrome y su protocolo de depuración.

Decisiones finales: Tailwind 4.3.5 con PostCSS y shadcn/ui 4.23.1, preset Nova con Radix. Se generaron solo botón, sheet y breadcrumb; se tradujo el cierre, se centralizaron las utilidades y se conservaron fuentes del sistema. Las variantes CSS de shadcn y su CLI quedan en dependencias de desarrollo. El layout y la navegación son componentes de servidor; el menú móvil administra su estado en cliente. La navegación se comparte desde `src/config/navigation.ts`; solo Dashboard tiene ruta. Se ajustó la exclusión heredada `lib/` a `/lib/` para versionar `src/lib/`. README documenta el panel público y estático hasta B05, las pruebas manuales y la actualización de breadcrumbs y ruta activa al añadir secciones.

## Riesgos y decisiones abiertas

- La instalación reproducible con `npm ci` terminó correctamente; npm no detectó vulnerabilidades. Se conserva el aviso de ESLint 9 ya documentado en B01. El entorno emitió advertencias por filesystem lento y por un lockfile externo al repositorio que Next.js ignoró; no impidieron las verificaciones.

- Los nombres finales de componentes pueden variar con los generados por shadcn/ui; conservar responsabilidades y evitar duplicarlos.
- Revisar contraste, foco y menú móvil manualmente; el build no demuestra usabilidad.
- La propuesta visual inicial no requiere un sistema de temas ni diseño de todas las pantallas futuras.
- No hay migraciones ni cambios de datos en B02.

## Fuentes técnicas

La [guía oficial de shadcn/ui para Next.js](https://ui.shadcn.com/docs/installation/next) explica cómo integrar componentes en un proyecto existente y configurar el alias cuando se usa `src/`. Consultar la integración de Tailwind correspondiente al implementar.
