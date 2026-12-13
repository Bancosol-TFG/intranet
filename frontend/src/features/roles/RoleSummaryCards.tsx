import { Users } from "lucide-react";
import { Card } from "../../shared/components/Card";
import type { Role } from "./rolesTypes";

const MISSING_DESCRIPTION = "Sin descripción disponible.";

function userCountLabel(userCount: number) {
  return `${userCount} ${userCount === 1 ? "usuario" : "usuarios"}`;
}

export function RoleSummaryCards({ roles }: { roles: Role[] }) {
  return (
    <div className="mb-5 grid shrink-0 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {roles.map((role) => (
        <Card key={role.id} className="min-w-0" padded>
          <div className="flex min-h-27 flex-col">
            <h2 className="font-semibold">{role.name}</h2>
            <p className="mt-1 flex-1 text-sm text-fg-2">
              {role.description ?? MISSING_DESCRIPTION}
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-3">
              <Users size={14} aria-hidden="true" />
              <span>{userCountLabel(role.userCount)}</span>
            </p>
          </div>
        </Card>
      ))}
    </div>
  );
}
