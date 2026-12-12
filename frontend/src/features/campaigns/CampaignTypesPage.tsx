import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/components/Button";
import { Card } from "../../shared/components/Card";
import { DataTable, DataToolbar, type Column } from "../../shared/components/DataTable";
import { EmptyState } from "../../shared/components/EmptyState";
import { Field, SearchInput, TextInput } from "../../shared/components/Form";
import { ConfirmDialog, Drawer } from "../../shared/components/Overlay";
import { PageHeader } from "../../shared/components/PageHeader";
import { useToast } from "../../shared/components/toastContext";
import { useSessionUser } from "../auth/useAuth";
import type { CampaignType } from "./campaignTypesApi";
import {
  useCampaignTypes,
  useCreateCampaignType,
  useDeleteCampaignType,
  useUpdateCampaignType,
} from "./useCampaignTypes";

const PAGE_SIZE = 10;
const PERMISSION_LIST = "CAMPAIGN_TYPE_LIST";
const PERMISSION_CREATE = "CAMPAIGN_TYPE_CREATE";
const PERMISSION_UPDATE = "CAMPAIGN_TYPE_UPDATE";
const PERMISSION_DELETE = "CAMPAIGN_TYPE_DELETE";
const FORM_ID = "campaign-type-form";

function resolveSaveError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return "Ya existe un tipo de campaña con ese nombre.";
    }
    if (error.status === 400) {
      return "El nombre es obligatorio y no puede quedar vacío.";
    }
    if (error.status === 404) {
      return "El tipo de campaña ya no existe.";
    }
    return error.message;
  }
  return "No se ha podido guardar el tipo de campaña.";
}

function resolveDeleteError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return "No se puede eliminar este tipo porque está asociado a una o más campañas.";
    }
    if (error.status === 404) {
      return "El tipo de campaña ya no existe.";
    }
    return error.message;
  }
  return "No se ha podido eliminar el tipo de campaña.";
}

function formatResultCount(visibleCount: number, totalElements: number, searching: boolean) {
  const unit = totalElements === 1 ? "tipo" : "tipos";
  if (searching) {
    return `${totalElements} ${unit} encontrados`;
  }
  return visibleCount === totalElements
    ? `${totalElements} ${unit}`
    : `${visibleCount} de ${totalElements} ${unit}`;
}

type CampaignTypeDrawerProps = {
  open: boolean;
  editingType: CampaignType | null;
  name: string;
  errorMessage: string | null;
  saving: boolean;
  onNameChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
};

function CampaignTypeDrawer({
  open,
  editingType,
  name,
  errorMessage,
  saving,
  onNameChange,
  onSubmit,
  onClose,
}: CampaignTypeDrawerProps) {
  const isEditing = editingType !== null;
  return (
    <Drawer
      open={open}
      title={isEditing ? "Editar tipo de campaña" : "Nuevo tipo de campaña"}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" icon={Check} disabled={saving}>
            {saving ? "Guardando…" : isEditing ? "Guardar cambios" : "Crear"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {errorMessage && (
          <div
            role="alert"
            className="rounded-control border border-danger/20 bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
          >
            {errorMessage}
          </div>
        )}
        <Field label="Nombre" required hint="Debe ser único entre los tipos de campaña activos.">
          <TextInput
            name="name"
            required
            autoFocus
            placeholder="Ej. Gran Recogida"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            disabled={saving}
          />
        </Field>
      </form>
    </Drawer>
  );
}

export function CampaignTypesPage() {
  const user = useSessionUser();
  const showToast = useToast();
  const permissions = new Set(user?.permissions ?? []);
  const canList = permissions.has(PERMISSION_LIST);
  const canCreate = permissions.has(PERMISSION_CREATE);
  const canUpdate = permissions.has(PERMISSION_UPDATE);
  const canDelete = permissions.has(PERMISSION_DELETE);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingType, setEditingType] = useState<CampaignType | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CampaignType | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useCampaignTypes({ name: searchQuery, page, size: PAGE_SIZE }, canList);
  const createMutation = useCreateCampaignType();
  const updateMutation = useUpdateCampaignType();
  const deleteMutation = useDeleteCampaignType();

  const saving = createMutation.isPending || updateMutation.isPending;

  if (!canList) {
    return (
      <>
        <PageHeader title="Tipos de campaña" />
        <Card>
          <EmptyState
            title="Sin permisos de acceso"
            text="Tu rol no tiene permiso para consultar los tipos de campaña."
          />
        </Card>
      </>
    );
  }

  const campaignTypes = listQuery.data?.content ?? [];
  const totalElements = listQuery.data?.page.totalElements ?? 0;
  const totalPages = listQuery.data?.page.totalPages ?? 0;
  const currentPage = listQuery.data?.page.number ?? page;

  const openCreateDrawer = () => {
    setEditingType(null);
    setNameInput("");
    setFormError(null);
    setActionError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (campaignType: CampaignType) => {
    setEditingType(campaignType);
    setNameInput(campaignType.name);
    setFormError(null);
    setActionError(null);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (saving) return;
    setDrawerOpen(false);
    setFormError(null);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(0);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError("El nombre es obligatorio.");
      return;
    }
    setFormError(null);
    try {
      if (editingType) {
        await updateMutation.mutateAsync({
          campaignTypeId: editingType.id,
          payload: { name: trimmedName },
        });
        showToast("Tipo de campaña actualizado");
      } else {
        await createMutation.mutateAsync({ name: trimmedName });
        showToast("Tipo de campaña creado");
      }
      setDrawerOpen(false);
    } catch (error) {
      setFormError(resolveSaveError(error));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(target.id);
      setDeleteTarget(null);
      if (campaignTypes.length === 1 && currentPage > 0) {
        setPage(currentPage - 1);
      }
      showToast(`Tipo de campaña «${target.name}» eliminado`);
    } catch (error) {
      setDeleteTarget(null);
      setActionError(resolveDeleteError(error));
    }
  };

  const columns: Column<CampaignType>[] = [
    {
      header: "Tipo",
      cell: (campaignType) => <span className="font-medium text-fg">{campaignType.name}</span>,
    },
    ...(canUpdate || canDelete
      ? [
          {
            header: "Acciones",
            title: <span className="sr-only">Acciones</span>,
            width: "110px",
            cell: (campaignType: CampaignType) => (
              <div className="flex justify-end gap-0.5">
                {canUpdate && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Pencil}
                    label={`Editar ${campaignType.name}`}
                    onClick={() => openEditDrawer(campaignType)}
                  />
                )}
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    label={`Eliminar ${campaignType.name}`}
                    onClick={() => {
                      setActionError(null);
                      setDeleteTarget(campaignType);
                    }}
                  />
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Tipos de campaña"
        count={listQuery.data ? totalElements : undefined}
        actions={
          canCreate ? (
            <Button variant="primary" icon={Plus} onClick={openCreateDrawer}>
              Añadir
            </Button>
          ) : undefined
        }
      />

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-control border border-danger/20 bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          <span>{actionError}</span>
          <Button variant="ghost" size="sm" onClick={() => setActionError(null)}>
            Cerrar
          </Button>
        </div>
      )}

      <Card>
        <DataToolbar
          left={
            <SearchInput
              placeholder="Buscar en tipos de campaña…"
              value={searchQuery}
              onChange={handleSearchChange}
            />
          }
          right={
            listQuery.data ? (
              <span className="text-xs text-fg-2 tabular-nums">
                {formatResultCount(campaignTypes.length, totalElements, searchQuery.trim() !== "")}
              </span>
            ) : null
          }
        />

        {listQuery.isPending ? (
          <div className="px-6 py-12 text-center text-sm text-fg-2">Cargando tipos de campaña…</div>
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="text-sm text-danger">
              {listQuery.error instanceof ApiError
                ? listQuery.error.message
                : "No se han podido cargar los tipos de campaña."}
            </p>
            <Button size="sm" onClick={() => void listQuery.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={campaignTypes}
            emptyText={
              searchQuery.trim()
                ? "No hay tipos de campaña que coincidan con la búsqueda."
                : "Todavía no hay tipos de campaña registrados."
            }
          />
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-fg-2">
            <span className="tabular-nums">
              Página {currentPage + 1} de {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                icon={ChevronLeft}
                disabled={currentPage <= 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                disabled={currentPage + 1 >= totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                Siguiente
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <CampaignTypeDrawer
        open={drawerOpen}
        editingType={editingType}
        name={nameInput}
        errorMessage={formError}
        saving={saving}
        onNameChange={setNameInput}
        onSubmit={(event) => void handleSubmit(event)}
        onClose={closeDrawer}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Eliminar tipo de campaña"
        text={
          deleteTarget
            ? `¿Seguro que quieres eliminar «${deleteTarget.name}»? Si está en uso por alguna campaña, no se podrá eliminar.`
            : ""
        }
        confirmLabel={deleteMutation.isPending ? "Eliminando…" : "Eliminar"}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
