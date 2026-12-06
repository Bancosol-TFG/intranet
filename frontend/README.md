# Frontend de intranet

SPA construida con React, Vite y TypeScript.

## Desarrollo

```bash
pnpm install
pnpm dev
```

También se puede iniciar con `docker compose up frontend` desde la raíz del repositorio.

El hook `pre-commit` se configura al instalar las dependencias en el host con `pnpm install` desde `frontend/`. Compose no monta `.git`, así que ejecutar la instalación solo dentro del contenedor no configura el hook local.

## Comprobaciones

```bash
pnpm check       # Formato y lint
pnpm test        # Ejecutar tests una vez
pnpm test:watch  # Ejecutar tests en modo watch
pnpm build       # Comprobar tipos y generar la build
```

Los tests de componentes usan Vitest, React Testing Library y `user-event`.

## Rutas

Las rutas se definen como archivos dentro de `src/routes/`. TanStack Router genera `src/routeTree.gen.ts` a partir de esos archivos; no se debe editar manualmente.

TanStack Query está conectado globalmente mediante `QueryClientProvider`. Cada funcionalidad agrupa sus consultas y operaciones en hooks propios.

## Organización del código

`src/app/` contiene la composición de la aplicación: el layout (`AppLayout`), la configuración de la navegación (`navigation.ts`) y el tema claro/oscuro. `src/shared/` contiene el código usado por varios módulos: el cliente HTTP en `shared/api/` y la biblioteca de componentes en `shared/components/`. Cada funcionalidad se creará en `src/features/<modulo>/` con sus páginas, componentes, hooks, operaciones de API, tipos y pruebas. Los archivos de rutas permanecen en `src/routes/`.

La skill `tfg-frontend-structure` recoge las convenciones del equipo.

## Interfaz

Los estilos usan Tailwind CSS v4 y los iconos `lucide-react` (ADR-0024). Los tokens de diseño del mockup (colores, radios, sombras y tema oscuro) están en `src/index.css` y se usan como utilidades: `bg-surface`, `text-fg-2`, `border-line`, `bg-brand`, `text-danger`…

La plantilla base (`AppShell`, `Sidebar` y `Topbar`) se monta en la ruta raíz. Para añadir una pantalla:

1. Crear la ruta en `src/routes/`.
2. Añadir o completar su entrada en `NAV_ITEMS` de `src/app/navigation.ts` con la propiedad `to`. Las entradas sin `to` aparecen deshabilitadas como pendientes.
3. Componer la página con los componentes de `src/shared/components/`.

Si ningún componente compartido encaja y el elemento se va a repetir en varias pantallas, se crea como componente genérico en `shared/components/`. Si solo lo usa una pantalla, se implementa en su feature.

## Conexión con la API

El cliente compartido de `src/shared/api/client.ts` usa la URL base obligatoria `VITE_BACKEND_URL`. Si se configura como `/api`, Vite reenvía esas peticiones al backend durante el desarrollo y retira el prefijo: `/api/localities` llega a `/localities`.

En el host, el destino por defecto es `http://localhost:8080`. Si el backend usa otro puerto, configura `VITE_API_PROXY_TARGET` en el entorno del proceso que inicia Vite. Compose define `http://app:8080` para que el frontend localice al backend desde su contenedor; no necesita una regla de proxy por recurso.

Este proxy funciona en desarrollo. Para servir la build en producción, configura el servidor de despliegue para reenviar `/api` al backend y retirar el prefijo, o acuerda una estrategia de URL base antes de desplegar. `pnpm build` no incorpora el proxy de Vite a los archivos estáticos.

La API exige un token válido; el cliente lo añade y lo renueva ante un 401 (ver `docs/desarrollo/autenticacion.md`). La interfaz no sustituye la autorización del servidor; los roles se abordarán en su tarea correspondiente.

La build ejecuta Vite para regenerar las rutas antes de comprobar los tipos con TypeScript. No edites manualmente el árbol generado.
