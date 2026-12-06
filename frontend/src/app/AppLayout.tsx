import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "../shared/components/AppShell";
import type { PaletteEntry } from "../shared/components/CommandPalette";
import type { Notice } from "../shared/components/NotificationBell";
import { Sidebar } from "../shared/components/Sidebar";
import { Topbar } from "../shared/components/Topbar";
import { getCurrentUser } from "../shared/api/session";
import { crumbsFor, NAV_ITEMS } from "./navigation";
import { useTheme } from "./useTheme";

const GUEST_NAME = "Invitado";
const GUEST_ROLE = "Sin sesión";
const PALETTE_GROUP = "Pantallas";

const PALETTE_ENTRIES: PaletteEntry[] = NAV_ITEMS.filter((item) => item.to).map((item) => ({
  id: String(item.to),
  label: item.label,
  group: PALETTE_GROUP,
  icon: item.icon,
}));

export function AppLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { dark, toggleTheme } = useTheme();
  const [notices, setNotices] = useState<Notice[]>([]);
  const user = getCurrentUser();
  const userName = user ? [user.firstName, user.surname].filter(Boolean).join(" ") : GUEST_NAME;
  const roleName = user?.roles[0] ?? GUEST_ROLE;
  return (
    <AppShell
      sidebar={<Sidebar items={NAV_ITEMS} />}
      topbar={
        <Topbar
          crumbs={crumbsFor(pathname)}
          userName={userName}
          roleName={roleName}
          dark={dark}
          onToggleTheme={toggleTheme}
          paletteEntries={PALETTE_ENTRIES}
          onPaletteSelect={(entry) => void navigate({ to: entry.id })}
          notices={notices}
          onNoticeOpen={(notice) =>
            setNotices(
              notices.map((item) => (item.id === notice.id ? { ...item, read: true } : item)),
            )
          }
          onNoticesReadAll={() => setNotices(notices.map((item) => ({ ...item, read: true })))}
        />
      }
    >
      <Outlet />
    </AppShell>
  );
}
