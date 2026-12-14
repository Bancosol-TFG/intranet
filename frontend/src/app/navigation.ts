import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  FileText,
  Flag,
  Home,
  Map,
  MapPin,
  Route,
  Settings,
  Shield,
  Store,
  Users,
} from "lucide-react";
import { CAMPAIGN_NAV_GROUP, GENERAL_NAV_GROUP, type NavItem } from "../shared/components/Sidebar";
import {
  filterByPermissions,
  PERMISSIONS,
  type PermissionCollection,
  type PermissionRequirement,
} from "../shared/permissions/permissions";

export type AppNavItem = NavItem & {
  access?: PermissionRequirement;
};

const CAMPAIGN_TYPES_ACCESS: PermissionRequirement = {
  anyOf: [
    PERMISSIONS.CAMPAIGN_TYPE_LIST,
    PERMISSIONS.CAMPAIGN_TYPE_READ,
    PERMISSIONS.CAMPAIGN_TYPE_CREATE,
    PERMISSIONS.CAMPAIGN_TYPE_UPDATE,
    PERMISSIONS.CAMPAIGN_TYPE_DELETE,
  ],
};

export const NAV_ITEMS: AppNavItem[] = [
  { label: "Inicio", icon: Home, group: GENERAL_NAV_GROUP, to: "/" },
  { label: "Resumen", icon: Flag, group: CAMPAIGN_NAV_GROUP },
  { label: "Tiendas participantes", icon: Store, group: CAMPAIGN_NAV_GROUP },
  { label: "Grupos", icon: Users, group: CAMPAIGN_NAV_GROUP },
  { label: "Turnos", icon: Clock, group: CAMPAIGN_NAV_GROUP },
  { label: "Incidencias", icon: AlertTriangle, group: CAMPAIGN_NAV_GROUP },
  { label: "Tiendas", icon: Store, group: "Catálogo" },
  { label: "Colaboradores", icon: Building2, group: "Catálogo" },
  { label: "Zonas", icon: Map, group: "Catálogo" },
  { label: "Localidades", icon: MapPin, group: "Catálogo" },
  {
    label: "Tipos de campaña",
    icon: Flag,
    group: "Catálogo",
    to: "/campaign-types",
    access: CAMPAIGN_TYPES_ACCESS,
  },
  { label: "Campañas", icon: Calendar, group: "Administración" },
  { label: "Solicitudes", icon: FileText, group: "Administración" },
  { label: "Usuarios", icon: Users, group: "Administración" },
  { label: "Roles", icon: Shield, group: "Administración" },
  { label: "Configuración", icon: Settings, group: "Administración" },
  { label: "Flujos de trabajo", icon: Route, group: "Ayuda" },
];

export function navigationForPermissions(userPermissions: PermissionCollection): AppNavItem[] {
  return filterByPermissions(NAV_ITEMS, userPermissions);
}

export function findNavItemForPath(pathname: string): AppNavItem | undefined {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const exactMatch = NAV_ITEMS.find((navItem) => navItem.to === normalizedPath);
  if (exactMatch) {
    return exactMatch;
  }
  return NAV_ITEMS.find(
    (navItem) =>
      typeof navItem.to === "string" &&
      navItem.to !== "/" &&
      normalizedPath.startsWith(`${navItem.to}/`),
  );
}

export function crumbsFor(pathname: string) {
  const item = findNavItemForPath(pathname);
  if (!item) return ["Inicio"];
  return item.group === GENERAL_NAV_GROUP ? [item.label] : [item.group, item.label];
}
