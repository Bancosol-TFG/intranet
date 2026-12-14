import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLogout, useSessionBootstrap, useSessionUser } from "../features/auth/useAuth";
import { subscribeForbidden } from "../shared/api/client";
import { AppShell } from "../shared/components/AppShell";
import { Card } from "../shared/components/Card";
import type { PaletteEntry } from "../shared/components/CommandPalette";
import { EmptyState } from "../shared/components/EmptyState";
import type { Notice } from "../shared/components/NotificationBell";
import { PageHeader } from "../shared/components/PageHeader";
import { Sidebar } from "../shared/components/Sidebar";
import { useToast } from "../shared/components/toastContext";
import { Topbar } from "../shared/components/Topbar";
import { usePermissions } from "../shared/permissions/usePermissions";
import { crumbsFor, findNavItemForPath, navigationForPermissions } from "./navigation";
import { useTheme } from "./useTheme";

const GUEST_NAME = "Invitado";
const GUEST_ROLE = "Sin sesión";
const PALETTE_GROUP = "Pantallas";
const LOGIN_ROUTE = "/login";
const CHANGE_PASSWORD_ROUTE = "/change-password";
const HOME_ROUTE = "/";
const AUTH_ROUTES = new Set([LOGIN_ROUTE, CHANGE_PASSWORD_ROUTE]);

function redirectTargetFor(pathname: string, hasUser: boolean, mustChangePassword: boolean) {
  if (!hasUser) {
    return pathname === LOGIN_ROUTE ? null : LOGIN_ROUTE;
  }
  if (mustChangePassword) {
    return pathname === CHANGE_PASSWORD_ROUTE ? null : CHANGE_PASSWORD_ROUTE;
  }
  return pathname === LOGIN_ROUTE ? HOME_ROUTE : null;
}

export function AppLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({
    select: (state) => state.matches[state.matches.length - 1]?.pathname ?? state.location.pathname,
  });
  const { dark, toggleTheme } = useTheme();
  const showToast = useToast();
  const [notices, setNotices] = useState<Notice[]>([]);
  const user = useSessionUser();
  const { permissions, matches } = usePermissions();
  const checkingSession = useSessionBootstrap();
  const { submitLogout } = useLogout();
  const redirectTo = checkingSession
    ? null
    : redirectTargetFor(pathname, user !== null, Boolean(user?.mustChangePassword));

  useEffect(() => {
    if (redirectTo) {
      void navigate({ to: redirectTo, replace: true });
    }
  }, [navigate, redirectTo]);

  useEffect(() => {
    return subscribeForbidden((event) => {
      showToast(event.message, { tone: "danger" });
    });
  }, [showToast]);

  if (checkingSession || redirectTo) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas text-sm text-fg-2">
        Comprobando sesión…
      </div>
    );
  }

  if (AUTH_ROUTES.has(pathname)) {
    return <Outlet />;
  }

  const userName = user ? [user.firstName, user.surname].filter(Boolean).join(" ") : GUEST_NAME;
  const roleName = user?.roles[0] ?? GUEST_ROLE;
  const visibleNavItems = navigationForPermissions(permissions);
  const paletteEntries: PaletteEntry[] = visibleNavItems
    .filter((item) => item.to)
    .map((item) => ({
      id: String(item.to),
      label: item.label,
      group: PALETTE_GROUP,
      icon: item.icon,
    }));
  const activeNavItem = findNavItemForPath(pathname);
  const hasRouteAccess = matches(activeNavItem?.access);

  const handleLogout = async () => {
    await submitLogout();
    await navigate({ to: LOGIN_ROUTE, replace: true });
  };

  return (
    <AppShell
      sidebar={<Sidebar items={visibleNavItems} />}
      topbar={
        <Topbar
          crumbs={crumbsFor(pathname)}
          userName={userName}
          roleName={roleName}
          dark={dark}
          onToggleTheme={toggleTheme}
          paletteEntries={paletteEntries}
          onPaletteSelect={(entry) => void navigate({ to: entry.id })}
          notices={notices}
          onNoticeOpen={(notice) =>
            setNotices(
              notices.map((item) => (item.id === notice.id ? { ...item, read: true } : item)),
            )
          }
          onNoticesReadAll={() => setNotices(notices.map((item) => ({ ...item, read: true })))}
          onLogout={() => void handleLogout()}
        />
      }
    >
      {hasRouteAccess ? (
        <Outlet />
      ) : (
        <>
          <PageHeader title={activeNavItem?.label ?? "Acceso restringido"} />
          <Card>
            <EmptyState
              icon={ShieldAlert}
              title="Sin permisos de acceso"
              text="Tu rol no tiene permiso para acceder a esta sección."
            />
          </Card>
        </>
      )}
    </AppShell>
  );
}
