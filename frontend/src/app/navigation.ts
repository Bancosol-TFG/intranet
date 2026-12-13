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

const ROLE_LIST_PERMISSION = "ROLE_LIST";

export const NAV_ITEMS: NavItem[] = [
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
  { label: "Tipos de campaña", icon: Flag, group: "Catálogo", to: "/campaign-types" },
  { label: "Campañas", icon: Calendar, group: "Administración" },
  { label: "Solicitudes", icon: FileText, group: "Administración" },
  { label: "Usuarios", icon: Users, group: "Administración" },
  { label: "Roles", icon: Shield, group: "Administración", to: "/roles" },
  { label: "Configuración", icon: Settings, group: "Administración" },
  { label: "Flujos de trabajo", icon: Route, group: "Ayuda" },
];

export function navigationForPermissions(permissions: string[]) {
  return permissions.includes(ROLE_LIST_PERMISSION)
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.to !== "/roles");
}

export function crumbsFor(pathname: string) {
  const item = NAV_ITEMS.find((navItem) => navItem.to === pathname);
  if (!item) return ["Inicio"];
  return item.group === GENERAL_NAV_GROUP ? [item.label] : [item.group, item.label];
}
