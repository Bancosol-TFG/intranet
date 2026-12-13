import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, refreshSession } from "../../shared/api/client";
import { getCurrentUser, subscribeSession } from "../../shared/api/session";
import { authApi, type ChangePasswordPayload, type LoginCredentials } from "./authApi";

const FALLBACK_LOGIN_ERROR = "No se ha podido iniciar sesión. Inténtalo de nuevo.";
const INVALID_PASSWORD_ERROR =
  "La contraseña actual no es correcta o la nueva no cumple los requisitos.";
const FALLBACK_PASSWORD_ERROR = "No se ha podido cambiar la contraseña. Inténtalo de nuevo.";

export function useSessionUser() {
  return useSyncExternalStore(subscribeSession, getCurrentUser, getCurrentUser);
}

export function useSessionBootstrap() {
  const [checking, setChecking] = useState(() => getCurrentUser() === null);

  useEffect(() => {
    if (getCurrentUser() !== null) {
      return;
    }
    let active = true;
    void refreshSession()
      .catch(() => false)
      .finally(() => {
        if (active) {
          setChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return checking;
}

export function useLogin() {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitLogin = useCallback(async (credentials: LoginCredentials) => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      return await authApi.login(credentials);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : FALLBACK_LOGIN_ERROR);
      return null;
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { submitLogin, submitting, errorMessage };
}

export function useLogout() {
  const [loggingOut, setLoggingOut] = useState(false);

  const submitLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await authApi.logout();
    } catch {
      return;
    } finally {
      setLoggingOut(false);
    }
  }, []);

  return { submitLogout, loggingOut };
}

export function useChangePassword() {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitChangePassword = useCallback(async (payload: ChangePasswordPayload) => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await authApi.changePassword(payload);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        setErrorMessage(INVALID_PASSWORD_ERROR);
      } else {
        setErrorMessage(error instanceof ApiError ? error.message : FALLBACK_PASSWORD_ERROR);
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { submitChangePassword, submitting, errorMessage, setErrorMessage };
}
