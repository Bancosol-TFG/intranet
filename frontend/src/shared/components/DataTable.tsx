import { Pencil, Trash2, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../utils/cx";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

export type Column<Row> = {
  header: string;
  title?: ReactNode;
  cell: (row: Row) => ReactNode;
  width?: string;
};

type DataTableProps<Row> = {
  columns: Column<Row>[];
  rows: Row[];
  onRowClick?: (row: Row) => void;
  emptyText?: string;
};

export function DataTable<Row extends { id: number | string }>({
  columns,
  rows,
  onRowClick,
  emptyText = "No hay resultados con estos filtros.",
}: DataTableProps<Row>) {
  if (!rows.length) return <EmptyState title="Sin resultados" text={emptyText} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.header}
                style={{ width: column.width }}
                className="border-b border-line bg-surface-2 px-4 py-2.5 text-left text-xs font-semibold tracking-wide text-fg-3 uppercase"
              >
                {column.title ?? column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onRowClick?.(row)}
              className={cx("group", onRowClick && "cursor-pointer")}
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={cx(
                    "border-b border-line px-4 py-3",
                    onRowClick && "group-hover:bg-surface-2",
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-0.5" onClick={(event) => event.stopPropagation()}>
      <Button variant="ghost" size="sm" icon={Pencil} label="Editar" onClick={onEdit} />
      <Button variant="ghost" size="sm" icon={Trash2} label="Eliminar" onClick={onDelete} />
    </div>
  );
}

export function DataToolbar({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
      {left}
      <span className="flex-1" />
      {right}
    </div>
  );
}

type BulkActionsBarProps = {
  count: number;
  actions: ReactNode;
  onClear: () => void;
  singular?: string;
  plural?: string;
};

export function BulkActionsBar({
  count,
  actions,
  onClear,
  singular = "seleccionada",
  plural = "seleccionadas",
}: BulkActionsBarProps) {
  if (!count) return null;
  return (
    <div
      role="toolbar"
      aria-label="Acciones sobre la selección"
      className="flex min-h-12 flex-wrap items-center gap-2.5 rounded-[10px] border border-brand-100 bg-brand-50 py-1.5 pr-2 pl-2.5 animate-drop-in"
    >
      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold text-white tabular-nums">
        {count}
      </span>
      <span className="font-semibold whitespace-nowrap text-brand-600">
        {count === 1 ? singular : plural}
      </span>
      <span className="h-5 w-px bg-brand-100" />
      <div className="flex flex-wrap gap-1.5">{actions}</div>
      <span className="flex-1" />
      <button
        type="button"
        onClick={onClear}
        className="inline-flex h-[30px] items-center gap-1 rounded-control px-2.5 text-[13px] font-medium text-brand-600 hover:bg-brand-100"
      >
        <X size={14} />
        Quitar selección
      </button>
    </div>
  );
}
