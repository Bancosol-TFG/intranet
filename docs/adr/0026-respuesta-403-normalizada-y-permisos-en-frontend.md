# ADR-0026: Respuesta 403 normalizada y evaluación de permisos en el frontend

## Estado
Accepted

## Contexto
La API protege sus endpoints mediante `@RequiresPermission` ([ADR-0021](0021-declaracion-explicita-de-acceso-en-endpoints.md)) y envía los permisos efectivos del usuario en la sesión ([ADR-0019](0019-autenticacion-con-tokens-de-acceso-y-refresco.md)). Sin embargo, al denegar el acceso con HTTP `403`, el backend respondía sin un cuerpo estructurado que identificara qué permiso había faltado, y cada pantalla del frontend comprobaba permisos de forma aislada con cadenas sueltas.

Cuando el frontend oculta pestañas, secciones y acciones según los permisos del usuario, un `403` no debería producirse en uso normal; si aparece, indica que alguna acción o petición del frontend no comprobó el permiso correspondiente. Disponer del código de permiso denegado en la respuesta permite diagnosticarlo de inmediato tanto en desarrollo como en soporte.

## Opciones consideradas
1. **Mantener `403` sin cuerpo y comprobar roles o cadenas en cada pantalla:** obliga a duplicar lógica en cada vista y dificulta saber qué permiso faltó ante un `403`.
2. **Devolver `403` con `ProblemDetail`, código de permiso y descripción en español:** añade texto descriptivo en cada denegación, acoplando la respuesta de error al idioma y catálogo descriptivo.
3. **Devolver `403` en formato `ProblemDetail` (RFC 9457) solo con `code` y `requiredPermission`, y centralizar la evaluación en el frontend únicamente por permisos:** mantiene el contrato de error ligero, coherente con `ProblemDetail` y desacoplado de roles.

## Decisión
Se adopta la opción 3.

- **Backend:** cuando `@RequiresPermission` deniega el acceso a un usuario autenticado, la API responde HTTP `403` con `Content-Type: application/problem+json` (`ProblemDetail`), incluyendo `code: "MISSING_PERMISSION"` y `requiredPermission` con el nombre exacto de `PermissionCode` (sin descripción). Otros rechazos `403` de filtro (por ejemplo, cuentas pendientes de cambio de contraseña) devuelven el mismo formato con `code: "ACCESS_DENIED"` y sin `requiredPermission`. Los accesos sin autenticar siguen respondiendo HTTP `401`.
- **Frontend:** la visibilidad de pestañas, secciones, paleta de comandos, rutas directas y botones se evalúa exclusivamente a partir de `user.permissions` mediante `frontend/src/shared/permissions/` (`PERMISSIONS`, `usePermissions`, `filterByPermissions`) y `frontend/src/shared/components/Can.tsx`, nunca comprobando nombres de rol (tampoco `ADMIN`).
- **Diagnóstico de `403`:** `frontend/src/shared/api/client.ts` lee `code` y `requiredPermission` en `ApiError`, registra un `console.error` estructurado (método, ruta, permiso denegado y roles actuales) y emite un aviso global mediante `Toast` con tono de error, sin consultar `/permissions` (ya que no todos los roles disponen de `PERMISSION_LIST`).

## Consecuencias

**Positivas:**
- Cualquier fuga de permisos en el frontend deja un rastro inmediato con el código de permiso exacto tanto en los logs del servidor como en la consola y el aviso del navegador.
- La interfaz refleja exactamente las asignaciones reales de permisos de cada rol, sin excepciones implícitas por nombre de rol.
- Se evita repetir cadenas de permisos y lógica de filtrado en cada pantalla o componente visual compartido.

**Negativas:**
- Los usuarios autenticados que reciban un `403` ven el código interno del permiso requerido (`CAMPAIGN_TYPE_CREATE`, etc.); en la intranet interna estos identificadores ya son conocidos y no constituyen datos sensibles.
- Al añadir un nuevo permiso en el backend (`PermissionCode.java`), hay que declararlo también en `PERMISSIONS` del frontend cuando se utilice en la interfaz.
