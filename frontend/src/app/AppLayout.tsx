import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLogout, useSessionBootstrap, useSessionUser } from "../features/auth/useAuth";
import { AppShell } from "../shared/components/AppShell";
import type { PaletteEntry } from "../shared/components/CommandPalette";
import type { Notice } from "../shared/components/NotificationBell";
import { Sidebar } from "../shared/components/Sidebar";
import { Topbar } from "../shared/components/Topbar";
import { crumbsFor, navigationForPermissions } from "./navigation";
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
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { dark, toggleTheme } = useTheme();
  const [notices, setNotices] = useState<Notice[]>([]);
  const user = useSessionUser();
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
  const navItems = navigationForPermissions(user?.permissions ?? []);
  const paletteEntries: PaletteEntry[] = navItems
    .filter((item) => item.to)
    .map((item) => ({
      id: String(item.to),
      label: item.label,
      group: PALETTE_GROUP,
      icon: item.icon,
    }));
  const handleLogout = async () => {
    await submitLogout();
    await navigate({ to: LOGIN_ROUTE, replace: true });
  };

  return (
    <AppShell
      sidebar={<Sidebar items={navItems} />}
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
      <Outlet />
    </AppShell>
  );
}
