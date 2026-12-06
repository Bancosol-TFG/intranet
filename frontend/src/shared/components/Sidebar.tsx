import { Link, type LinkProps } from "@tanstack/react-router";
import {
  Calendar,
  Check,
  ChevronRight,
  Heart,
  PanelLeft,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import { Fragment, useState } from "react";
import { cx } from "../utils/cx";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Collapse } from "./Display";
import { Menu, Popover } from "./Popover";
import { Tooltip } from "./Tooltip";

export const GENERAL_NAV_GROUP = "General";
export const CAMPAIGN_NAV_GROUP = "Campaña";

export type NavItem = {
  label: string;
  icon: LucideIcon;
  group: string;
  to?: LinkProps["to"];
  count?: number;
};

export type SidebarCampaign = {
  name: string;
  status: string;
  options: string[];
  onChange: (name: string) => void;
};

const COLLAPSIBLE_LABEL_CLASSES =
  "overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-300 max-w-50 group-data-[collapsed=true]/sidebar:max-w-0 group-data-[collapsed=true]/sidebar:opacity-0";

const NAV_ITEM_CLASSES =
  "flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left font-medium whitespace-nowrap text-fg-2 transition-colors group-data-[collapsed=true]/sidebar:ml-1 group-data-[collapsed=true]/sidebar:max-w-10 group-data-[collapsed=true]/sidebar:gap-0 group-data-[collapsed=true]/sidebar:px-[11px]";

function NavEntry({ item }: { item: NavItem }) {
  const content = (
    <>
      <item.icon size={18} strokeWidth={1.8} className="shrink-0" />
      <span className={COLLAPSIBLE_LABEL_CLASSES}>{item.label}</span>
      {item.count ? (
        <span
          className={cx(
            "ml-auto rounded-full bg-muted px-1.5 text-[11px] text-fg-2",
            COLLAPSIBLE_LABEL_CLASSES,
          )}
        >
          {item.count}
        </span>
      ) : null}
    </>
  );
  if (!item.to) {
    return (
      <button
        type="button"
        disabled
        title={`${item.label} (pendiente de implementar)`}
        className={cx(NAV_ITEM_CLASSES, "cursor-not-allowed opacity-50")}
      >
        {content}
      </button>
    );
  }
  return (
    <Link
      to={item.to}
      title={item.label}
      className={NAV_ITEM_CLASSES}
      activeOptions={{ exact: item.to === "/" }}
      activeProps={{ className: "bg-brand-50 text-brand-600" }}
      inactiveProps={{ className: "hover:bg-muted hover:text-fg" }}
    >
      {content}
    </Link>
  );
}

function CampaignSelector({
  campaign,
  disabled,
}: {
  campaign: SidebarCampaign;
  disabled: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 overflow-hidden transition-[opacity,max-height] duration-300 max-h-10 group-data-[collapsed=true]/sidebar:max-h-0 group-data-[collapsed=true]/sidebar:opacity-0">
      <b className="min-w-0 flex-1 truncate leading-7">{campaign.name}</b>
      <Popover
        width={260}
        trigger={({ toggle }) => (
          <Tooltip content="Cambiar campaña" placement="bottom">
            <button
              type="button"
              aria-label="Cambiar campaña"
              tabIndex={disabled ? -1 : 0}
              onClick={toggle}
              className="grid size-7 shrink-0 place-items-center rounded-control border border-line bg-surface text-brand hover:border-brand-100 hover:bg-brand-50"
            >
              <Pencil size={15} strokeWidth={1.8} />
            </button>
          </Tooltip>
        )}
      >
        {(close) => (
          <Menu
            onClose={close}
            header={<b className="text-xs">Cambiar campaña</b>}
            items={campaign.options.map((option) => ({
              label: option,
              icon: option === campaign.name ? Check : Calendar,
              onSelect: () => campaign.onChange(option),
            }))}
          />
        )}
      </Popover>
    </div>
  );
}

type NavGroupProps = { group: string; items: NavItem[]; campaign?: SidebarCampaign };

function NavGroup({ group, items, campaign }: NavGroupProps) {
  const [collapsed, setCollapsed] = useState(false);
  const isCampaign = group === CAMPAIGN_NAV_GROUP && campaign;
  return (
    <div>
      <button
        type="button"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
        className="mt-2 flex max-h-11 w-full items-center gap-2 overflow-hidden px-2.5 pt-3 pb-1 text-left text-[11px] leading-none font-semibold tracking-wider text-fg-3 uppercase transition-all duration-300 hover:text-fg-2 group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:mx-1 group-data-[collapsed=true]/sidebar:my-2 group-data-[collapsed=true]/sidebar:h-px group-data-[collapsed=true]/sidebar:bg-line group-data-[collapsed=true]/sidebar:p-0 group-data-[collapsed=true]/sidebar:text-transparent"
      >
        <span>{group}</span>
        {isCampaign && <Badge tone="ok">{campaign.status}</Badge>}
        <ChevronRight
          size={14}
          className={cx("ml-auto transition-transform", !collapsed && "rotate-90")}
        />
      </button>
      <div className="group-data-[collapsed=true]/sidebar:[&>div]:grid-rows-[1fr]! group-data-[collapsed=true]/sidebar:[&>div]:pointer-events-auto! group-data-[collapsed=true]/sidebar:[&>div]:opacity-100!">
        <Collapse open={!collapsed}>
          <div className={cx("flex flex-col gap-0.5", isCampaign && "pt-1.5 pb-1")}>
            {isCampaign && (
              <div className="pr-1.5 pb-1 pl-2.5">
                <CampaignSelector campaign={campaign} disabled={collapsed} />
              </div>
            )}
            {items.map((item) => (
              <NavEntry key={item.label} item={item} />
            ))}
          </div>
        </Collapse>
      </div>
    </div>
  );
}

type SidebarProps = { items: NavItem[]; campaign?: SidebarCampaign };

export function Sidebar({ items, campaign }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const groups = [...new Set(items.map((item) => item.group))];
  return (
    <aside
      aria-label="Navegación principal"
      data-collapsed={collapsed}
      className="group/sidebar sticky top-0 flex h-screen flex-col gap-0.75 overflow-hidden border-r border-line bg-surface px-2.75 py-3.25 transition-[width,padding] duration-300 data-[collapsed=true]:px-2"
      style={{ width: collapsed ? 64 : 248 }}
    >
      <div className="mb-1 flex items-center gap-2.5 border-b border-line px-2.5 pt-1 pb-2.5 text-lg font-bold tracking-tight transition-all duration-300 group-data-[collapsed=true]/sidebar:gap-0 group-data-[collapsed=true]/sidebar:px-2.25">
        <span className="grid size-8 max-w-8 shrink-0 place-items-center overflow-hidden rounded-[9px] bg-brand text-white transition-[opacity,max-width] duration-300 group-data-[collapsed=true]/sidebar:max-w-0 group-data-[collapsed=true]/sidebar:opacity-0">
          <Heart size={18} strokeWidth={1.8} />
        </span>
        <span className={cx("text-brand", COLLAPSIBLE_LABEL_CLASSES)}>BANCOSOL</span>
        <span className="ml-auto">
          <Button
            variant="ghost"
            size="sm"
            icon={PanelLeft}
            label={collapsed ? "Mostrar barra lateral" : "Ocultar barra lateral"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          />
        </span>
      </div>
      <nav className="-mr-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto pr-0.5 group-data-[collapsed=true]/sidebar:mr-0 group-data-[collapsed=true]/sidebar:pr-0">
        <div className="flex flex-col gap-0.5">
          {groups.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            return group === GENERAL_NAV_GROUP ? (
              <Fragment key={group}>
                {groupItems.map((item) => (
                  <NavEntry key={item.label} item={item} />
                ))}
              </Fragment>
            ) : (
              <NavGroup key={group} group={group} items={groupItems} campaign={campaign} />
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
