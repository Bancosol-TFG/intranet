# Autenticación

La API autentica con un token de acceso JWT de 15 minutos y un token de refresco en una cookie `HttpOnly`, según el [ADR-0019](../adr/0019-autenticacion-con-tokens-de-acceso-y-refresco.md).

## Endpoints

| Método y ruta | Acceso | Uso |
| --- | --- | --- |
| `POST /auth/login` | `@Public` | Inicia sesión con `email`, `password` y `client` (`WEB` o `MOBILE`). |
| `POST /auth/refresh` | `@Public` y cookie de refresco | Rota el token de refresco y devuelve un token de acceso nuevo. |
| `POST /auth/logout` | `@Public` | Revoca la sesión de la cookie. |
| `POST /auth/change-password` | `@RequiresAuthentication` | Cambia la contraseña y revoca todas las sesiones. |
| `GET /auth/me` | `@RequiresAuthentication` | Devuelve el usuario actual. |
| `POST /users` | `@RequiresPermission(USER_CREATE)` | Crea una cuenta y devuelve una sola vez su contraseña temporal. |

Cada método de endpoint en un controller debe declarar exactamente una anotación de acceso: `@Public`, `@RequiresAuthentication` o `@RequiresPermission`. La compilación falla si falta la anotación, se usan varias o se coloca una fuera de un controller. En ejecución, la API también deniega con 403 los endpoints sin una declaración válida.

`@Public` permite peticiones sin autenticación. `@RequiresAuthentication` exige una sesión autenticada. `@RequiresPermission` exige la authority exacta indicada en el catálogo `PermissionCode`; `POST /users` requiere `USER_CREATE`. Sin token la API responde 401 y sin permiso responde 403.

Mientras una cuenta tenga la contraseña temporal, solo puede usar `/auth/*`; el resto responde 403.

Para probar estos endpoints desde el navegador, consulta [Swagger UI](swagger.md).

## Primer administrador

Si `ADMIN_EMAIL` y `ADMIN_PASSWORD` están vacías, no se crea una cuenta de bootstrap. Si se configura una, también debe configurarse la otra; el arranque falla si falta alguna o no existe exactamente un rol `ADMIN` activo. Con ambas configuradas, la API crea la cuenta con ese rol salvo que el correo ya exista. Debe cambiar la contraseña al entrar.

`.env.example` define `admin@bancosol.com` con la contraseña `admin`, así que al copiarlo a `.env` esa es la cuenta de desarrollo. Al entrar por primera vez hay que cambiar la contraseña por otra de al menos 8 caracteres.

La cuenta solo se crea si el correo no existe: cambiar estas variables después no modifica una cuenta existente. Son credenciales solo para desarrollo; fuera de ese entorno hay que usar otras o dejarlas vacías.

Para los modos de arranque y la configuración de roles y permisos, incluida la asignación de `USER_CREATE`, consulta la [guía de roles y permisos](roles-permisos.md).

## Cambios de roles y permisos

Cuando una operación cambia efectivamente las asignaciones de permisos, la API revoca globalmente los tokens de refresco activos dentro de la misma transacción y, después del commit, marca como obsoletos los tokens de acceso anteriores. Esto también cierra la sesión de quien guarda: debe iniciar sesión de nuevo. Las demás sesiones se redirigen a `/login` en su siguiente petición, cuando ya no pueden renovar el token; no reciben una notificación instantánea.

Los cambios solo descriptivos del catálogo no revocan sesiones. Para el comportamiento del guardado en lote, consulta la [guía de roles y permisos](roles-permisos.md#gestion-desde-la-aplicacion) y el [ADR-0025](../adr/0025-revocacion-global-de-sesiones-por-cambios-de-permisos.md).

## Frontend

- `frontend/src/shared/api/client.ts` añade el token a cada petición. Ante un 401 renueva la sesión una sola vez, aunque fallen varias peticiones a la vez, y repite la petición. Si no puede renovarla, redirige a `/login`.
- `frontend/src/shared/api/session.ts` guarda el token de acceso y el usuario actual en memoria y notifica los cambios de sesión a los componentes suscritos.
- `frontend/src/features/auth/` implementa el acceso a la intranet (`/login`) y el cambio obligatorio de contraseña temporal (`/change-password`) con los componentes compartidos de `frontend/src/shared/components/` (ADR-0024).
- `frontend/src/app/AppLayout.tsx` intenta recuperar la sesión al cargar la aplicación mediante `POST /auth/refresh`, redirige a `/login` si no hay sesión o a `/change-password` si `mustChangePassword` está activo, renderiza ambas rutas sin `AppShell` y conecta la acción **Cerrar sesión** de la barra superior (`Topbar`).

La cookie es `Secure`: en desarrollo funciona en `localhost`, pero no en otro host servido por HTTP.
