import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "../../shared/components/Button";
import { Alert } from "../../shared/components/Display";
import { Field, TextInput } from "../../shared/components/Form";
import { useToast } from "../../shared/components/toastContext";
import { AuthShell } from "./AuthShell";
import { useChangePassword, useLogout, useSessionUser } from "./useAuth";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const user = useSessionUser();
  const { submitChangePassword, submitting, errorMessage, setErrorMessage } = useChangePassword();
  const { submitLogout, loggingOut } = useLogout();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const subtitle = user?.mustChangePassword
    ? "Tu cuenta tiene una contraseña temporal. Debes cambiarla antes de entrar en la intranet."
    : "Elige una nueva contraseña de al menos 8 caracteres. Se cerrarán tus sesiones activas.";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Las contraseñas nuevas no coinciden.");
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage("La nueva contraseña debe ser distinta de la actual.");
      return;
    }
    const changed = await submitChangePassword({ currentPassword, newPassword });
    if (!changed) {
      return;
    }
    toast("Contraseña actualizada. Inicia sesión con tu nueva contraseña.");
    await navigate({ to: "/login", replace: true });
  };

  const handleLogout = async () => {
    await submitLogout();
    await navigate({ to: "/login", replace: true });
  };

  return (
    <AuthShell title="Cambiar contraseña" subtitle={subtitle}>
      <form className="flex flex-col gap-4" onSubmit={(event) => void handleSubmit(event)}>
        {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}

        <Field label="Contraseña actual" required>
          <TextInput
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            maxLength={MAX_PASSWORD_LENGTH}
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={submitting || loggingOut}
          />
        </Field>

        <Field label="Nueva contraseña" required hint="Mínimo 8 caracteres.">
          <TextInput
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            disabled={submitting || loggingOut}
          />
        </Field>

        <Field label="Repetir nueva contraseña" required>
          <TextInput
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            disabled={submitting || loggingOut}
          />
        </Field>

        <Button
          type="submit"
          variant="primary"
          disabled={submitting || loggingOut}
          className="mt-1 h-10 w-full justify-center"
        >
          {submitting ? "Guardando…" : "Guardar contraseña"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          disabled={submitting || loggingOut}
          onClick={() => void handleLogout()}
          className="w-full justify-center"
        >
          Cerrar sesión
        </Button>
      </form>
    </AuthShell>
  );
}
