import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { EmptyState } from "../../shared/components/EmptyState";
import { PageHeader } from "../../shared/components/PageHeader";
import { useSessionUser } from "../auth/useAuth";
import { PermissionMatrix } from "./PermissionMatrix";
import { RoleCreationDrawer } from "./RoleCreationDrawer";
import { RoleSummaryCards } from "./RoleSummaryCards";
import { usePermissionCatalog, useRoles } from "./useRoles";

const ROLE_LIST_PERMISSION = "ROLE_LIST";
const ROLE_CREATE_PERMISSION = "ROLE_CREATE";
const PERMISSION_LIST_PERMISSION = "PERMISSION_LIST";
const ROLE_PERMISSION_LIST_PERMISSION = "ROLE_PERMISSION_LIST";
const ROLE_PERMISSION_ASSIGN_PERMISSION = "ROLE_PERMISSION_ASSIGN";
const ROLE_PERMISSION_REVOKE_PERMISSION = "ROLE_PERMISSION_REVOKE";

function ErrorState({
  error,
  onRetry,
  subject,
}: {
  error: unknown;
  onRetry: () => void;
  subject: string;
}) {
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <Card>
      <EmptyState
        title={forbidden ? "Sin permisos de acceso" : `No se han podido cargar ${subject}`}
        text={
          forbidden
            ? "El servidor ha rechazado el acceso. Tu rol no tiene permiso para esta consulta."
            : error instanceof ApiError
              ? error.message
              : "Se ha producido un error inesperado."
        }
        action={
          !forbidden && (
            <Button size="sm" onClick={onRetry}>
              Reintentar
            </Button>
          )
        }
      />
    </Card>
  );
}

function MatrixUnavailable({ permission }: { permission: string }) {
  return (
    <Card title="Matriz de permisos">
      <EmptyState
        title="Permisos de consulta insuficientes"
        text={`Necesitas el permiso ${permission} para consultar esta parte de la pantalla.`}
      />
    </Card>
  );
}

export function RolesPage() {
  const user = useSessionUser();
  const [isRoleCreationOpen, setRoleCreationOpen] = useState(false);
  const permissions = useMemo(() => new Set(user?.permissions ?? []), [user?.permissions]);
  const canListRoles = permissions.has(ROLE_LIST_PERMISSION);
  const canCreateRole = permissions.has(ROLE_CREATE_PERMISSION);
  const rolesQuery = useRoles(canListRoles);
  const roles = rolesQuery.data ?? [];
  const hasRoles = rolesQuery.data !== undefined && roles.length > 0;
  const canListPermissionCatalog = permissions.has(PERMISSION_LIST_PERMISSION);
  const canListRolePermissions = permissions.has(ROLE_PERMISSION_LIST_PERMISSION);
  const permissionCatalogQuery = usePermissionCatalog(
    canListRoles && canListPermissionCatalog && hasRoles,
  );

  if (!canListRoles) {
    return (
      <>
        <PageHeader title="Roles y permisos" />
        <Card>
          <EmptyState
            title="Sin permisos de acceso"
            text="Tu rol no tiene permiso para consultar los roles."
          />
        </Card>
      </>
    );
  }

  if (rolesQuery.isPending) {
    return (
      <>
        <PageHeader
          title="Roles y permisos"
          actions={
            canCreateRole && (
              <Button variant="primary" icon={Plus} onClick={() => setRoleCreationOpen(true)}>
                Crear rol
              </Button>
            )
          }
        />
        <RoleCreationDrawer open={isRoleCreationOpen} onClose={() => setRoleCreationOpen(false)} />
        <Card>
          <div role="status" className="px-5 py-12 text-center text-sm text-fg-2">
            Cargando roles…
          </div>
        </Card>
      </>
    );
  }

  if (rolesQuery.isError) {
    return (
      <>
        <PageHeader
          title="Roles y permisos"
          actions={
            canCreateRole && (
              <Button variant="primary" icon={Plus} onClick={() => setRoleCreationOpen(true)}>
                Crear rol
              </Button>
            )
          }
        />
        <RoleCreationDrawer open={isRoleCreationOpen} onClose={() => setRoleCreationOpen(false)} />
        <ErrorState
          error={rolesQuery.error}
          onRetry={() => void rolesQuery.refetch()}
          subject="los roles"
        />
      </>
    );
  }

  if (roles.length === 0) {
    return (
      <>
        <PageHeader
          title="Roles y permisos"
          count={0}
          actions={
            canCreateRole && (
              <Button variant="primary" icon={Plus} onClick={() => setRoleCreationOpen(true)}>
                Crear rol
              </Button>
            )
          }
        />
        <RoleCreationDrawer open={isRoleCreationOpen} onClose={() => setRoleCreationOpen(false)} />
        <Card>
          <EmptyState title="No hay roles" text="Todavía no hay roles registrados." />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Roles y permisos"
        count={roles.length}
        actions={
          canCreateRole && (
            <Button variant="primary" icon={Plus} onClick={() => setRoleCreationOpen(true)}>
              Crear rol
            </Button>
          )
        }
      />
      <RoleCreationDrawer open={isRoleCreationOpen} onClose={() => setRoleCreationOpen(false)} />
      <RoleSummaryCards roles={roles} />

      {!canListPermissionCatalog ? (
        <MatrixUnavailable permission={PERMISSION_LIST_PERMISSION} />
      ) : !canListRolePermissions ? (
        <MatrixUnavailable permission={ROLE_PERMISSION_LIST_PERMISSION} />
      ) : permissionCatalogQuery.isPending ? (
        <Card title="Matriz de permisos">
          <div role="status" className="px-5 py-10 text-center text-sm text-fg-2">
            Cargando catálogo de permisos…
          </div>
        </Card>
      ) : permissionCatalogQuery.isError ? (
        <ErrorState
          error={permissionCatalogQuery.error}
          onRetry={() => void permissionCatalogQuery.refetch()}
          subject="el catálogo de permisos"
        />
      ) : (
        <PermissionMatrix
          roles={roles}
          permissions={permissionCatalogQuery.data}
          canAssign={permissions.has(ROLE_PERMISSION_ASSIGN_PERMISSION)}
          canRevoke={permissions.has(ROLE_PERMISSION_REVOKE_PERMISSION)}
        />
      )}
    </>
  );
}
