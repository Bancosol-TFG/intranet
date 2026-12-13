import { useState } from "react";
import { Button } from "../../shared/components/Button";
import { Checkbox } from "../../shared/components/Choice";
import { Modal } from "../../shared/components/Overlay";
import type { Permission } from "./rolesTypes";

type RolePermissionChange = {
  roleId: number;
  roleName: string;
  assignments: Permission[];
  revocations: Permission[];
};

type PermissionChangeConfirmationProps = {
  open: boolean;
  mode: "save" | "discard";
  changes: RolePermissionChange[];
  onConfirm: () => void;
  onClose: () => void;
};

export function PermissionChangeConfirmation({
  open,
  mode,
  changes,
  onConfirm,
  onClose,
}: PermissionChangeConfirmationProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const permissionChangeCount = changes.reduce(
    (total, change) => total + change.assignments.length + change.revocations.length,
    0,
  );

  function closeDialog() {
    setAcknowledged(false);
    onClose();
  }

  function confirm() {
    if (mode === "save" && !acknowledged) return;
    setAcknowledged(false);
    onConfirm();
  }

  return (
    <Modal
      open={open}
      title={mode === "save" ? "Confirmar cambios de permisos" : "Descartar borrador"}
      onClose={closeDialog}
      footer={
        <>
          <Button onClick={closeDialog}>
            {mode === "save" ? "Volver a la matriz" : "Seguir editando"}
          </Button>
          <Button
            variant={mode === "save" ? "primary" : "danger-solid"}
            disabled={mode === "save" && !acknowledged}
            onClick={confirm}
          >
            {mode === "save" ? "Confirmar y guardar" : "Descartar cambios"}
          </Button>
        </>
      }
    >
      {mode === "discard" ? (
        <p className="text-sm text-fg-2">
          Se descartarán todos los cambios del borrador de la matriz. Esta acción no modifica los
          permisos guardados.
        </p>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-fg-2">
            Se modificarán {changes.length} {changes.length === 1 ? "rol" : "roles"} y{" "}
            {permissionChangeCount} {permissionChangeCount === 1 ? "permiso" : "permisos"} en total.
          </p>
          <div className="max-h-48 space-y-3 overflow-y-auto">
            {changes.map((change) => (
              <section key={change.roleId}>
                <h3 className="font-semibold">{change.roleName}</h3>
                {change.assignments.length > 0 && (
                  <div className="mt-1">
                    <h4 className="font-medium text-ok">
                      Se asignarán ({change.assignments.length})
                    </h4>
                    <ul className="list-inside list-disc text-fg-2">
                      {change.assignments.map((permission) => (
                        <li key={permission.id}>{permission.description}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {change.revocations.length > 0 && (
                  <div className="mt-1">
                    <h4 className="font-medium text-danger">
                      Se revocarán ({change.revocations.length})
                    </h4>
                    <ul className="list-inside list-disc text-fg-2">
                      {change.revocations.map((permission) => (
                        <li key={permission.id}>{permission.description}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}
          </div>
          <p className="rounded-control bg-warn-bg px-3 py-2 text-warn">
            Al guardar, se revocarán las sesiones de todos los usuarios. Todos tendrán que iniciar
            sesión de nuevo.
          </p>
          <Checkbox
            checked={acknowledged}
            onChange={setAcknowledged}
            label="Entiendo y acepto que se cerrarán todas las sesiones."
          />
        </div>
      )}
    </Modal>
  );
}
