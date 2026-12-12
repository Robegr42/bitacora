# B19 — Listado de activos

Plan pendiente de implementación. Depende de [B16](B16-asset-base-model.md),
[B17](B17-asset-create.md) y [B18](B18-inventory-number-generator.md).
Referencias: [SPEC.md](../SPEC.md), secciones 10, 31–34, 39–40, 48 y 54;
[seguimiento](../TASK.md).

## Objetivo y aceptación

Mostrar una tabla de activos con paginación, ordenación y búsqueda procesadas en
servidor. No cargar todos los activos en memoria ni filtrar una lista completa en
React. El listado debe admitir los borradores creados por B17 y numerados en B18.

## Estado verificado y dependencias

La navegación todavía muestra Activos sin enlace. Los catálogos implementan
páginas de servidor, filtros GET, paginación y errores de dominio. `authorize`
resuelve organización y permisos en una transacción; actualmente no hay permisos
por ubicación modelados. El modelo y servicios de activos aún son planes, por lo
que nombres finales e índices se comprobarán al iniciar este batch.

## Impacto arquitectónico y propuestas

- Añadir `list` al servicio/repositorio de activos existente tras B17, con
  `asset.view` obligatorio y organización obtenida del contexto autenticado.
  Contar y consultar la página sobre una instantánea coherente; el total nunca
  debe incluir otras organizaciones ni futuros scopes no autorizados.
- Validar con Zod `page`, `q`, `sort` y `direction`, con límites explícitos y
  valores por defecto. Proponer 20 registros por página, búsqueda máxima de 160
  caracteres y orden inicial `createdAt desc, id desc`.
- Proponer búsqueda literal, sin distinguir mayúsculas, por número de inventario,
  nombre y número de serie. Escapar %, _ y barra invertida. Una búsqueda vacía no
  excluye registros con serie opcional null. No introducir búsqueda difusa ni
  búsqueda global en todos los campos.
- Permitir una lista cerrada de ordenaciones: fecha de creación, número y nombre;
  mapearlas a Prisma sin concatenar SQL arbitrario. Añadir ID como desempate y
  limitar/normalizar páginas fuera de rango como los catálogos existentes.
- Seleccionar solo columnas necesarias: ID interno, número, nombre, estado,
  categoría y ubicación; responsable si su consulta está autorizada. No enviar
  datos de contacto, facturas, precios ni metadatos completos al cliente.
  No expandir árboles completos ni ejecutar consultas por cada fila.
- Mostrar referencias mínimas de categoría y ubicación necesarias para consultar
  un activo bajo `asset.view`, sin habilitar navegación a esos catálogos cuando
  falten sus permisos. Para datos personales, respetar `person.view` y omitir el
  nombre cuando no se conceda. Ratificar esta política con las reglas de acceso
  existentes al implementar; no convertir IDs en una vía de escalada horizontal.
- Integrar filtros y orden en la URL para poder recargar y compartir una vista
  dentro de la sesión autorizada. Cambiar búsqueda/orden reinicia la página.
  Conservar esos parámetros al ir a la siguiente/anterior.
- Mostrar DRAFT como «Borrador», sin contarlo ni presentarlo como alta operativa.
  No ofrecer edición de estado, responsable o ubicación desde la tabla.

## Operaciones de archivos

- Ampliar `src/modules/assets/schemas.ts`, `repository.ts` y `service.ts`; crear
  componentes específicos de tabla/paginación solo donde aporten reutilización.
- Crear `src/app/(dashboard)/assets/page.tsx`, loading y error. Integrar el enlace
  principal de Activos, breadcrumbs y el proxy que B17 habrá preparado.
- Mostrar «Crear activo» solo con `asset.create` y enlazar `/assets/new`, sin
  sustituir la autorización de servidor. No enlazar filas a `/assets/[id]` antes
  de B21; número y nombre permanecen como texto hasta que exista la ficha.
- Mostrar carga, vacío general, búsqueda sin resultados y error recuperable.
  Usar tabla semántica y una región con scroll horizontal si se necesita; mantener
  la página usable a 360, 768 y 1280 px y el foco visible con teclado.
- Añadir pruebas de esquemas, integración y `tests/e2e/assets.spec.ts` o ampliar
  el archivo que cree B17. Actualizar scripts, fixtures, README y TASK.
- Revisar los índices existentes con la consulta real. Añadir una migración
  aditiva solo si falta un índice justificado; no instalar un buscador externo.

## Ejecución ordenada

1. Confirmar que B18 dejó numerados todos los activos y revisar modelo y permisos.
2. Definir contrato de consulta y resumen autorizado; implementar consultas
   `count` y `findMany` paginadas sin cargar IDs o filas de toda la organización.
3. Implementar ruta de servidor, búsqueda GET, ordenación y navegación de páginas.
4. Preparar fixtures con más de una página de activos y dos organizaciones; no
   cargar datos de demostración en el entorno local sin una acción explícita.
5. Ejecutar comprobaciones y documentar búsqueda, orden, paginación y permisos.
   Verificar manualmente con cuenta de consulta y cuenta con creación.

## Estrategia de pruebas

- Unitarias: parámetros válidos, límites de página/búsqueda, sort no permitido,
  direction inválida y normalización de valores por defecto.
- Integración PostgreSQL: dos organizaciones, sesión ausente/revocada, sin
  `asset.view`, página vacía, más de 20 activos, total correcto, páginas límite,
  búsqueda por nombre/número/serie y caracteres literales especiales.
- Crear empates de nombre/fecha y verificar orden estable sin duplicados entre
  páginas sobre datos estables. No prometer paginación inmutable si otros usuarios
  insertan datos entre peticiones; documentar el comportamiento de offset.
- Verificar proyección mínima, datos personales omitidos sin `person.view`,
  referencias acotadas a organización y ausencia de consultas por cada fila.
  Si existen scopes al implementarlo, aplicarlos tanto a count como a filas y
  probarlos; no afirmar que ya existen en el código actual.
- Comprobar que la consulta incluye `take` y `skip`, y que el resultado no excede
  la página. Usar un conjunto suficiente para detectar carga completa accidental,
  sin establecer umbrales de rendimiento arbitrarios del equipo local.
- Playwright en los tres tamaños: buscar, ordenar, cambiar página, conservar URL,
  vacíos, acceso denegado y visibilidad del enlace de creación. Esperar navegación
  antes de interactuar y evitar enlaces a detalles aún no implementados.
- Ejecutar lint, tipos, formato, unitarias, diagnóstico, integración, build y E2E.
  Si el entorno interrumpe la ejecución completa, repetir por proyectos y registrar
  resultados reales; no declarar que pasó una suite interrumpida.

## Riesgos y decisiones abiertas

B20 incorporará filtros combinables por categoría, estado, ubicación y responsable;
B19 no los adelanta. B21 incorporará la ficha. El alcance de la proyección y
permisos de referencias debe ratificarse al implementar para evitar tanto fugas de
información como requisitos inesperados de permisos. Los estados distintos de
DRAFT se añadirán en los batches que definan sus reglas. No se ha iniciado
implementación.
