import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { Checkbox } from "../../shared/components/Choice";
import { EmptyState } from "../../shared/components/EmptyState";
import { useCallback, useEffect, useState } from "react";
import type { Permission, Role } from "./rolesTypes";
import { useRolePermissions } from "./useRoles";

type RolePermissionsState = {
  data: Permission[] | undefined;
  error: unknown;
  isError: boolean;
  isPending: boolean;
  refetch: () => Promise<unknown>;
};

function RolePermissionsQuery({
  role,
  onChange,
}: {
  role: Role;
  onChange: (roleId: number, state: RolePermissionsState) => void;
}) {
  const query = useRolePermissions(role.id);

  useEffect(() => {
    onChange(role.id, {
      data: query.data,
      error: query.error,
      isError: query.isError,
      isPending: query.isPending,
      refetch: query.refetch,
    });
  }, [onChange, query.data, query.error, query.isError, query.isPending, query.refetch, role.id]);

  return null;
}

function resolveRolePermissionError(error: unknown) {
  if (error instanceof ApiError && error.status === 403) {
    return {
      title: "Sin permisos para consultar la matriz",
      text: "Tu rol no tiene permiso para consultar las asignaciones de permisos.",
    };
  }
  return {
    title: "No se ha podido cargar la matriz",
    text: error instanceof ApiError ? error.message : "Inténtalo de nuevo.",
  };
}

export function PermissionMatrix({
  roles,
  permissions,
}: {
  roles: Role[];
  permissions: Permission[];
}) {
  const [roleQueries, setRoleQueries] = useState<Record<number, RolePermissionsState>>({});
  const reportQuery = useCallback((roleId: number, state: RolePermissionsState) => {
    setRoleQueries((current) => {
      const previous = current[roleId];
      if (
        previous?.data === state.data &&
        previous?.error === state.error &&
        previous?.isError === state.isError &&
        previous?.isPending === state.isPending &&
        previous?.refetch === state.refetch
      ) {
        return current;
      }
      return { ...current, [roleId]: state };
    });
  }, []);

  const queries = roles.map((role) => roleQueries[role.id]);
  const failedQuery =
    queries.find(
      (query) => query?.isError && query.error instanceof ApiError && query.error.status === 403,
    ) ?? queries.find((query) => query?.isError);
  const forbidden = failedQuery?.error instanceof ApiError && failedQuery.error.status === 403;
  const loading = queries.some((query) => !query || query.isPending);

  return (
    <Card title="Matriz de permisos" subtitle="Consulta de las asignaciones actuales por rol.">
      {roles.map((role) => (
        <RolePermissionsQuery key={role.id} role={role} onChange={reportQuery} />
      ))}

      {loading ? (
        <div role="status" className="px-2 py-10 text-center text-sm text-fg-2">
          Cargando asignaciones de permisos…
        </div>
      ) : failedQuery ? (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <EmptyState {...resolveRolePermissionError(failedQuery.error)} />
          {!forbidden && (
            <Button
              size="sm"
              onClick={() => {
                for (const query of queries) {
                  if (
                    query?.isError &&
                    !(query.error instanceof ApiError && query.error.status === 403)
                  ) {
                    void query.refetch();
                  }
                }
              }}
            >
              Reintentar
            </Button>
          )}
        </div>
      ) : permissions.length === 0 ? (
        <EmptyState title="No hay permisos" text="Todavía no hay permisos en el catálogo." />
      ) : (
        <div
          role="region"
          aria-label="Matriz desplazable de permisos"
          className="overflow-x-auto"
          tabIndex={0}
        >
          <table
            aria-label="Matriz de permisos por rol"
            className="w-full min-w-max border-collapse text-left text-sm"
          >
            <thead>
              <tr className="border-b border-line bg-surface-2">
                <th scope="col" className="sticky left-0 z-10 min-w-64 bg-surface-2 px-4 py-3">
                  Permiso
                </th>
                {roles.map((role) => (
                  <th
                    key={role.id}
                    scope="col"
                    className="min-w-36 px-4 py-3 text-center font-semibold"
                  >
                    {role.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((permission) => (
                <tr key={permission.id} className="border-b border-line last:border-0">
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3 font-medium">
                    <span className="block">{permission.description}</span>
                    <span className="mt-0.5 block text-xs font-normal text-fg-3">
                      {permission.name}
                    </span>
                  </th>
                  {roles.map((role) => {
                    const assigned = roleQueries[role.id]?.data?.some(
                      (assignedPermission) => assignedPermission.id === permission.id,
                    );
                    return (
                      <td key={role.id} className="px-4 py-3 text-center">
                        <span className="inline-flex justify-center">
                          <Checkbox
                            checked={Boolean(assigned)}
                            disabled
                            ariaLabel={`${permission.description} para ${role.name}`}
                            onChange={() => undefined}
                          />
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
