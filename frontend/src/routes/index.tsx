import { createFileRoute } from "@tanstack/react-router";
import { Card } from "../shared/components/Card";
import { EmptyState } from "../shared/components/EmptyState";
import { PageHeader } from "../shared/components/PageHeader";

export const Route = createFileRoute("/")({
  component: HomePage,
});

// TanStack route modules export a Route object, which this rule does not recognize as a component.
// oxlint-disable-next-line react/only-export-components
function HomePage() {
  return (
    <>
      <PageHeader title="Inicio" />
      <Card>
        <EmptyState
          title="Plantilla base de la intranet"
          text="Cada feature compone su página con PageHeader, DataToolbar, DataTable y Drawer, y añade su entrada en la navegación."
        />
      </Card>
    </>
  );
}
