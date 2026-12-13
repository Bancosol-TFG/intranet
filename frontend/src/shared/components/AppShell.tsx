import type { ReactNode } from "react";

export function AppShell({
  sidebar,
  topbar,
  children,
}: {
  sidebar: ReactNode;
  topbar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {sidebar}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 shrink-0">{topbar}</div>
        <main className="isolate w-full max-w-350 px-6 pt-4 pb-8">{children}</main>
      </div>
    </div>
  );
}
