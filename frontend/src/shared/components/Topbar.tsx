import { ChevronDown, HelpCircle, LogOut, Moon, Search, Sun, User } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cx } from "../utils/cx";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { Alert } from "./Display";
import { CommandPalette, type PaletteEntry } from "./CommandPalette";
import { NotificationBell, type Notice } from "./NotificationBell";
import { Drawer } from "./Overlay";
import { Menu, Popover, type MenuEntry } from "./Popover";
import { Tooltip } from "./Tooltip";

const DEFAULT_HELP_TEXT = "Esta vista todavía no tiene ayuda específica.";
const PALETTE_SHORTCUT_KEY = "k";

type TopbarProps = {
  crumbs: string[];
  userName: string;
  roleName: string;
  dark: boolean;
  onToggleTheme: () => void;
  paletteEntries: PaletteEntry[];
  onPaletteSelect: (entry: PaletteEntry) => void;
  notices: Notice[];
  onNoticeOpen: (notice: Notice) => void;
  onNoticesReadAll: () => void;
  onProfile?: () => void;
  onLogout?: () => void;
  helpText?: string;
};

function usePaletteShortcut(onOpen: () => void) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === PALETTE_SHORTCUT_KEY) {
        event.preventDefault();
        onOpen();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onOpen]);
}

function userMenuItems({
  dark,
  onToggleTheme,
  onProfile,
  onLogout,
}: Pick<TopbarProps, "dark" | "onToggleTheme" | "onProfile" | "onLogout">) {
  const items: MenuEntry[] = [];
  if (onProfile) items.push({ label: "Mi perfil", icon: User, onSelect: onProfile });
  items.push({
    label: dark ? "Tema claro" : "Tema oscuro",
    icon: dark ? Sun : Moon,
    onSelect: onToggleTheme,
  });
  if (onLogout)
    items.push("divider", {
      label: "Cerrar sesión",
      icon: LogOut,
      danger: true,
      onSelect: onLogout,
    });
  return items;
}

export function Topbar(props: TopbarProps) {
  const {
    crumbs,
    userName,
    roleName,
    dark,
    onToggleTheme,
    paletteEntries,
    onPaletteSelect,
    notices,
    onNoticeOpen,
    onNoticesReadAll,
    helpText = DEFAULT_HELP_TEXT,
  } = props;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  usePaletteShortcut(openPalette);
  const currentView = crumbs[crumbs.length - 1];
  return (
    <>
      <header className="sticky top-0 z-10 flex h-15 items-center gap-2.5 border-b border-line bg-canvas/85 px-6 backdrop-blur-sm">
        <nav aria-label="Migas de pan" className="flex flex-1 gap-2 text-fg-3">
          {crumbs.map((crumb, index) =>
            index === crumbs.length - 1 ? (
              <b key={crumb} aria-current="page" className="text-fg">
                {crumb}
              </b>
            ) : (
              <span key={crumb}>{crumb} ›</span>
            ),
          )}
        </nav>
        <button
          type="button"
          onClick={openPalette}
          className="flex h-9 min-w-55 items-center gap-2 rounded-control border border-line bg-surface px-3 text-fg-3 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg-2"
        >
          <Search size={16} />
          Buscar…
          <kbd className="ml-auto">Ctrl K</kbd>
        </button>
        <Tooltip content="Ayuda de esta vista" placement="bottom">
          <Button
            variant="ghost"
            icon={HelpCircle}
            label="Ayuda de esta vista"
            onClick={() => setHelpOpen(true)}
          />
        </Tooltip>
        <NotificationBell notices={notices} onOpen={onNoticeOpen} onReadAll={onNoticesReadAll} />
        <Tooltip content={dark ? "Tema claro" : "Tema oscuro"} placement="bottom">
          <Button
            variant="ghost"
            icon={dark ? Sun : Moon}
            label="Cambiar tema"
            onClick={onToggleTheme}
          />
        </Tooltip>
        <Popover
          align="right"
          trigger={({ open, toggle }) => (
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={toggle}
              className={cx(
                "flex items-center gap-2.5 rounded-full border bg-surface py-1 pr-2.5 pl-1 transition-colors hover:border-line-strong hover:bg-surface-2",
                open ? "border-line-strong bg-surface-2" : "border-line",
              )}
            >
              <Avatar name={userName} />
              <span className="text-left leading-tight">
                <b className="block text-xs">{userName}</b>
                <span className="text-xs text-fg-3">{roleName}</span>
              </span>
              <ChevronDown
                size={14}
                className={cx("ml-0.5 text-fg-3 transition-transform", open && "rotate-180")}
              />
            </button>
          )}
        >
          {(close) => (
            <Menu
              onClose={close}
              header={
                <>
                  <b>{userName}</b>
                  <div className="text-xs text-fg-2">{roleName}</div>
                </>
              }
              items={userMenuItems(props)}
            />
          )}
        </Popover>
      </header>
      <CommandPalette
        open={paletteOpen}
        entries={paletteEntries}
        onSelect={onPaletteSelect}
        onClose={() => setPaletteOpen(false)}
      />
      <Drawer open={helpOpen} title={`Ayuda · ${currentView}`} onClose={() => setHelpOpen(false)}>
        <Alert tone="info">{helpText}</Alert>
      </Drawer>
    </>
  );
}
