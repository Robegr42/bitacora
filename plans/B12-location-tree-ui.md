# B12 — Árbol de ubicaciones

Implementado y verificado en desarrollo local el 2026-12-08. Depende del modelo, las reglas y el CRUD de [B11](B11-locations.md). Referencias en [SPEC.md](../SPEC.md), secciones 7, 32–33, 39, 48 y 54, y en [TASK.md](../TASK.md).

## Objetivo

Navegar por las ubicaciones de un centro a varios niveles, expandir o contraer ramas y elegir el padre en el formulario con una ruta que distinga nombres repetidos.

## Arquitectura y decisiones propuestas

- Añadir el árbol a `/locations` y conservar el listado de B11 como forma de buscar y gestionar ubicaciones. Cargar raíces y páginas de hijos bajo demanda. Acotar cada consulta en servidor por organización, centro, padre y permisos. Indicar qué nodos tienen descendientes consultables para evitar expandir ramas vacías.
- Usar listas anidadas y botones con `aria-expanded`, foco visible y etiquetas accesibles. Mantener el foco en el control al expandir y ofrecer carga, reintento, vacío y paginación por rama. Conservar los niveles en pantallas estrechas con sangría limitada y texto que pueda ajustarse.
- Integrar el selector jerárquico en la elección del padre, con opción explícita de raíz. Mostrar nombre, código y ruta para identificar cada opción. Restringir opciones al centro y al estado admitido por B11. Al editar, excluir el nodo actual y sus descendientes. B11 vuelve a validar la selección al guardar, incluso si el árbol cambió mientras se editaba.

## Archivos y ejecución

1. Ampliar el repositorio y servicio de `src/modules/locations/` con consultas paginadas de raíces e hijos y con la ruta de la opción seleccionada. Exponer la lectura interactiva mediante una acción validada y autorizada en servidor.
2. Crear en `src/modules/locations/components/` los componentes del árbol y del selector e integrarlos en `/locations` y el formulario de B11. Reiniciar la selección y las ramas al cambiar de centro. Refrescar las ramas afectadas después de un guardado que cambie la jerarquía.
3. Añadir pruebas de integración y Playwright. Documentar la prueba manual responsive y con teclado en `README.md`. La propuesta utiliza el esquema de B11 y sus dependencias actuales.

## Verificación

- Probar un árbol de cuatro niveles, hermanos con nombres repetidos en ramas distintas y una rama con más elementos que una página. Verificar que se puede alcanzar cada registro y que un ID ajeno, de otro centro o fuera del permiso vigente no devuelve hijos ni rutas.
- En Playwright, desplegar y contraer ramas con teclado en móvil, tableta y escritorio. Seleccionar un padre profundo, cambiar de centro, elegir raíz y recargar el formulario para comprobar la persistencia. Probar carga fallida y reintento de una rama.
- Ejecutar lint, tipos, formato, pruebas unitarias e integración y build antes de Playwright. Actualizar `TASK.md` con los resultados.

## Resultado

- PostgreSQL verificó ramas de más de una página, rutas de cuatro niveles, homónimos, exclusión de descendientes y aislamiento entre centros y organizaciones. El árbol y el selector usan el esquema de B11.
- Playwright comprobó expansión y contracción con teclado, foco, selección de la ubicación superior, persistencia al recargar y recuperación de una carga fallida en móvil, tableta y escritorio.
- Pasaron lint, tipos, formato, validación de Prisma, build, 16 pruebas unitarias, 25 de integración en serie y 25 de Playwright con Chrome. Se omitieron las dos repeticiones previstas del caso de revocación. La prueba manual está en [README.md](../README.md#árbol-de-ubicaciones-b12).
