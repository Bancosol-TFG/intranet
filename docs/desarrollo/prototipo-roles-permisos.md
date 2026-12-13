# Gestión de roles y permisos

La gestión de roles y permisos está integrada en la aplicación principal, en la ruta `/roles`. Inicia sesión y abre «Roles y permisos» en la navegación. La vista muestra todos los roles, ordenados por nombre y cargados por páginas, y permite crear roles y consultar, asignar o retirar permisos del catálogo.

El acceso a la pantalla y cada operación dependen de permisos específicos; si falta un permiso de consulta, la interfaz informa qué parte no está disponible. Consulta la [guía de roles y permisos](roles-permisos.md) para conocer los permisos por endpoint, el alta sin permisos iniciales, las confirmaciones y la respuesta de la API. Esta página resume la pantalla y no sustituye a la guía.

La carga inicial de `IF_EMPTY` y cada sincronización `FORCE` leen desde YAML el catálogo de roles y permisos; `Administrador` incluye los permisos declarados en `admin.yaml`. La migración actual no siembra ese catálogo. Consulta la [guía del catálogo](roles-permisos.md#archivos-yaml) para los modos de sincronización y [autenticación](autenticacion.md) para el inicio de sesión y la cuenta inicial.

La pantalla no muestra el acceso en la navegación a quienes carecen de `ROLE_LIST`; al abrir la ruta directamente, presenta un mensaje de acceso denegado. Para el resto de permisos, las acciones y secciones disponibles dependen de las autorizaciones de la sesión.
