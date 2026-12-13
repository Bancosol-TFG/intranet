import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../shared/api/client";
import { clearSession } from "../../shared/api/session";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { Checkbox } from "../../shared/components/Choice";
import { EmptyState } from "../../shared/components/EmptyState";
import { useToast } from "../../shared/components/toastContext";
import type { Permission, Role } from "./rolesTypes";
import { PermissionChangeConfirmation } from "./PermissionChangeConfirmation";
import { useRolePermissions, useUpdateRolePermissions } from "./useRoles";

type RolePermissionsState = {
  data: Permission[] | undefined;
  error: unknown;
  isError: boolean;
  isPending: boolean;
  refetch: () => Promise<unknown>;
};

type RoleDraft = {
  originalPermissionIds: Map<number, Set<number>>;
  permissionIds: Map<number, Set<number>>;
};

type RolePermissionChange = {
  roleId: number;
  roleName: string;
  permissionIds: number[];
  assignments: Permission[];
  revocations: Permission[];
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

function isAdmin(role: Role) {
  return role.name.toUpperCase() === "ADMIN";
}

function MatrixColumns({ roles }: { roles: Role[] }) {
  return (
    <colgroup>
      <col className="w-64" />
      {roles.map((role) => (
        <col key={role.id} className="w-36" />
      ))}
    </colgroup>
  );
}

export function PermissionMatrix({
  roles,
  permissions,
  canUpdate,
}: {
  roles: Role[];
  permissions: Permission[];
  canUpdate: boolean;
}) {
  const [roleQueries, setRoleQueries] = useState<Record<number, RolePermissionsState>>({});
  const [draft, setDraft] = useState<RoleDraft | null>(null);
  const [confirmationMode, setConfirmationMode] = useState<"save" | "discard" | null>(null);
  const [saveError, setSaveError] = useState("");
  const [matrixHeaderHeight, setMatrixHeaderHeight] = useState(72);
  const [horizontalScrollLeft, setHorizontalScrollLeft] = useState(0);
  const matrixHeaderRef = useRef<HTMLElement>(null);
  const updatePermissions = useUpdateRolePermissions();
  const showToast = useToast();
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

  useEffect(() => {
    const header = matrixHeaderRef.current;
    if (!header || typeof ResizeObserver === "undefined") return;
    const updateHeight = () => {
      const height = header.getBoundingClientRect().height;
      if (height > 0) setMatrixHeaderHeight(height);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const queries = roles.map((role) => roleQueries[role.id]);
  const failedQuery =
    queries.find(
      (query) => query?.isError && query.error instanceof ApiError && query.error.status === 403,
    ) ?? queries.find((query) => query?.isError);
  const forbidden = failedQuery?.error instanceof ApiError && failedQuery.error.status === 403;
  const loading = queries.some((query) => !query || query.isPending);
  const roleChanges: RolePermissionChange[] = draft
    ? roles.flatMap((role) => {
        if (isAdmin(role)) return [];
        const originalIds = draft.originalPermissionIds.get(role.id) ?? new Set<number>();
        const permissionIds = draft.permissionIds.get(role.id) ?? new Set<number>();
        const assignments = permissions.filter(
          (permission) => !originalIds.has(permission.id) && permissionIds.has(permission.id),
        );
        const revocations = permissions.filter(
          (permission) => originalIds.has(permission.id) && !permissionIds.has(permission.id),
        );
        if (assignments.length === 0 && revocations.length === 0) return [];
        return [
          {
            roleId: role.id,
            roleName: role.name,
            permissionIds: [...permissionIds].sort((first, second) => first - second),
            assignments,
            revocations,
          },
        ];
      })
    : [];
  const permissionChangeCount = roleChanges.reduce(
    (total, change) => total + change.assignments.length + change.revocations.length,
    0,
  );
  const hasChanges = roleChanges.length > 0;
  const isSaving = updatePermissions.isPending;

  function startEditing() {
    const originalPermissionIds = new Map(
      roles.map((role) => [
        role.id,
        new Set((roleQueries[role.id]?.data ?? []).map(({ id }) => id)),
      ]),
    );
    const permissionIds = new Map(
      [...originalPermissionIds].map(([roleId, ids]) => [roleId, new Set(ids)]),
    );
    setSaveError("");
    setDraft({ originalPermissionIds, permissionIds });
  }

  function discardDraft() {
    setDraft(null);
    setConfirmationMode(null);
    setSaveError("");
  }

  function closeConfirmation() {
    setConfirmationMode(null);
  }

  function togglePermission(role: Role, permission: Permission, checked: boolean) {
    if (!draft || isAdmin(role)) return;
    setDraft((current) => {
      if (!current) return current;
      const permissionIds = new Map(current.permissionIds);
      const rolePermissionIds = new Set(permissionIds.get(role.id) ?? []);
      if (checked) rolePermissionIds.add(permission.id);
      else rolePermissionIds.delete(permission.id);
      permissionIds.set(role.id, rolePermissionIds);
      return { ...current, permissionIds };
    });
  }

  async function saveChanges() {
    if (!draft || !hasChanges) return;
    setSaveError("");
    setConfirmationMode(null);
    try {
      await updatePermissions.mutateAsync({
        roles: roleChanges.map(({ roleId, permissionIds }) => ({ roleId, permissionIds })),
      });
      setDraft(null);
      showToast(
        `Se actualizaron los permisos de ${roleChanges.length} ${
          roleChanges.length === 1 ? "rol" : "roles"
        }. Se han revocado todas las sesiones; inicia sesión de nuevo.`,
      );
      clearSession();
    } catch (error) {
      setSaveError(
        error instanceof ApiError
          ? error.message
          : "No se pudieron guardar los cambios. Inténtalo de nuevo.",
      );
    }
  }

  const confirmationOpen = confirmationMode !== null;

  return (
    <Card>
      <header
        ref={matrixHeaderRef}
        className="sticky top-15 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4"
      >
        <div>
          <h2 className="text-base font-semibold">Matriz de permisos</h2>
          <p className="text-xs text-fg-2">Consulta y gestiona las asignaciones por rol.</p>
        </div>
        <div className="flex items-center gap-2">
          {draft ? (
            <>
              <Button disabled={isSaving} onClick={() => setConfirmationMode("discard")}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                disabled={!hasChanges || isSaving}
                onClick={() => setConfirmationMode("save")}
              >
                Guardar
              </Button>
            </>
          ) : (
            canUpdate &&
            !loading &&
            !failedQuery &&
            permissions.length > 0 && <Button onClick={startEditing}>Editar</Button>
          )}
        </div>
      </header>

      <div>
        {roles.map((role) => (
          <RolePermissionsQuery key={role.id} role={role} onChange={reportQuery} />
        ))}

        {saveError && (
          <p
            role="alert"
            className="m-4 rounded-control bg-danger-bg px-3 py-2 text-sm text-danger"
          >
            {saveError}
          </p>
        )}

        {draft && (
          <p className="px-5 pt-4 text-sm text-fg-2" aria-live="polite">
            {hasChanges
              ? `Se modificarán ${roleChanges.length} ${
                  roleChanges.length === 1 ? "rol" : "roles"
                } y ${permissionChangeCount} ${
                  permissionChangeCount === 1 ? "permiso" : "permisos"
                }.`
              : "No hay cambios pendientes."}
          </p>
        )}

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
          <>
            <div
              aria-hidden="true"
              style={{ top: `calc(3.75rem + ${matrixHeaderHeight}px)` }}
              className="sticky z-20 overflow-hidden bg-surface-2"
            >
              <div className="relative">
                <div className="absolute inset-y-0 left-0 z-30 flex w-64 items-center border-b border-line bg-surface-2 px-4 py-2 font-semibold">
                  Permiso
                </div>
                <table
                  className="w-full min-w-max border-collapse text-left text-sm"
                  style={{ transform: `translateX(-${horizontalScrollLeft}px)` }}
                >
                  <MatrixColumns roles={roles} />
                  <thead>
                    <tr className="border-b border-line bg-surface-2">
                      <th scope="col" className="px-4 py-2">
                        <span className="invisible">Permiso</span>
                      </th>
                      {roles.map((role) => (
                        <th
                          key={role.id}
                          scope="col"
                          className="bg-surface-2 px-4 py-2 text-center font-semibold"
                        >
                          {role.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                </table>
              </div>
            </div>
            <div
              role="region"
              aria-label="Matriz desplazable de permisos"
              className="overflow-x-auto"
              onScroll={(event) => setHorizontalScrollLeft(event.currentTarget.scrollLeft)}
              tabIndex={0}
            >
              <table
                aria-label="Matriz de permisos por rol"
                className="w-full min-w-max border-collapse text-left text-sm"
              >
                <MatrixColumns roles={roles} />
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Permiso</th>
                    {roles.map((role) => (
                      <th key={role.id} scope="col">
                        {role.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((permission) => (
                    <tr key={permission.id} className="border-b border-line last:border-0">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-surface px-4 py-1.5 font-medium"
                      >
                        {permission.description}
                      </th>
                      {roles.map((role) => {
                        const originalAssigned = Boolean(
                          roleQueries[role.id]?.data?.some(
                            (assignedPermission) => assignedPermission.id === permission.id,
                          ),
                        );
                        const assigned = draft
                          ? (draft.permissionIds.get(role.id)?.has(permission.id) ?? false)
                          : originalAssigned;
                        const changed = Boolean(draft) && assigned !== originalAssigned;
                        const disabled = !draft || isAdmin(role) || !canUpdate || isSaving;
                        return (
                          <td
                            key={role.id}
                            className={`px-4 py-1.5 text-center ${changed ? "bg-brand-50" : ""}`}
                          >
                            <span className="inline-flex justify-center">
                              <Checkbox
                                checked={assigned}
                                disabled={disabled}
                                ariaLabel={`${permission.description} para ${role.name}`}
                                onChange={(checked) => togglePermission(role, permission, checked)}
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
          </>
        )}
      </div>

      <PermissionChangeConfirmation
        open={confirmationOpen}
        mode={confirmationMode ?? "save"}
        changes={roleChanges}
        onConfirm={confirmationMode === "discard" ? discardDraft : saveChanges}
        onClose={closeConfirmation}
      />
    </Card>
  );
}
