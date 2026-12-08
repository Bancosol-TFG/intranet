import { createRootRoute } from "@tanstack/react-router";
import { AppLayout } from "../app/AppLayout";
import { ToastProvider } from "../shared/components/Toast";

export const Route = createRootRoute({
  component: RootComponent,
});

// TanStack route modules export a Route object, which this rule does not recognize as a component.
// oxlint-disable-next-line react/only-export-components
function RootComponent() {
  return (
    <ToastProvider>
      <AppLayout />
    </ToastProvider>
  );
}
