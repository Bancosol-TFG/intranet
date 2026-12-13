# ADR-0025: Revocación global de sesiones por cambios de permisos

## Estado
Accepted

## Contexto
El [ADR-0019](0019-autenticacion-con-tokens-de-acceso-y-refresco.md) estableció que un token de acceso anterior a un cambio de permisos podía renovarse para obtener los permisos actualizados. Para que las modificaciones efectivas de asignaciones exijan una nueva autenticación, también es necesario impedir la renovación de las sesiones existentes.

La aplicación permite actualizar en una operación las asignaciones de varios roles. Invalidar una vez por cada rol produciría trabajo repetido y un comportamiento distinto según el tamaño del lote.

## Opciones consideradas
1. **Mantener la renovación automática:** conservar las sesiones y actualizar sus permisos al renovar el token.
2. **Revocar solo las sesiones de las personas afectadas:** limitar el cierre a quienes tienen los roles modificados.
3. **Revocar globalmente las sesiones activas:** exigir autenticación nueva a todas las sesiones tras un cambio efectivo.

## Decisión
Se adopta la opción 3. Un cambio efectivo en las asignaciones revoca todos los tokens de refresco activos dentro de la misma transacción que guarda el cambio. Al confirmar la transacción, los tokens de acceso anteriores quedan obsoletos. El endpoint de refresco rechaza con `401` las sesiones revocadas.

El guardado en lote actualiza todos los roles incluidos en una sola transacción y realiza una sola invalidación global, aunque cambien asignaciones de varios roles. Un lote sin cambios y las modificaciones que solo alteran descripciones no invalidan sesiones. Los endpoints individuales conservados por compatibilidad invalidan las sesiones por cada operación efectiva.

La persona que guarda también debe iniciar sesión de nuevo. Las demás sesiones llegan al login en su siguiente petición, cuando la aplicación comprueba que ya no pueden renovar sus tokens. No se envía una notificación instantánea: la aplicación no dispone de un canal push.

Esta decisión complementa el ADR-0019 y modifica únicamente el comportamiento de renovación tras cambios efectivos de permisos; sus otras decisiones siguen vigentes.

## Consecuencias

**Positivas:**
- Las sesiones no pueden renovarse con permisos anteriores a un cambio efectivo.
- La revocación de los tokens de refresco y el cambio de permisos se confirman juntos.
- Un guardado en lote revoca las sesiones una sola vez, independientemente del número de roles incluidos.

**Negativas:**
- El cierre es global: también deben autenticarse de nuevo las personas con sesiones no relacionadas con los roles modificados.
- Quien guarda pierde su propia sesión y debe volver a iniciar sesión.
- Las demás personas no reciben aviso inmediato y solo llegan al login en su siguiente petición.
