import { useState } from "react";
import { Button } from "../../shared/components/Button";
import { Checkbox } from "../../shared/components/Choice";
import { Modal } from "../../shared/components/Overlay";
import type { Permission } from "./rolesTypes";

const EDIT_ACKNOWLEDGMENT = "Sé lo que estoy haciendo y entiendo el impacto";

type PermissionChangeConfirmationProps = {
  open: boolean;
  mode: "edit" | "save";
  roleName: string;
  assignments?: Permission[];
  revocations?: Permission[];
  onConfirm: () => void;
  onClose: () => void;
};

export function PermissionChangeConfirmation({
  open,
  mode,
  roleName,
  assignments = [],
  revocations = [],
  onConfirm,
  onClose,
}: PermissionChangeConfirmationProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  function closeDialog() {
    setAcknowledged(false);
    onClose();
  }

  function confirm() {
    if (mode === "edit" && !acknowledged) return;
    setAcknowledged(false);
    onConfirm();
  }

  return (
    <Modal
      open={open}
      title={mode === "edit" ? "Editar permisos del rol" : "Confirmar cambios de permisos"}
      onClose={closeDialog}
      footer={
        <>
          <Button onClick={closeDialog}>Cancelar</Button>
          <Button variant="primary" disabled={mode === "edit" && !acknowledged} onClick={confirm}>
            {mode === "edit" ? "Continuar" : "Confirmar y guardar"}
          </Button>
        </>
      }
    >
      {mode === "edit" ? (
        <div className="space-y-4">
          <p className="text-sm text-fg-2">
            El cambio afectará a todas las personas con el rol <strong>{roleName}</strong>. Puede
            conceder acceso a datos y operaciones o bloquear funciones.
          </p>
          <Checkbox checked={acknowledged} onChange={setAcknowledged} label={EDIT_ACKNOWLEDGMENT} />
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-fg-2">
            Revisa las asignaciones y revocaciones que se aplicarán al rol{" "}
            <strong>{roleName}</strong>.
          </p>
          {assignments.length > 0 && (
            <div>
              <h3 className="font-semibold text-ok">Se asignarán ({assignments.length})</h3>
              <ul className="mt-1 list-inside list-disc text-fg-2">
                {assignments.map((permission) => (
                  <li key={permission.id}>{permission.description}</li>
                ))}
              </ul>
            </div>
          )}
          {revocations.length > 0 && (
            <div>
              <h3 className="font-semibold text-danger">Se revocarán ({revocations.length})</h3>
              <ul className="mt-1 list-inside list-disc text-fg-2">
                {revocations.map((permission) => (
                  <li key={permission.id}>{permission.description}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
