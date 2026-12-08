import { useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "../../shared/components/Button";
import { Alert } from "../../shared/components/Display";
import { Field, TextInput } from "../../shared/components/Form";
import { AuthShell } from "./AuthShell";
import { useLogin } from "./useAuth";

const MAX_EMAIL_LENGTH = 255;
const MAX_PASSWORD_LENGTH = 72;

export function LoginPage() {
  const navigate = useNavigate();
  const { submitLogin, submitting, errorMessage } = useLogin();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const session = await submitLogin({ identifier, password });
    if (!session) {
      return;
    }
    const targetRoute = session.user.mustChangePassword ? "/change-password" : "/";
    await navigate({ to: targetRoute, replace: true });
  };

  return (
    <AuthShell
      title="Iniciar sesión"
      subtitle="Los voluntarios no necesitan cuenta: los gestiona su entidad."
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void handleSubmit(event)}>
        {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}

        <Field label="Correo electrónico" required>
          <TextInput
            name="identifier"
            type="email"
            autoComplete="username"
            placeholder="nombre@bancosol.com"
            maxLength={MAX_EMAIL_LENGTH}
            required
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            disabled={submitting}
          />
        </Field>

        <Field label="Contraseña" required>
          <div className="relative">
            <TextInput
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              maxLength={MAX_PASSWORD_LENGTH}
              required
              className="pr-10"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
            />
            <button
              type="button"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-fg-3 hover:text-fg"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>

        <Button
          type="submit"
          variant="primary"
          disabled={submitting}
          className="mt-1 h-10 w-full justify-center"
        >
          {submitting ? "Entrando…" : "Entrar"}
        </Button>

        <p className="text-xs leading-relaxed text-fg-2">
          ¿Has olvidado la contraseña? Pide a Administración que te la restablezca. En el primer
          acceso se cambia la contraseña temporal.
        </p>
      </form>
    </AuthShell>
  );
}
