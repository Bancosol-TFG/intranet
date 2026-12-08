import { Bell, CheckCheck } from "lucide-react";
import { cx } from "../utils/cx";
import { Avatar } from "./Avatar";
import { buttonClasses } from "./buttonStyles";
import { List, ListItem } from "./Display";
import { Popover } from "./Popover";

export type Notice = { id: number; text: string; from: string; when: string; read: boolean };

type NotificationBellProps = {
  notices: Notice[];
  onOpen: (notice: Notice) => void;
  onReadAll: () => void;
};

export function NotificationBell({ notices, onOpen, onReadAll }: NotificationBellProps) {
  const unreadCount = notices.filter((notice) => !notice.read).length;
  return (
    <Popover
      align="right"
      width={340}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-label={`Avisos${unreadCount ? `, ${unreadCount} sin leer` : ""}`}
          onClick={toggle}
          className={cx(
            buttonClasses("ghost", "md", true),
            "relative text-fg-2 hover:text-fg",
            open && "bg-muted text-fg",
          )}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="pointer-events-none absolute -top-0.75 -right-0.75 h-4.5 min-w-4.5 rounded-full border-2 border-surface bg-brand px-1 text-center text-[10px] leading-3.5 font-bold text-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
            <b>Avisos</b>
            <span className="flex-1" />
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onReadAll}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-brand-600 hover:bg-brand-50"
              >
                <CheckCheck size={14} />
                Marcar todo como leído
              </button>
            )}
          </div>
          {notices.length ? (
            <div className="max-h-90 overflow-y-auto overscroll-contain">
              <List>
                {notices.map((notice) => (
                  <ListItem
                    key={notice.id}
                    unread={!notice.read}
                    leading={<Avatar name={notice.from} size="sm" className="size-7 text-[11px]" />}
                    title={notice.text}
                    meta={`${notice.from} · ${notice.when}`}
                    onClick={() => {
                      onOpen(notice);
                      close();
                    }}
                  />
                ))}
              </List>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-fg-2">No tienes avisos.</div>
          )}
        </>
      )}
    </Popover>
  );
}
