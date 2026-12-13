import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../shared/api/client";
import { clearSession } from "../../shared/api/session";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { Checkbox } from "../../shared/components/Choice";
import { EmptyState } from "../../shared/components/EmptyState";
import { useToast } from "../../shared/components/toastContext";
import { PermissionChangeConfirmation } from "./PermissionChangeConfirmation";
import type { Permission, Role } from "./rolesTypes";
import { useRolePermissions, useUpdateRolePermissions } from "./useRoles";

const ADMIN_ROLE_ID = 1;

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
  return role.id === ADMIN_ROLE_ID;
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
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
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
  const matrixColumnsStyle = {
    gridTemplateColumns: `fit-content(33cqw) repeat(${roles.length}, minmax(8rem, 1fr)) minmax(0, 1fr)`,
  };

  return (
    <Card
      className="flex h-[80vh] min-h-0 shrink-0 flex-col overflow-hidden"
      contentClassName="@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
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

      <div
        role="region"
        aria-label="Matriz desplazable de permisos"
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        {roles.map((role) => (
          <RolePermissionsQuery key={role.id} role={role} onChange={reportQuery} />
        ))}

        {saveError && (
          <p
            role="alert"
            className="m-4 shrink-0 rounded-control bg-danger-bg px-3 py-2 text-sm text-danger"
          >
            {saveError}
          </p>
        )}

        {draft && (
          <p className="shrink-0 px-5 pt-4 text-sm text-fg-2" aria-live="polite">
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
          <div
            role="status"
            className="grid min-h-0 flex-1 place-items-center px-2 py-10 text-center text-sm text-fg-2"
          >
            Cargando asignaciones de permisos…
          </div>
        ) : failedQuery ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-4 py-10 text-center">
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
          <div className="grid min-h-0 flex-1 place-items-center">
            <EmptyState title="No hay permisos" text="Todavía no hay permisos en el catálogo." />
          </div>
        ) : (
          <div
            role="table"
            aria-label="Matriz de permisos por rol"
            aria-colcount={roles.length + 1}
            aria-rowcount={permissions.length + 1}
            className="flex min-h-0 min-w-0 flex-1 flex-col"
          >
            <div
              role="rowgroup"
              className="shrink-0 min-w-0 overflow-x-auto overflow-y-hidden border-b border-line bg-surface-2 pr-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onScroll={(event) => {
                const body = bodyScrollRef.current;
                if (body && body.scrollLeft !== event.currentTarget.scrollLeft) {
                  body.scrollLeft = event.currentTarget.scrollLeft;
                }
              }}
              ref={headerScrollRef}
            >
              <div role="row" className="grid w-max min-w-full" style={matrixColumnsStyle}>
                <div
                  role="columnheader"
                  className="sticky left-0 z-20 min-w-0 bg-surface-2 py-2 pr-[5px] pl-4 font-semibold"
                >
                  <div
                    aria-hidden="true"
                    className="invisible h-0 w-max overflow-hidden whitespace-nowrap text-sm font-medium"
                  >
                    {permissions.map((permission) => (
                      <span key={permission.id} className="block">
                        {permission.description}
                      </span>
                    ))}
                  </div>
                  <span className="absolute top-1/2 left-4 -translate-y-1/2">Permiso</span>
                </div>
                {roles.map((role) => (
                  <div
                    key={role.id}
                    role="columnheader"
                    className="min-w-0 bg-surface-2 px-2 py-2 text-center font-semibold"
                  >
                    <span className="mx-auto block max-w-32 break-words">{role.name}</span>
                  </div>
                ))}
                <div aria-hidden="true" />
              </div>
            </div>
            <div
              role="rowgroup"
              className="grid min-h-0 min-w-0 flex-1 content-start overflow-auto overscroll-contain [scrollbar-gutter:stable]"
              style={matrixColumnsStyle}
              tabIndex={0}
              onScroll={(event) => {
                const header = headerScrollRef.current;
                if (header && header.scrollLeft !== event.currentTarget.scrollLeft) {
                  header.scrollLeft = event.currentTarget.scrollLeft;
                }
              }}
              ref={bodyScrollRef}
            >
              {permissions.map((permission) => (
                <div
                  key={permission.id}
                  role="row"
                  className="col-span-full grid grid-cols-subgrid"
                >
                  <div
                    role="rowheader"
                    className="sticky left-0 z-10 min-w-0 border-b border-line bg-surface py-1.5 pr-[5px] pl-4 font-medium"
                  >
                    {permission.description}
                  </div>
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
                      <div
                        key={role.id}
                        role="cell"
                        className={`grid min-w-0 min-h-9 place-items-center border-b border-line px-2 py-1.5 text-center ${changed ? "bg-brand-50" : ""}`}
                      >
                        <Checkbox
                          checked={assigned}
                          disabled={disabled}
                          ariaLabel={`${permission.description} para ${role.name}`}
                          onChange={(checked) => togglePermission(role, permission, checked)}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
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
