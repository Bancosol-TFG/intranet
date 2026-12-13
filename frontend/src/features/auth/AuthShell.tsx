import { Heart } from "lucide-react";
import type { ReactNode } from "react";

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5 text-[15px] font-bold tracking-wide">
          <span className="grid size-8 place-items-center rounded-control bg-white/20">
            <Heart size={18} />
          </span>
          BANCOSOL
        </div>
        <div>
          <h2 className="max-w-[440px] text-4xl leading-[1.15] font-bold tracking-[-0.03em]">
            Organiza el voluntariado de cada recogida, sin hojas de cálculo.
          </h2>
          <p className="mt-4 max-w-[420px] text-sm text-white/85">
            Tiendas, colaboradores, grupos y turnos en un único lugar para todo el equipo.
          </p>
        </div>
        <div className="text-xs text-white/70">Intranet de gestión de voluntariado · Bancosol</div>
      </aside>

      <main className="grid place-items-center p-8">
        <div className="w-full max-w-[380px]">
          <div className="mb-6 flex items-center gap-2.5 text-[15px] font-bold tracking-wide text-fg lg:hidden">
            <span className="grid size-8 place-items-center rounded-control bg-brand text-white">
              <Heart size={18} />
            </span>
            BANCOSOL
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{title}</h1>
          <p className="mt-1.5 text-sm text-fg-2">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
