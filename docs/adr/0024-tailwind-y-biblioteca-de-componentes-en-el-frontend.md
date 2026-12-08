# ADR-0024: Tailwind CSS y biblioteca de componentes compartida en el frontend

## Estado
Accepted

### Significado de los estados
- **Proposed:** se ha planteado una solución, pero todavía se está debatiendo.
- **Accepted:** el equipo ha aceptado la decisión.
- **Rejected:** la propuesta se ha rechazado.
- **Deprecated:** la decisión ha dejado de recomendarse o utilizarse.
- **Superseded:** otra decisión posterior la ha sustituido.

## Contexto
El mockup unificado de la intranet define un sistema visual (colores, radios, sombras, tema oscuro) y un conjunto de componentes recogidos en el artefacto «Bancosol · Biblioteca de componentes React». El frontend anterior usaba hojas CSS por feature, sin componentes comunes, y cada pantalla repetía estilos y estructura. Se va a reimplementar el frontend con el nuevo modelo de datos y varios desarrolladores trabajarán a la vez sobre la misma plantilla.

## Opciones consideradas
1. **Tailwind CSS v4 con tokens propios:** utilidades en los componentes y variables de diseño del mockup en `@theme`.
2. **CSS del artefacto en un fichero global:** clases propias (`.btn`, `.card`…) copiadas tal cual.
3. **Tailwind para el código nuevo y CSS del artefacto para los componentes:** mezcla de las dos anteriores.

## Decisión
Se usa Tailwind CSS v4 (plugin `@tailwindcss/vite`) con los tokens del mockup definidos en `src/index.css` y tema oscuro por clase `.dark`. Los iconos se toman de `lucide-react`. Los componentes genéricos viven en `frontend/src/shared/components/` y las pantallas los reutilizan antes de crear otros nuevos.

## Consecuencias

**Positivas:**
- Una sola técnica de estilos y un único origen de colores y tamaños, con tema claro y oscuro.
- Las features componen sus pantallas con piezas ya probadas y con el mismo aspecto.

**Negativas:**
- Dos dependencias nuevas (`tailwindcss` y `lucide-react`).
- Las clases utilitarias alargan el marcado de los componentes compartidos.
