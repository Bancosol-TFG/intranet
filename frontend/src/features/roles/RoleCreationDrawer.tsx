import { useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/components/Button";
import { Checkbox } from "../../shared/components/Choice";
import { Field, Textarea, TextInput } from "../../shared/components/Form";
import { Drawer } from "../../shared/components/Overlay";
import { useToast } from "../../shared/components/toastContext";
import { useCreateRole } from "./useRoles";

const ROLE_NAME_MAX_LENGTH = 255;
const ACKNOWLEDGMENT = "Entiendo el impacto y sé lo que estoy haciendo";

export function RoleCreationDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createRole = useCreateRole();
  const showToast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const trimmedName = name.trim();

  function closeDrawer() {
    setName("");
    setDescription("");
    setAcknowledged(false);
    setErrorMessage("");
    createRole.reset();
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmedName || trimmedName.length > ROLE_NAME_MAX_LENGTH || !acknowledged) return;
    setErrorMessage("");
    try {
      await createRole.mutateAsync({
        name: trimmedName,
        description: description.trim() || null,
      });
      showToast(`Se ha creado el rol ${trimmedName} sin permisos asignados.`);
      closeDrawer();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError && error.status === 409
          ? "Ya existe un rol con ese nombre. Elige otro nombre."
          : error instanceof ApiError
            ? error.message
            : "No se ha podido crear el rol. Inténtalo de nuevo.",
      );
    }
  }

  const canCreate =
    Boolean(trimmedName) &&
    trimmedName.length <= ROLE_NAME_MAX_LENGTH &&
    acknowledged &&
    !createRole.isPending;

  return (
    <Drawer
      open={open}
      title="Crear rol"
      subtitle="Los roles nuevos no reciben permisos automáticamente."
      onClose={closeDrawer}
      footer={
        <>
          <Button onClick={closeDrawer}>Cancelar</Button>
          <Button variant="primary" type="submit" form="role-creation-form" disabled={!canCreate}>
            {createRole.isPending ? "Creando…" : "Crear rol"}
          </Button>
        </>
      }
    >
      <form id="role-creation-form" className="space-y-5" onSubmit={handleSubmit}>
        <Field label="Nombre" required hint="Máximo 255 caracteres.">
          <TextInput
            value={name}
            maxLength={ROLE_NAME_MAX_LENGTH}
            autoComplete="off"
            aria-label="Nombre"
            aria-invalid={Boolean(errorMessage)}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Descripción" hint="Opcional.">
          <Textarea
            value={description}
            aria-label="Descripción"
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>

        <div className="rounded-card border border-warn bg-warn-bg p-4 text-sm">
          <p className="font-semibold text-warn">Aviso sobre permisos</p>
          <p className="mt-1 text-fg-2">
            El rol empezará sin permisos. Asignarlos puede dar acceso a datos y operaciones a todas
            las personas que tengan este rol.
          </p>
          <div className="mt-4">
            <Checkbox checked={acknowledged} onChange={setAcknowledged} label={ACKNOWLEDGMENT} />
          </div>
        </div>

        {trimmedName.length > ROLE_NAME_MAX_LENGTH && (
          <p className="text-sm text-danger">El nombre no puede superar 255 caracteres.</p>
        )}
        {errorMessage && (
          <p role="alert" className="text-sm text-danger">
            {errorMessage}
          </p>
        )}
      </form>
    </Drawer>
  );
}
