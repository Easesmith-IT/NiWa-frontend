"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSyncTemplatesMutation, useTemplatesPaginatedQuery } from "../templates.queries";

export function useTemplatesOrchestration() {
  const searchParams = useSearchParams();
  const [query, setQueryState] = useState("");
  const [status, setStatusState] = useState("");
  const [category, setCategoryState] = useState("");
  const [language, setLanguageState] = useState("");
  const [page, setPage] = useState(1);
  const limit = 10;
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(
    () => searchParams?.get("action") === "create",
  );

  useEffect(() => {
    if (searchParams?.get("action") === "create") {
      setIsCreateModalOpen(true);
    }
  }, [searchParams]);

  const setQuery = (value: string) => {
    setQueryState(value);
    setPage(1);
  };

  const setStatus = (value: string) => {
    setStatusState(value);
    setPage(1);
  };

  const setCategory = (value: string) => {
    setCategoryState(value);
    setPage(1);
  };

  const setLanguage = (value: string) => {
    setLanguageState(value);
    setPage(1);
  };

  const templatesQuery = useTemplatesPaginatedQuery({
    category: category || undefined,
    language: language || undefined,
    limit,
    page,
    query: query || undefined,
    status: status || undefined,
  });

  const syncMutation = useSyncTemplatesMutation();

  const templates = useMemo(() => templatesQuery.data?.templates ?? [], [templatesQuery.data]);
  const pagination = templatesQuery.data?.pagination ?? null;

  const handleSyncFromMeta = () => {
    syncMutation.mutate();
  };

  return {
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
  };
}
