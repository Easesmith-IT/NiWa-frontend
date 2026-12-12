import React from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/button";
import type { useTemplatesOrchestration } from "../hooks/useTemplatesOrchestration";
import { TemplateCreateModal } from "./TemplateCreateModal";
import { TemplatesFilterBar } from "./TemplatesFilterBar";
import { TemplatesHeader } from "./TemplatesHeader";
import { WhatsAppTemplateCard } from "./WhatsAppTemplateCard";

export interface TemplatesShellProps {
  orchestration: ReturnType<typeof useTemplatesOrchestration>;
}

export const TemplatesShell: React.FC<TemplatesShellProps> = ({ orchestration }) => {
  const [variantBaseTemplate, setVariantBaseTemplate] = React.useState<{
    name: string;
    category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  } | null>(null);

  const {
    query,
    setQuery,
    status,
    setStatus,
    category,
    setCategory,
    language,
    setLanguage,
    page,
    setPage,
    pagination,
    isCreateModalOpen,
    setIsCreateModalOpen,
    templatesQuery,
    syncMutation,
    templates,
    handleSyncFromMeta,
  } = orchestration;

  const handleOpenCreateModal = () => {
    setVariantBaseTemplate(null);
    setIsCreateModalOpen(true);
  };

  const handleAddLanguageVariant = (tpl: any) => {
    setVariantBaseTemplate({
      name: tpl.name,
      category: (tpl.category?.toUpperCase() || "MARKETING") as any,
    });
    setIsCreateModalOpen(true);
  };

  return (
    <div className="flex flex-col space-y-4">
      <TemplatesHeader
        isSyncing={syncMutation.isPending}
        onCreateTemplate={handleOpenCreateModal}
        onSync={handleSyncFromMeta}
      />

      <TemplateCreateModal
        initialTemplate={variantBaseTemplate}
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setVariantBaseTemplate(null);
        }}
        onSuccess={() => {
          templatesQuery.refetch();
        }}
      />

      <TemplatesFilterBar
        category={category}
        language={language}
        onCategoryChange={setCategory}
        onLanguageChange={setLanguage}
        onQueryChange={setQuery}
        onStatusChange={setStatus}
        query={query}
        status={status}
      />

      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          Last synced:{" "}
          <strong className="font-semibold text-foreground">
            {templatesQuery.data?.lastSyncedAt
              ? new Date(templatesQuery.data.lastSyncedAt).toLocaleString()
              : "Not synced yet"}
          </strong>
        </span>
        {typeof syncMutation.data?.count === "number" ? (
          <span className="font-semibold text-[#176B4D] dark:text-[#359B76]">
            ✓ Synced {syncMutation.data.count} template(s) from Meta
          </span>
        ) : null}
      </div>

      <div className="space-y-3.5">
        {templates.map((template) => (
          <WhatsAppTemplateCard
            key={template._id}
            onAddLanguage={handleAddLanguageVariant}
            template={template}
          />
        ))}

        {!templatesQuery.isLoading && templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E4E4E7] bg-white p-10 text-center text-muted-foreground dark:border-[#292C2F] dark:bg-[#121416]">
            <Sparkles className="h-8 w-8 text-muted-foreground/60" />
            <p className="mt-2 text-xs font-semibold text-foreground">No templates found</p>
            <p className="mt-0.5 text-xs">
              No Meta templates match your filters. Click "Sync From Meta" to update catalog.
            </p>
          </div>
        ) : null}
      </div>

      {pagination && pagination.total > 0 ? (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 text-xs text-muted-foreground shadow-subtle sm:flex-row sm:items-center sm:justify-between dark:border-[#292C2F] dark:bg-[#121416]">
          <span>
            Showing{" "}
            <strong className="font-semibold text-foreground">
              {(pagination.page - 1) * pagination.limit + 1}
            </strong>{" "}
            to{" "}
            <strong className="font-semibold text-foreground">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-foreground">
              {pagination.total}
            </strong>{" "}
            templates
          </span>

          <div className="flex items-center gap-2">
            <Button
              disabled={page <= 1 || templatesQuery.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              size="sm"
              type="button"
              variant="secondary"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <span className="px-2 font-medium text-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              disabled={!pagination.hasMore || templatesQuery.isFetching}
              onClick={() => setPage((p) => p + 1)}
              size="sm"
              type="button"
              variant="secondary"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
