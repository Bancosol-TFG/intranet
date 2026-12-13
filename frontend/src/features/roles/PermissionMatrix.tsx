import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { Checkbox } from "../../shared/components/Choice";
import { EmptyState } from "../../shared/components/EmptyState";
import { useToast } from "../../shared/components/toastContext";
import type { Permission, Role } from "./rolesTypes";
import { PermissionChangeConfirmation } from "./PermissionChangeConfirmation";
import { useAssignRolePermission, useRevokeRolePermission, useRolePermissions } from "./useRoles";

type RolePermissionsState = {
  data: Permission[] | undefined;
  error: unknown;
  isError: boolean;
  isPending: boolean;
  refetch: () => Promise<unknown>;
};

type RoleDraft = {
  roleId: number;
  originalIds: Set<number>;
  permissionIds: Set<number>;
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
  canAssign,
  canRevoke,
}: {
  roles: Role[];
  permissions: Permission[];
  canAssign: boolean;
  canRevoke: boolean;
}) {
  const [roleQueries, setRoleQueries] = useState<Record<number, RolePermissionsState>>({});
  const [draft, setDraft] = useState<RoleDraft | null>(null);
  const [pendingEditRoleId, setPendingEditRoleId] = useState<number | null>(null);
  const [confirmationMode, setConfirmationMode] = useState<"edit" | "save" | null>(null);
  const [saveError, setSaveError] = useState("");
  const assignPermission = useAssignRolePermission();
  const revokePermission = useRevokeRolePermission();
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
  const editingRole = roles.find((role) => role.id === draft?.roleId);
  const pendingEditRole = roles.find((role) => role.id === pendingEditRoleId);
  const confirmationRole = confirmationMode === "edit" ? pendingEditRole : editingRole;
  const canEditPermissions = canAssign || canRevoke;
  const assignments =
    draft && editingRole
      ? permissions.filter(
          (permission) =>
            !draft.originalIds.has(permission.id) && draft.permissionIds.has(permission.id),
        )
      : [];
  const revocations =
    draft && editingRole
      ? permissions.filter(
          (permission) =>
            draft.originalIds.has(permission.id) && !draft.permissionIds.has(permission.id),
        )
      : [];
  const hasChanges = assignments.length > 0 || revocations.length > 0;
  const isSaving = assignPermission.isPending || revokePermission.isPending;

  function startEditing(role: Role) {
    setSaveError("");
    setPendingEditRoleId(role.id);
    setConfirmationMode("edit");
  }

  function confirmEdit() {
    if (pendingEditRoleId === null) return;
    const assignedIds = new Set((roleQueries[pendingEditRoleId]?.data ?? []).map(({ id }) => id));
    setDraft({
      roleId: pendingEditRoleId,
      originalIds: assignedIds,
      permissionIds: assignedIds,
    });
    setPendingEditRoleId(null);
    setConfirmationMode(null);
  }

  function cancelEditing() {
    setDraft(null);
    setPendingEditRoleId(null);
    setConfirmationMode(null);
    setSaveError("");
  }

  function closeConfirmation() {
    if (confirmationMode === "edit") setPendingEditRoleId(null);
    setConfirmationMode(null);
  }

  function togglePermission(role: Role, permission: Permission, checked: boolean) {
    if (!draft || role.id !== draft.roleId || role.name.toUpperCase() === "ADMIN") return;
    setDraft((current) => {
      if (!current || current.roleId !== role.id) return current;
      const originallyAssigned = current.originalIds.has(permission.id);
      if (checked !== originallyAssigned && ((checked && !canAssign) || (!checked && !canRevoke))) {
        return current;
      }
      const permissionIds = new Set(current.permissionIds);
      if (checked) permissionIds.add(permission.id);
      else permissionIds.delete(permission.id);
      return { ...current, permissionIds };
    });
  }

  async function saveChanges() {
    if (!draft || !editingRole || !hasChanges) return;
    setSaveError("");
    setConfirmationMode(null);
    try {
      for (const permission of assignments) {
        await assignPermission.mutateAsync({ roleId: draft.roleId, permissionId: permission.id });
      }
      for (const permission of revocations) {
        await revokePermission.mutateAsync({ roleId: draft.roleId, permissionId: permission.id });
      }
      await roleQueries[draft.roleId]?.refetch();
      setDraft(null);
      showToast(`Se han guardado los permisos del rol ${editingRole.name}.`);
    } catch {
      await roleQueries[draft.roleId]?.refetch();
      setDraft(null);
      setSaveError(
        "No se pudieron guardar todos los cambios. Algunos permisos podrían haberse aplicado; se ha actualizado la matriz con el estado del servidor.",
      );
    }
  }

  const confirmationOpen = confirmationMode !== null;

  return (
    <Card title="Matriz de permisos" subtitle="Consulta y gestiona las asignaciones por rol.">
      {roles.map((role) => (
        <RolePermissionsQuery key={role.id} role={role} onChange={reportQuery} />
      ))}

      {saveError && (
        <p role="alert" className="mb-4 rounded-control bg-danger-bg px-3 py-2 text-sm text-danger">
          {saveError}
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
                  <th scope="col" className="sticky left-0 z-10 min-w-64 bg-surface-2 px-4 py-2">
                    Permiso
                  </th>
                  {roles.map((role) => {
                    const isAdminRole = role.name.toUpperCase() === "ADMIN";
                    return (
                      <th
                        key={role.id}
                        scope="col"
                        className="min-w-36 px-4 py-2 text-center font-semibold"
                      >
                        <span className="block">{role.name}</span>
                        {canEditPermissions && !isAdminRole && (
                          <Button
                            size="sm"
                            className="mt-1"
                            disabled={Boolean(draft && draft.roleId !== role.id) || isSaving}
                            onClick={() => startEditing(role)}
                          >
                            {draft?.roleId === role.id ? "Editando" : "Editar"}
                          </Button>
                        )}
                      </th>
                    );
                  })}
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
                      const isEditing = draft?.roleId === role.id;
                      const assigned = isEditing
                        ? draft.permissionIds.has(permission.id)
                        : originalAssigned;
                      const changed = isEditing && assigned !== originalAssigned;
                      const isAdminRole = role.name.toUpperCase() === "ADMIN";
                      const hasDirectionPermission = changed || (assigned ? canRevoke : canAssign);
                      const disabled =
                        !isEditing || isAdminRole || !hasDirectionPermission || isSaving;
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

          {draft && editingRole && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-fg-2">
                {hasChanges
                  ? `${assignments.length} asignaciones y ${revocations.length} revocaciones pendientes.`
                  : "No hay cambios pendientes."}
              </p>
              <div className="flex gap-2">
                <Button disabled={isSaving} onClick={cancelEditing}>
                  Cancelar cambios
                </Button>
                <Button
                  variant="primary"
                  disabled={!hasChanges || isSaving}
                  onClick={() => setConfirmationMode("save")}
                >
                  Guardar cambios
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {confirmationRole && (
        <PermissionChangeConfirmation
          open={confirmationOpen}
          mode={confirmationMode ?? "edit"}
          roleName={confirmationRole.name}
          assignments={assignments}
          revocations={revocations}
          onConfirm={confirmationMode === "edit" ? confirmEdit : saveChanges}
          onClose={closeConfirmation}
        />
      )}
    </Card>
  );
}
