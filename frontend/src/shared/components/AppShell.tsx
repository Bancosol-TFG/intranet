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
        {topbar}
        <main className="w-full max-w-350 px-6 pt-4 pb-8">{children}</main>
      </div>
    </div>
  );
}
