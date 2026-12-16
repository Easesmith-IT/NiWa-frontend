"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  HandHeart,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Truck,
  User,
  X,
  Zap,
} from "lucide-react";
import { sendTextMessage } from "../../../../features/messages/message.api";
import { getPerson } from "../../../../features/people/people.api";
import {
  createInvoiceFromSalesOrder,
  getInvoices,
  getInvoiceSettings,
  issueInvoice,
  recordInvoicePayment,
  type InvoiceItem,
  type PaymentMethod,
} from "../../../../lib/api/sales-api";
import { getAICalls } from "../../../../lib/api/ai-calling-api";
import { InvoicePrintPreviewModal } from "../../../../components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "../../../../lib/utils/invoice-settings-mapper";
import { buildGoogleMapsUrl, formatCustomerAddress } from "../../../../lib/utils/google-maps-link";
import {
  useLaundryDashboard,
  useLaundryOrders,
  useLaundryOrder,
  useLaundrySettings,
} from "../../../../features/laundry/laundry.queries";
import {
  adjustOrderGarments,
  cancelLaundryOrder,
  collectLaundryOrder,
  confirmLaundryPrice,
  counterHandover,
  createLaundryPackage,
  createTagPrintJob,
  executeGarmentOperations,
  markLaundryOrderReady,
  receiveLaundryOrder,
  updateLaundryPriority,
  type LaundryOrder,
} from "../../../../features/laundry/laundry-api";
import { CreateLaundryOrderModal } from "../../../../features/laundry/CreateLaundryOrderModal";
import { EditLaundryOrderModal } from "../../../../features/laundry/EditLaundryOrderModal";
import {
  LaundryTagPrintModal,
  type LaundryTagPrintJob,
} from "../../../../features/laundry/LaundryTagPrinter";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import { LaundryWorkTimeline } from "../../../../features/laundry/LaundryWorkTimeline";
import {
  LIFECYCLE_UI,
  defaultReadyByInput,
  sanitizeOneDecimal,
  trimTrailingDecimal,
  formatHumanDate,
  getLocalDayRange,
  getNextProcessingStartStage,
  getOrderDayGroup,
  getOrderFlowLabel,
  getServiceLabel,
  isItemizedOrderGroup,
} from "../../../../features/laundry/laundry-labels";
import {
  DcItemsEditor,
  createInitialDcItems,
  getDcUnitLabel,
  toDcItemPayloads,
  type DcDraftItem,
} from "../../../../features/laundry/DcItemsEditor";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { useWorkspaceModules } from "../../../../lib/workspace/use-workspace-modules";

type StageTab = "ACTIVE" | "NEW" | "WASHING" | "READY" | "DONE" | "CALLED";
type DayFilter = "ALL" | "LATE" | "TODAY" | "YESTERDAY" | "TOMORROW" | "DATE";

const DEFAULT_PAGE_SIZE = 20;

const DAY_GROUP_HEADER_CLASS: Record<"late" | "today" | "tomorrow" | "later", string> = {
  late: "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-y border-rose-200 dark:border-rose-900/60",
  today: "bg-[#EDF8F3] dark:bg-emerald-950/30 text-[#176B4D] dark:text-emerald-200 border-y border-[#C4E8DA] dark:border-emerald-900/50",
  tomorrow: "bg-zinc-100/90 dark:bg-muted/60 text-zinc-700 dark:text-zinc-200 border-y",
  later: "bg-zinc-50 dark:bg-muted/40 text-muted-foreground border-y",
};

const ROW_ACCENT_BY_LIFECYCLE: Record<string, string> = {
  REQUESTED: "border-l-amber-500",
  COLLECTED: "border-l-amber-500",
  RECEIVED: "border-l-zinc-400",
  PROCESSING: "border-l-zinc-400",
  READY: "border-l-emerald-600",
  PARTIALLY_HANDED_OVER: "border-l-emerald-600",
  COMPLETED: "border-l-emerald-700",
  CANCELLED: "border-l-rose-400",
};

const SOURCE_BADGE: Record<
  "PHONE" | "WHATSAPP" | "COUNTER",
  { label: string; className: string; icon: typeof Phone }
> = {
  PHONE: {
    label: "Called",
    className: "bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700",
    icon: PhoneCall,
  },
  WHATSAPP: {
    label: "WhatsApp",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800",
    icon: MessageSquare,
  },
  COUNTER: {
    label: "Walk-in",
    className: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
    icon: Store,
  },
};

const STAGE_STEPS = ["Received", "Washing", "Ready", "Completed"];

function presetReadyBy(daysAhead: number, hour = 18): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  if (daysAhead === 0 && d.getTime() < Date.now() + 2 * 3600000) {
    const soon = new Date(Date.now() + 2 * 3600000);
    soon.setMinutes(0, 0, 0);
    d.setTime(soon.getTime());
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export default function LaundryOrdersPage() {
  const { activeWorkspaceId: workspaceId, activeMembership } = useWorkspace();
  const { isConfirmed: isModulesConfirmed, isModuleEnabled } = useWorkspaceModules();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const hasSales = isModulesConfirmed && isModuleEnabled("sales");
  const hasAiCalling = isModulesConfirmed && isModuleEnabled("ai_calling");
  const isUnrestricted =
    !activeMembership || activeMembership.role === "owner" || activeMembership.accessMode !== "RESTRICTED";
  const unrestrictedLevel = activeMembership?.role === "viewer" ? "READ" : "WRITE";
  const salesLevel = isUnrestricted
    ? unrestrictedLevel
    : activeMembership.permissions?.["sales.invoices"] ??
      activeMembership.permissions?.["sales.*"] ??
      activeMembership.permissions?.["sales.billing"] ??
      "NONE";
  const salesOrdersLevel = isUnrestricted
    ? unrestrictedLevel
    : activeMembership.permissions?.["sales.orders"] ??
      activeMembership.permissions?.["sales.*"] ??
      activeMembership.permissions?.["sales.billing"] ??
      "NONE";
  const canReadInvoices = hasSales && (salesLevel === "READ" || salesLevel === "WRITE");
  const canWriteInvoices = hasSales && salesLevel === "WRITE";
  const canReadSalesOrders =
    hasSales && (salesOrdersLevel === "READ" || salesOrdersLevel === "WRITE");
  const canConfirmLaundryOrder = isUnrestricted
    ? activeMembership?.role !== "viewer"
    : (activeMembership.permissions?.["laundry.orders"] ??
        activeMembership.permissions?.["laundry.*"] ??
        "NONE") === "WRITE";

  const [stageTab, setStageTab] = useState<StageTab>("ACTIVE");
  const [dayFilter, setDayFilter] = useState<DayFilter>("ALL");
  const [pickedDate, setPickedDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showCustomerDetails, setShowCustomerDetails] = useState(false);
  const [showManageTags, setShowManageTags] = useState(false);
  const [showRecentCallsDrawer, setShowRecentCallsDrawer] = useState(false);
  const [confirmCancelStep, setConfirmCancelStep] = useState(false);
  const [highlightCheckIn, setHighlightCheckIn] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);
  const [tagPrintJob, setTagPrintJob] = useState<LaundryTagPrintJob | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const detailPanelRef = useRef<HTMLElement>(null);
  const checkInCardRef = useRef<HTMLDivElement>(null);
  const hasAutoSelectedRef = useRef(false);

  useEffect(() => {
    if (searchParams.get("action") === "create") {
      setShowCreate(true);
    }
    const qOrderId = searchParams.get("orderId");
    if (qOrderId) {
      hasAutoSelectedRef.current = true;
      setSelectedOrderId(qOrderId);
    }
  }, [searchParams]);

  // Inline collection & check-in inputs keyed by groupId
  const [collectGroupInputs, setCollectGroupInputs] = useState<
    Record<string, { weight: string; count: string; note: string; dcItems: DcDraftItem[] }>
  >({});
  const [collectPromise, setCollectPromise] = useState(() => defaultReadyByInput(24));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [appendTagCount, setAppendTagCount] = useState("0");
  const [adjustGroupId, setAdjustGroupId] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [selectedAddOns, setSelectedAddOns] = useState<Array<{ code: string; quantity: number }>>([]);
  const [waDraftMsg, setWaDraftMsg] = useState("");
  const [showWaBox, setShowWaBox] = useState(false);

  useEffect(() => {
    if (!search.trim()) {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Keyboard shortcuts: "/" focuses search, "Escape" clears detail panel when no modal is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isTyping && !showCreate && !showEditModal && !previewInvoice && !tagPrintJob) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === "Escape" &&
        !showCreate &&
        !showEditModal &&
        !previewInvoice &&
        !tagPrintJob
      ) {
        if (showRecentCallsDrawer) {
          setShowRecentCallsDrawer(false);
        } else if (selectedOrderId) {
          setSelectedOrderId(null);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showCreate, showEditModal, previewInvoice, tagPrintJob, showRecentCallsDrawer, selectedOrderId]);

  // Auto-dismiss non-error feedback toast after 5s
  useEffect(() => {
    if (!feedback || feedback.isError) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const isSearching = Boolean(debouncedSearch.trim());
  const isCreatedDayTab = stageTab === "DONE" || stageTab === "CALLED";

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      search: debouncedSearch.trim() || undefined,
      priority: urgentOnly ? "URGENT" : undefined,
      page,
      limit: pageSize,
    };

    if (isSearching) {
      return params;
    }

    if (stageTab === "CALLED") {
      params.source = "PHONE";
      params.sort = "newest";
      if (dayFilter === "TODAY") {
        const { from, to } = getLocalDayRange(0);
        params.createdFrom = from;
        params.createdTo = to;
      } else if (dayFilter === "YESTERDAY") {
        const { from, to } = getLocalDayRange(-1);
        params.createdFrom = from;
        params.createdTo = to;
      } else if (dayFilter === "DATE" && pickedDate) {
        const { from, to } = getLocalDayRange(pickedDate);
        params.createdFrom = from;
        params.createdTo = to;
      }
      return params;
    }

    if (stageTab === "ACTIVE") params.lifecycle = "ACTIVE";
    else if (stageTab === "NEW") params.lifecycle = "REQUESTED,COLLECTED";
    else if (stageTab === "WASHING") params.lifecycle = "RECEIVED,PROCESSING";
    else if (stageTab === "READY") params.lifecycle = "READY,PARTIALLY_HANDED_OVER";
    else if (stageTab === "DONE") params.lifecycle = "COMPLETED";

    if (stageTab === "DONE") {
      params.sort = "newest";
      if (dayFilter === "TODAY") {
        const { from, to } = getLocalDayRange(0);
        params.createdFrom = from;
        params.createdTo = to;
      } else if (dayFilter === "YESTERDAY") {
        const { from, to } = getLocalDayRange(-1);
        params.createdFrom = from;
        params.createdTo = to;
      } else if (dayFilter === "DATE" && pickedDate) {
        const { from, to } = getLocalDayRange(pickedDate);
        params.createdFrom = from;
        params.createdTo = to;
      }
      return params;
    }

    params.sort = "due_asc";
    if (dayFilter === "LATE") {
      params.overdue = "true";
    } else if (dayFilter === "TODAY") {
      const { from, to } = getLocalDayRange(0);
      params.dueFrom = from;
      params.dueTo = to;
    } else if (dayFilter === "YESTERDAY") {
      const { from, to } = getLocalDayRange(-1);
      params.dueFrom = from;
      params.dueTo = to;
    } else if (dayFilter === "TOMORROW") {
      const { from, to } = getLocalDayRange(1);
      params.dueFrom = from;
      params.dueTo = to;
    } else if (dayFilter === "DATE" && pickedDate) {
      const { from, to } = getLocalDayRange(pickedDate);
      params.dueFrom = from;
      params.dueTo = to;
    }
    return params;
  }, [debouncedSearch, isSearching, urgentOnly, page, pageSize, stageTab, dayFilter, pickedDate]);

  const { data: settings } = useLaundrySettings();
  const { data: dashboard } = useLaundryDashboard();
  const { data: ordersData, isLoading, isPlaceholderData } = useLaundryOrders(queryParams);
  const { data: phoneOrdersCountData } = useLaundryOrders({
    source: "PHONE",
    page: 1,
    limit: 1,
  });
  const { data: detail } = useLaundryOrder(selectedOrderId);

  const selectedCustomerId = detail?.order?.customer?.customerId;
  const selectedCustomerType = detail?.order?.customer?.customerType;
  const { data: customerPerson } = useQuery({
    queryKey: ["crm-person", selectedCustomerId],
    queryFn: () => getPerson(selectedCustomerId!),
    enabled: Boolean(
      workspaceId && showCustomerDetails && selectedCustomerId && selectedCustomerType === "PERSON",
    ),
  });

  const { data: customerOrdersData } = useLaundryOrders(
    showCustomerDetails && selectedCustomerId
      ? { customerId: selectedCustomerId, limit: 6, sort: "newest" }
      : undefined,
  );

  const { data: aiCallsData } = useQuery({
    queryKey: ["ai-calling", "calls", workspaceId, "laundry-orders"],
    queryFn: () => getAICalls({ limit: 25 }),
    enabled: Boolean(workspaceId && hasAiCalling),
  });

  const salesOrderId = detail?.order?.salesOrderId || null;
  const { data: orderInvoicesData } = useQuery({
    queryKey: ["laundry", workspaceId, "order-invoice", salesOrderId],
    queryFn: () => getInvoices({ salesOrderId: salesOrderId!, limit: 5 }),
    enabled: Boolean(workspaceId && salesOrderId && canReadInvoices),
  });
  const activeInvoice =
    (orderInvoicesData?.data || []).find((inv) => inv.status === "ISSUED" || inv.status === "DRAFT") || null;

  const { data: invoiceSettings } = useQuery({
    queryKey: ["invoice-settings", workspaceId],
    queryFn: () => getInvoiceSettings(),
    enabled: Boolean(workspaceId && canReadInvoices),
  });
  const docProps = mapInvoiceSettingsToDocumentProps(invoiceSettings);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
  };

  const filteredOrders = ordersData?.items || [];
  const totalOrders = ordersData?.total ?? filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));
  const showDayGroups = !isSearching && stageTab !== "CALLED";

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, stageTab, dayFilter, pickedDate, urgentOnly, pageSize]);

  useEffect(() => {
    if (ordersData && page > totalPages) {
      setPage(totalPages);
    }
  }, [ordersData, page, totalPages]);

  // Auto-select first visible order ONLY once on initial desktop load so clearing stays cleared
  useEffect(() => {
    if (hasAutoSelectedRef.current) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      hasAutoSelectedRef.current = true;
      return;
    }
    if (filteredOrders.length > 0) {
      hasAutoSelectedRef.current = true;
      setSelectedOrderId(filteredOrders[0]._id);
    }
  }, [filteredOrders]);

  useEffect(() => {
    setShowManageTags(false);
    setSelectedTagIds([]);
    setShowWaBox(false);
    setConfirmCancelStep(false);
    setCancelReason("");
    setHighlightCheckIn(false);
    setCollectGroupInputs({});
    if (detail?.order?.promisedReturnAt) {
      const d = new Date(detail.order.promisedReturnAt);
      if (!Number.isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, "0");
        setCollectPromise(
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
        );
      }
    } else {
      setCollectPromise(defaultReadyByInput(24));
    }
  }, [detail?.order?._id]);

  const handleTabChange = (nextTab: StageTab) => {
    setStageTab(nextTab);
    setSelectedOrderId(null);
    if ((nextTab === "DONE" || nextTab === "CALLED") && (dayFilter === "LATE" || dayFilter === "TOMORROW")) {
      setDayFilter("ALL");
    }
  };

  const handleSelectOrder = (orderId: string) => {
    if (selectedOrderId === orderId) {
      setSelectedOrderId(null);
      return;
    }
    setSelectedOrderId(orderId);
    setFeedback(null);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.setTimeout(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  const buildCheckInServiceGroups = (targetOrder: LaundryOrder) =>
    targetOrder.serviceGroups.map((g) => {
      const itemized = isItemizedOrderGroup(g);
      const defaultCount =
        g.garmentCount ??
        (itemized ? g.dcItems?.reduce((sum, item) => sum + (item.pieces || 0), 0) : null);
      const entry = collectGroupInputs[g.groupId] || {
        weight:
          g.collectedQuantity != null
            ? String(g.collectedQuantity)
            : g.receivedQuantity != null
              ? String(g.receivedQuantity)
              : "",
        count: defaultCount != null && defaultCount > 0 ? String(defaultCount) : "1",
        note: g.garmentCountNote || "",
        dcItems: createInitialDcItems(g.dcItems, settings, g.code),
      };
      if (itemized) {
        return {
          groupId: g.groupId,
          code: g.code,
          dcItems: toDcItemPayloads(entry.dcItems, settings, { serviceCode: g.code }),
        };
      }
      return {
        groupId: g.groupId,
        code: g.code,
        receivedQuantity: Number(entry.weight || g.collectedQuantity || g.receivedQuantity || 0),
        garmentCount: Math.max(1, Math.round(Number(entry.count || defaultCount || 1))),
      };
    });

  const collectMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      const groups = detail.order.serviceGroups.map((g) => {
        const itemized = isItemizedOrderGroup(g);
        const entry = collectGroupInputs[g.groupId] || {
          weight:
            g.collectedQuantity != null
              ? String(g.collectedQuantity)
              : g.receivedQuantity != null
                ? String(g.receivedQuantity)
                : "",
          count: g.garmentCount != null ? String(g.garmentCount) : "",
          note: g.garmentCountNote || "",
          dcItems: createInitialDcItems(g.dcItems, settings, g.code),
        };
        if (itemized) {
          return {
            groupId: g.groupId,
            code: g.code,
            dcItems: toDcItemPayloads(entry.dcItems, settings, { serviceCode: g.code }),
          };
        }
        return {
          groupId: g.groupId,
          code: g.code,
          collectedQuantity: Number(entry.weight || g.collectedQuantity || 0),
          garmentCount: entry.count ? Number(entry.count) : g.garmentCount ?? undefined,
          garmentCountNote: entry.note || undefined,
        };
      });
      return collectLaundryOrder(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        promisedReturnAt: new Date(collectPromise).toISOString(),
        serviceGroups: groups,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Clothes pickup saved! Now you can check in & print tags." });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not confirm pickup",
        isError: true,
      }),
  });

  const receiveAndMaybePrintMutation = useMutation({
    mutationFn: async (alsoPrintTags: boolean) => {
      if (!detail?.order) throw new Error("No order selected");
      const received = await receiveLaundryOrder(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        promisedReturnAt:
          detail.order.lifecycle === "REQUESTED"
            ? new Date(collectPromise || defaultReadyByInput(24)).toISOString()
            : undefined,
        serviceGroups: buildCheckInServiceGroups(detail.order),
      });
      if (alsoPrintTags) {
        const job = await createTagPrintJob(detail.order._id, {});
        return { received, job };
      }
      return { received, job: null };
    },
    onSuccess: ({ job }) => {
      setHighlightCheckIn(false);
      setFeedback({
        text: job
          ? "Checked in and tags are ready to print!"
          : "Order checked in and tags created!",
      });
      if (job) setTagPrintJob(job);
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not check in order",
        isError: true,
      }),
  });

  const printTagsMutation = useMutation({
    mutationFn: (garmentIds?: string[]) => {
      if (!detail?.order) throw new Error("No order selected");
      return createTagPrintJob(detail.order._id, garmentIds?.length ? { garmentIds } : {});
    },
    onSuccess: (job) => {
      setTagPrintJob(job);
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not prepare tags",
        isError: true,
      }),
  });

  const adjustTagsMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      const targetGroupId = adjustGroupId || detail.order.serviceGroups[0]?.groupId;
      return adjustOrderGarments(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        serviceGroupId: targetGroupId,
        retireGarmentIds: selectedTagIds,
        appendCount: Number(appendTagCount || 0),
        reason: adjustReason.trim() || "Updated by counter staff",
      });
    },
    onSuccess: () => {
      setSelectedTagIds([]);
      setAppendTagCount("0");
      setAdjustReason("");
      setFeedback({ text: "Clothes tags updated!" });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not update tags",
        isError: true,
      }),
  });

  const startWashingMutation = useMutation({
    mutationFn: async () => {
      if (!detail) throw new Error("No order selected");
      const targets = detail.garments.filter((g) => g.processingStatus === "RECEIVED");
      if (targets.length === 0) throw new Error("No waiting clothes to start processing");
      const stage = getNextProcessingStartStage(targets);
      return executeGarmentOperations({
        commandId: crypto.randomUUID(),
        targets: targets.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
        action: "START",
        stage,
      });
    },
    onSuccess: (_res, _vars, _ctx) => {
      const stage = getNextProcessingStartStage(
        (detail?.garments || []).filter((g) => g.processingStatus === "RECEIVED")
      );
      setFeedback({
        text:
          stage === "DRY_CLEANING"
            ? "Moved to Dry Cleaning!"
            : stage === "IRONING"
              ? "Moved to Ironing!"
              : "Moved to Washing!",
      });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not start washing",
        isError: true,
      }),
  });

  const packAndReadyMutation = useMutation({
    mutationFn: async () => {
      if (!detail?.order) throw new Error("No order selected");
      const unpackable = (detail.garments || []).filter(
        (g) => !g.packageId && g.processingStatus !== "RETIRED",
      );
      if (unpackable.length > 0) {
        await createLaundryPackage(detail.order._id, {
          commandId: crypto.randomUUID(),
          garmentIds: unpackable.map((g) => g._id),
        });
      }
      return markLaundryOrderReady(detail.order._id, {
        expectedRevision: detail.order.revision,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Packed and marked Ready for customer!" });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not mark ready",
        isError: true,
      }),
  });

  const printBillMutation = useMutation({
    mutationFn: async (targetOrder: LaundryOrder) => {
      let currentOrder = targetOrder;

      if (
        currentOrder.lifecycle === "COLLECTED" ||
        (currentOrder.lifecycle === "REQUESTED" && currentOrder.arrivalMethod === "COUNTER_DROP_OFF")
      ) {
        const hasMissingWeight = currentOrder.serviceGroups.some(
          (g) =>
            !isItemizedOrderGroup(g) &&
            !(g.receivedQuantity && g.receivedQuantity > 0) &&
            !(g.collectedQuantity && g.collectedQuantity > 0),
        );
        const hasMissingDc = currentOrder.serviceGroups.some(
          (g) => isItemizedOrderGroup(g) && (!g.dcItems || g.dcItems.length === 0),
        );
        if (hasMissingWeight || hasMissingDc) {
          throw new Error("NEEDS_WEIGHT");
        }
        const recv = await receiveLaundryOrder(currentOrder._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: currentOrder.revision,
          promisedReturnAt:
            currentOrder.lifecycle === "REQUESTED"
              ? currentOrder.promisedReturnAt || new Date(defaultReadyByInput(24)).toISOString()
              : undefined,
          serviceGroups: currentOrder.serviceGroups.map((g) => {
            if (isItemizedOrderGroup(g)) {
              return {
                groupId: g.groupId,
                code: g.code,
                dcItems: g.dcItems.map((d) => ({
                  ...(d.itemId ? { itemId: d.itemId } : { productVariantId: d.productVariantId }),
                  pieces: d.pieces,
                })),
              };
            }
            return {
              groupId: g.groupId,
              code: g.code,
              receivedQuantity: g.receivedQuantity ?? g.collectedQuantity ?? 0,
              garmentCount: Math.max(1, g.garmentCount ?? 1),
            };
          }),
        });
        currentOrder = recv.order;
      }

      let soId = currentOrder.salesOrderId || null;
      if (!soId || currentOrder.pricingStatus !== "CONFIRMED") {
        const res = await confirmLaundryPrice(currentOrder._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: currentOrder.revision,
          addOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
        });
        soId = res?.order?.salesOrderId || res?.salesOrder?._id || null;
      }
      if (!soId) throw new Error("Failed to prepare bill");

      const existing = await getInvoices({ salesOrderId: soId, limit: 5 });
      let inv =
        (existing.data || []).find((row) => row.status === "ISSUED" || row.status === "DRAFT") || null;
      if (!inv) {
        try {
          inv = await createInvoiceFromSalesOrder(soId);
        } catch (err: any) {
          if (err?.response?.status !== 409) throw err;
          const retry = await getInvoices({ salesOrderId: soId, limit: 5 });
          inv =
            (retry.data || []).find((row) => row.status === "ISSUED" || row.status === "DRAFT") || null;
          if (!inv) throw err;
        }
      }
      if (inv.status === "DRAFT") {
        inv = await issueInvoice(inv._id);
      }
      return inv;
    },
    onSuccess: (inv) => {
      setPreviewInvoice(inv);
      invalidate();
    },
    onError: (err: any) => {
      if (err?.message === "NEEDS_WEIGHT") {
        setHighlightCheckIn(true);
        checkInCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        setFeedback({
          text: "Enter the weight or Dry Clean items first so we can prepare the bill.",
          isError: true,
        });
        return;
      }
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not prepare bill",
        isError: true,
      });
    },
  });

  const payAndHandoverMutation = useMutation({
    mutationFn: async (alsoHandover: boolean) => {
      if (!detail?.order) throw new Error("No order selected");
      let currentOrder = detail.order;
      let inv = activeInvoice;

      if (!currentOrder.salesOrderId || currentOrder.pricingStatus !== "CONFIRMED") {
        const res = await confirmLaundryPrice(currentOrder._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: currentOrder.revision,
        });
        currentOrder = res.order;
      }
      if (!inv && currentOrder.salesOrderId) {
        try {
          inv = await createInvoiceFromSalesOrder(currentOrder.salesOrderId);
        } catch (err: any) {
          if (err?.response?.status !== 409) throw err;
          const retry = await getInvoices({ salesOrderId: currentOrder.salesOrderId, limit: 5 });
          inv = (retry.data || []).find((r) => r.status === "ISSUED" || r.status === "DRAFT") || null;
        }
      }
      if (inv && inv.status === "DRAFT") {
        inv = await issueInvoice(inv._id);
      }
      if (inv && inv.balanceDue > 0) {
        await recordInvoicePayment(inv._id, {
          amount: inv.balanceDue,
          paymentMethod,
          idempotencyKey: crypto.randomUUID(),
          notes: `Laundry Order ${currentOrder.orderNumber}`,
        });
      }
      if (alsoHandover) {
        let pkgIds = (detail.packages || [])
          .filter((p) => p.status === "READY" || p.status === "DISPATCHED")
          .map((p) => p._id);
        if (pkgIds.length === 0) {
          const unpackable = (detail.garments || []).filter(
            (g) => !g.packageId && g.processingStatus !== "RETIRED",
          );
          if (unpackable.length > 0) {
            const pkg = await createLaundryPackage(currentOrder._id, {
              commandId: crypto.randomUUID(),
              garmentIds: unpackable.map((g) => g._id),
            });
            pkgIds = [pkg._id];
          }
        }
        await counterHandover(currentOrder._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: currentOrder.revision,
          packageIds: pkgIds,
        });
      }
      return alsoHandover;
    },
    onSuccess: (alsoHandover) => {
      setFeedback({
        text: alsoHandover
          ? "Bill paid & clothes handed over! Order completed."
          : "Payment recorded!",
      });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not complete payment",
        isError: true,
      }),
  });

  const confirmPriceMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      return confirmLaundryPrice(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        addOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Price confirmed and bill created." });
      setSelectedAddOns([]);
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not confirm price",
        isError: true,
      }),
  });

  const waMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order?.customer?.phone) throw new Error("Customer phone not available");
      return sendTextMessage({
        to: detail.order.customer.phone,
        body: waDraftMsg.trim(),
      });
    },
    onSuccess: () => {
      setFeedback({ text: "WhatsApp message sent!" });
      setShowWaBox(false);
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not send WhatsApp",
        isError: true,
      }),
  });

  const priorityMutation = useMutation({
    mutationFn: (nextPriority: "NORMAL" | "URGENT") =>
      updateLaundryPriority(detail!.order._id, {
        expectedRevision: detail!.order.revision,
        priority: nextPriority,
      }),
    onSuccess: () => {
      setFeedback({ text: "Order speed updated." });
      invalidate();
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      cancelLaundryOrder(detail!.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail!.order.revision,
        reason: cancelReason,
      }),
    onSuccess: () => {
      setCancelReason("");
      setConfirmCancelStep(false);
      setFeedback({ text: "Order cancelled." });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not cancel order",
        isError: true,
      }),
  });

  const handleOpenBillPrint = (targetOrder: LaundryOrder) => {
    if (
      activeInvoice &&
      targetOrder.salesOrderId &&
      activeInvoice.salesOrderId === targetOrder.salesOrderId &&
      activeInvoice.status === "ISSUED"
    ) {
      setPreviewInvoice(activeInvoice);
      return;
    }
    printBillMutation.mutate(targetOrder);
  };

  const handleQuickPrintTags = () => {
    if (!order) return;
    if (activeGarments.length > 0) {
      printTagsMutation.mutate(undefined);
      return;
    }
    setHighlightCheckIn(true);
    checkInCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFeedback({
      text: "Confirm the weight and clothes count first, then tap Check In & Print Tags.",
    });
  };

  const counts = dashboard?.counts;
  const order = detail?.order;
  const lifecycleMeta = order ? LIFECYCLE_UI[order.lifecycle] : null;
  const activeGarments = (detail?.garments || []).filter((g) => g.processingStatus !== "RETIRED");
  const isFinished = order ? ["COMPLETED", "CANCELLED"].includes(order.lifecycle) : false;
  const isOrderLate = Boolean(
    order &&
      !isFinished &&
      order.promisedReturnAt &&
      new Date(order.promisedReturnAt).getTime() < Date.now(),
  );
  const canPrintBillAction = Boolean(
    order &&
      order.lifecycle !== "CANCELLED" &&
      (order.lifecycle !== "REQUESTED" || order.arrivalMethod === "COUNTER_DROP_OFF") &&
      (activeInvoice?.status === "ISSUED"
        ? canReadInvoices
        : canWriteInvoices && (Boolean(order.salesOrderId) || canConfirmLaundryOrder)),
  );
  const canCheckInHere = Boolean(
    order &&
      (order.lifecycle === "COLLECTED" ||
        (order.lifecycle === "REQUESTED" && order.arrivalMethod === "COUNTER_DROP_OFF")),
  );

  const customerAiCalls = useMemo(() => {
    if (!hasAiCalling || !order?.customer?.phone || !aiCallsData?.calls?.length) return [];
    const digits = order.customer.phone.replace(/\D/g, "").slice(-10);
    if (!digits) return [];
    return aiCallsData.calls.filter((c) => {
      const fromD = (c.fromNumber || "").replace(/\D/g, "").slice(-10);
      const toD = (c.toNumber || "").replace(/\D/g, "").slice(-10);
      return fromD === digits || toD === digits;
    });
  }, [hasAiCalling, order?.customer?.phone, aiCallsData?.calls]);

  const openWaComposer = () => {
    if (!order) return;
    const readyText = order.promisedReturnAt
      ? ` Ready by ${formatHumanDate(order.promisedReturnAt)}.`
      : "";
    setWaDraftMsg(
      `Hi ${order.customer.displayName}, update on your laundry order #${order.orderNumber}: ${
        LIFECYCLE_UI[order.lifecycle]?.label || order.lifecycle
      }.${readyText}`,
    );
    setShowWaBox((v) => !v);
  };

  const showDetailPane = Boolean(selectedOrderId && order && lifecycleMeta);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            All Orders
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Print tags, print bills, edit orders, and call customers from one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canReadSalesOrders && (
            <Link
              href="/sales/orders"
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <ShoppingBag className="h-4 w-4" />
              View All Orders
            </Link>
          )}
          {hasAiCalling && (
            <button
              type="button"
              onClick={() => setShowRecentCallsDrawer((v) => !v)}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                showRecentCallsDrawer
                  ? "bg-[#176B4D] text-white border-[#176B4D] shadow-sm"
                  : "bg-card text-foreground hover:bg-muted"
              }`}
            >
              <PhoneCall className="h-4 w-4" />
              Recent Calls ({aiCallsData?.calls?.length ?? 0})
            </button>
          )}
          <button
            onClick={() => setShowCreate(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>
      </div>

      {/* Optional AI Recent Calls Drawer */}
      {hasAiCalling && showRecentCallsDrawer && (
        <div className="rounded-2xl border bg-card p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm text-foreground">
              <PhoneCall className="h-4 w-4 text-[#176B4D]" />
              Recent Phone Calls
            </div>
            <div className="flex items-center gap-3">
              <Link href="/ai-calling" className="text-xs font-semibold text-[#176B4D] underline">
                See all calls
              </Link>
              <button
                type="button"
                onClick={() => setShowRecentCallsDrawer(false)}
                className="rounded-lg p-1.5 hover:bg-muted"
                aria-label="Close recent calls"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          {!aiCallsData?.calls?.length ? (
            <p className="text-xs text-muted-foreground">No recent phone calls found yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {aiCallsData.calls.slice(0, 6).map((c) => {
                const callerNumber = c.direction === "inbound" ? c.fromNumber : c.toNumber;
                return (
                  <div
                    key={c._id}
                    className="rounded-xl border bg-[#F7F8FA] dark:bg-muted/20 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-foreground">{callerNumber}</span>
                      <span className="rounded-full bg-card border px-2 py-0.5 text-[10px] font-semibold capitalize">
                        {c.direction} · {c.status.replace("_", " ")}
                      </span>
                    </div>
                    {c.summary && (
                      <p className="text-muted-foreground line-clamp-2">{c.summary}</p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-muted-foreground">
                        {formatHumanDate(c.startedAt || c.createdAt)}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <a
                          href={`tel:${callerNumber}`}
                          className="font-semibold text-[#176B4D] hover:underline"
                        >
                          Call
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSearch(callerNumber.slice(-10));
                            setShowRecentCallsDrawer(false);
                          }}
                          className="font-semibold text-foreground hover:underline"
                        >
                          Find Orders
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Two-Pane Split (Left expands smoothly when no order is selected) */}
      <div className="flex flex-col lg:flex-row gap-6 items-start min-w-0">
        <section
          className={`w-full min-w-0 flex flex-col gap-4 transition-all ${
            showDetailPane ? "lg:w-[58%]" : "lg:w-full"
          }`}
        >
          {/* Search & Filters Card */}
          <div className="bg-card border rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  id="laundry-order-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, or order # (press /)"
                  className="w-full h-11 pl-10 pr-10 rounded-xl border bg-background text-sm focus:border-[#176B4D] focus:ring-2 focus:ring-[#176B4D]/20 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-pressed={urgentOnly}
                onClick={() => setUrgentOnly((v) => !v)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-1.5 border ${
                  urgentOnly
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                    : "bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                }`}
              >
                <Zap className="h-4 w-4" />
                <span>Urgent Only{counts?.urgentOpen ? ` (${counts.urgentOpen})` : ""}</span>
              </button>
            </div>

            {/* Mutually-Exclusive Stage Tabs */}
            <div aria-label="Order status filters" className="flex flex-wrap items-center gap-2" role="tablist">
              {[
                {
                  id: "ACTIVE" as const,
                  label: "Active",
                  count: counts
                    ? counts.requested + counts.collected + counts.received + counts.processing + counts.ready
                    : undefined,
                },
                {
                  id: "NEW" as const,
                  label: "New / Pickup",
                  count: counts ? counts.requested + counts.collected : undefined,
                },
                {
                  id: "WASHING" as const,
                  label: "Washing",
                  count: counts ? counts.received + counts.processing : undefined,
                },
                {
                  id: "READY" as const,
                  label: "Ready",
                  count: counts?.ready,
                },
                {
                  id: "DONE" as const,
                  label: "Done",
                  count: counts?.completed,
                },
                {
                  id: "CALLED" as const,
                  label: "Called",
                  count: phoneOrdersCountData?.total,
                  icon: PhoneCall,
                },
              ].map((t) => {
                const Icon = t.icon;
                const active = stageTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabChange(t.id)}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                      active
                        ? "bg-[#176B4D] text-white border-[#176B4D] shadow-xs"
                        : "bg-[#F7F8FA] dark:bg-muted text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5" />}
                    <span>
                      {t.label}
                      {t.count !== undefined ? ` (${t.count})` : ""}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Day Filter Bar (Available on ALL tabs including Done & Called, with Yesterday!) */}
            {isSearching ? (
              <p className="text-xs text-[#176B4D] font-semibold">
                Showing search results across all dates ({totalOrders} found)
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <span className="text-xs font-semibold text-muted-foreground mr-1">
                  {isCreatedDayTab ? "Order day:" : "Ready day:"}
                </span>
                {(isCreatedDayTab
                  ? [
                      { id: "ALL" as const, label: "All days" },
                      { id: "TODAY" as const, label: "Today" },
                      { id: "YESTERDAY" as const, label: "Yesterday" },
                    ]
                  : [
                      { id: "ALL" as const, label: "All days" },
                      {
                        id: "LATE" as const,
                        label: `Late${counts?.overdue ? ` (${counts.overdue})` : ""}`,
                      },
                      { id: "YESTERDAY" as const, label: "Yesterday" },
                      { id: "TODAY" as const, label: "Today" },
                      { id: "TOMORROW" as const, label: "Tomorrow" },
                    ]
                ).map((d) => {
                  const isLate = d.id === "LATE";
                  const active = dayFilter === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDayFilter(d.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border ${
                        active
                          ? isLate
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-[#176B4D] text-white border-[#176B4D]"
                          : isLate && (counts?.overdue ?? 0) > 0
                            ? "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                            : "bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
                <input
                  type="date"
                  aria-label="Pick a specific date"
                  value={dayFilter === "DATE" ? pickedDate : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPickedDate(val);
                    setDayFilter(val ? "DATE" : "ALL");
                  }}
                  className={`h-[38px] px-3 rounded-xl border text-xs font-semibold ${
                    dayFilter === "DATE"
                      ? "border-[#176B4D] bg-[#EDF8F3] text-[#176B4D] dark:bg-emerald-950/30 dark:text-emerald-200"
                      : "bg-background text-foreground"
                  }`}
                />
              </div>
            )}
          </div>

          {/* Order List */}
          <div className="bg-card border rounded-2xl overflow-hidden shadow-xs">
            {!showDetailPane && filteredOrders.length > 0 && (
              <div className="px-4 py-2.5 bg-[#EDF8F3]/70 dark:bg-emerald-950/20 border-b text-xs font-medium text-[#176B4D] dark:text-emerald-200 flex items-center justify-between">
                <span>Tap any order below to print tags, print bill, edit order, or call the customer.</span>
                <span className="font-bold">{totalOrders} total</span>
              </div>
            )}

            {isLoading ? (
              <div className="p-10 flex items-center justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  {dayFilter !== "ALL" && !isSearching
                    ? "No orders for this day."
                    : stageTab === "CALLED"
                      ? "No phone-call orders yet."
                      : "No orders in this view yet."}
                </p>
                {dayFilter !== "ALL" && !isSearching ? (
                  <button
                    type="button"
                    onClick={() => setDayFilter("ALL")}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
                  >
                    Show all days
                  </button>
                ) : (
                  <button
                    onClick={() => setShowCreate(true)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-4 py-2 text-sm font-bold text-white"
                  >
                    <Plus className="h-4 w-4" /> New Order
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="lg:max-h-[calc(100vh-20rem)] lg:overflow-y-auto divide-y">
                  {filteredOrders.map((o, idx) => {
                    const ui = LIFECYCLE_UI[o.lifecycle];
                    const isSelected = selectedOrderId === o._id;
                    const groupDate = isCreatedDayTab ? o.createdAt : o.promisedReturnAt;
                    const prevGroupDate =
                      idx > 0
                        ? isCreatedDayTab
                          ? filteredOrders[idx - 1].createdAt
                          : filteredOrders[idx - 1].promisedReturnAt
                        : null;
                    const group = showDayGroups ? getOrderDayGroup(groupDate, o.lifecycle) : null;
                    const prevGroup =
                      showDayGroups && idx > 0
                        ? getOrderDayGroup(prevGroupDate, filteredOrders[idx - 1].lifecycle)
                        : null;
                    const showHeader = Boolean(group && (!prevGroup || prevGroup.key !== group.key));
                    const isLateRow = group?.tone === "late";

                    const serviceNames = (o.serviceGroups || [])
                      .map((g) => getServiceLabel(g.code, settings))
                      .join(", ");
                    const totalKg = (o.serviceGroups || []).reduce(
                      (sum, g) =>
                        sum +
                        (isItemizedOrderGroup(g)
                          ? 0
                          : (g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity ?? 0)),
                      0,
                    );
                    const totalClothes = (o.serviceGroups || []).reduce(
                      (sum, g) =>
                        sum +
                        (g.garmentCount ??
                          (isItemizedOrderGroup(g)
                            ? g.dcItems?.reduce(
                                (ds, d) =>
                                  ds + (d.tagCount ?? (d.billingUnit && d.billingUnit !== "PC" ? 1 : d.pieces)),
                                0,
                              )
                            : 0)),
                      0,
                    );
                    const flowLabel = getOrderFlowLabel(o);
                    const sourceInfo = SOURCE_BADGE[o.source || "COUNTER"];
                    const SourceIcon = sourceInfo.icon;
                    const accentBorder = isSelected
                      ? "border-l-[#176B4D]"
                      : o.priority === "URGENT" || isLateRow
                        ? "border-l-rose-500"
                        : ROW_ACCENT_BY_LIFECYCLE[o.lifecycle] || "border-l-zinc-300";

                    return (
                      <div key={o._id}>
                        {showHeader && group && (
                          <div className={`py-1.5 px-4 text-xs font-bold uppercase tracking-wide ${DAY_GROUP_HEADER_CLASS[group.tone]}`}>
                            {group.label}
                          </div>
                        )}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectOrder(o._id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleSelectOrder(o._id);
                            }
                          }}
                          className={`cursor-pointer px-4 py-3.5 border-l-4 transition-colors flex items-start justify-between gap-3 ${accentBorder} ${
                            isSelected
                              ? "bg-[#EDF8F3] dark:bg-emerald-950/30"
                              : "hover:bg-[#F7F8FA] dark:hover:bg-muted/40"
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-foreground truncate">
                                {o.customer.displayName}
                              </span>
                              {o.priority === "URGENT" && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 text-[11px] font-bold">
                                  <Zap className="h-3 w-3" /> Urgent
                                </span>
                              )}
                              {o.source && o.source !== "COUNTER" && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${sourceInfo.className}`}
                                >
                                  <SourceIcon className="h-3 w-3" />
                                  {sourceInfo.label}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 text-xs">
                              <span className="font-bold text-[#176B4D] dark:text-emerald-400">
                                #{o.orderNumber}
                              </span>
                              {o.customer.phone && (
                                <span className="font-medium text-muted-foreground">
                                  · {o.customer.phone}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              {serviceNames && (
                                <span className="rounded-md bg-zinc-100 dark:bg-muted px-2 py-0.5 font-semibold text-foreground">
                                  {serviceNames}
                                </span>
                              )}
                              {totalKg > 0 && <span>{totalKg} kg</span>}
                              {totalClothes > 0 && <span>· {totalClothes} clothes</span>}
                              <span>· {flowLabel}</span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right space-y-1">
                            <div>
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-bold ${ui.badgeClass}`}
                              >
                                {ui.label}
                              </span>
                            </div>
                            <div className="text-xs font-bold">
                              {o.billTotal != null ? (
                                <span className={o.billPaid ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>
                                  ₹{o.billTotal}{" "}
                                  <span
                                    className={`ml-0.5 rounded px-1.5 py-0.5 text-[10px] border ${
                                      o.billPaid
                                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                        : "bg-amber-50 border-amber-200 text-amber-800"
                                    }`}
                                  >
                                    {o.billPaid ? "Paid" : "Due"}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground font-normal">No bill yet</span>
                              )}
                            </div>
                            <div
                              className={`text-xs font-semibold ${
                                isLateRow ? "text-rose-600" : "text-muted-foreground"
                              }`}
                            >
                              {formatHumanDate(o.promisedReturnAt)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalOrders > 0 && (
                  <div className={`px-4 py-3 border-t bg-muted/20 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground ${isPlaceholderData ? "opacity-70" : ""}`}>
                    <div className="flex items-center gap-3">
                      <span>
                        Showing <strong className="text-foreground">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalOrders)}</strong> of{" "}
                        <strong className="text-foreground">{totalOrders}</strong>
                      </span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        aria-label="Orders per page"
                        className="h-9 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground"
                      >
                        {[10, 20, 50].map((n) => (
                          <option key={n} value={n}>
                            {n} / page
                          </option>
                        ))}
                      </select>
                    </div>
                    {totalPages > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <span className="px-2 font-semibold text-foreground">
                          {page} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Right Column: Shown when an order is selected (with clear X / Back button) */}
        {showDetailPane && order && lifecycleMeta && (
          <aside
            ref={detailPanelRef}
            className="w-full lg:w-[42%] min-w-0 bg-card border rounded-2xl overflow-hidden shadow-sm lg:sticky lg:top-6"
          >
            <div className="flex flex-col">
              {/* Top Customer & Call Header (Warm Mint Surface) */}
              <div className="p-5 bg-[#EDF8F3] dark:bg-emerald-950/25 border-b border-[#C4E8DA] dark:border-border space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-white dark:bg-card border border-[#C4E8DA] dark:border-border px-2.5 py-1 text-xs font-bold text-[#176B4D] dark:text-emerald-300">
                      #{order.orderNumber}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${lifecycleMeta.badgeClass}`}>
                      {lifecycleMeta.label}
                    </span>
                    {(() => {
                      const src = SOURCE_BADGE[order.source || "COUNTER"];
                      const SrcIcon = src.icon;
                      return (
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${src.className}`}>
                          <SrcIcon className="h-3 w-3" />
                          {src.label}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isFinished && (
                      <button
                        type="button"
                        onClick={() =>
                          priorityMutation.mutate(order.priority === "URGENT" ? "NORMAL" : "URGENT")
                        }
                        disabled={priorityMutation.isPending}
                        className={`min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border transition-colors ${
                          order.priority === "URGENT"
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-white dark:bg-card text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-50"
                        }`}
                      >
                        <Zap className="h-3 w-3" />
                        {order.priority === "URGENT" ? "Urgent" : "Make Urgent"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      aria-label="Clear selected order"
                      title="Close order details (Esc)"
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-full border bg-white dark:bg-card px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 lg:hidden" />
                      <span className="lg:hidden">Back</span>
                      <X className="h-3.5 w-3.5 hidden lg:inline" />
                      <span className="hidden lg:inline">Close</span>
                    </button>
                  </div>
                </div>

                <div>
                  <h2 className="text-2xl font-bold text-foreground truncate">
                    {order.customer.displayName}
                  </h2>
                  {order.customer.phone && (
                    <div className="text-sm font-semibold text-muted-foreground mt-0.5">
                      {order.customer.phone}
                    </div>
                  )}
                </div>

                {/* Call + WhatsApp + Customer Info */}
                <div className="flex flex-wrap items-center gap-2">
                  {order.customer.phone && (
                    <a
                      href={`tel:${order.customer.phone}`}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call Customer
                    </a>
                  )}
                  {order.customer.phone && (
                    <button
                      type="button"
                      onClick={openWaComposer}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCustomerDetails((v) => !v)}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      showCustomerDetails
                        ? "bg-foreground text-background border-foreground"
                        : "bg-white dark:bg-card text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    Customer Info
                    {showCustomerDetails ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Inline WhatsApp Quick Composer */}
                {showWaBox && order.customer.phone && (
                  <div className="rounded-xl border bg-card p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {
                          label: "Ready for pickup",
                          msg: `Hi ${order.customer.displayName}, your laundry order #${order.orderNumber} is ready!`,
                        },
                        {
                          label: "Clothes picked up",
                          msg: `Hi ${order.customer.displayName}, we received your clothes for order #${order.orderNumber}.`,
                        },
                      ].map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => setWaDraftMsg(tpl.msg)}
                          className="rounded-lg border bg-[#EDF8F3] dark:bg-muted px-2.5 py-1.5 font-semibold text-[#176B4D] dark:text-foreground hover:bg-[#D8F0E5]"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={waDraftMsg}
                      onChange={(e) => setWaDraftMsg(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowWaBox(false)}
                        className="min-h-[36px] rounded-lg border px-3 py-1.5 font-semibold hover:bg-muted"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={() => waMutation.mutate()}
                        disabled={!waDraftMsg.trim() || waMutation.isPending}
                        className="min-h-[36px] rounded-lg bg-[#176B4D] hover:bg-[#12563E] px-3.5 py-1.5 font-bold text-white disabled:opacity-50"
                      >
                        {waMutation.isPending ? "Sending..." : "Send WhatsApp"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Expandable Customer Info */}
                {showCustomerDetails && (
                  <div className="rounded-xl border bg-card p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-foreground">Customer Details</span>
                      <Link
                        href={`/crm/customer-360?recordType=${
                          order.customer.customerType === "COMPANY" ? "Company" : "Person"
                        }&recordId=${encodeURIComponent(order.customer.customerId)}`}
                        className="inline-flex items-center gap-1 text-[#176B4D] font-bold hover:underline"
                      >
                        Full Profile <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                    {(order.pickupAddress || order.returnAddress) && (
                      <div className="text-muted-foreground flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#176B4D] shrink-0 mt-0.5" />
                        <div>
                          {order.pickupAddress && (
                            <div>
                              Pickup: <span className="text-foreground font-medium">{order.pickupAddress}</span>
                            </div>
                          )}
                          {order.returnAddress && order.returnAddress !== order.pickupAddress && (
                            <div>
                              Delivery: <span className="text-foreground font-medium">{order.returnAddress}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {customerPerson?.emails?.[0]?.email && (
                      <div className="text-muted-foreground">
                        Email: <span className="font-medium text-foreground">{customerPerson.emails[0].email}</span>
                      </div>
                    )}
                    {(customerPerson?.addresses?.length ?? 0) > 0 && (
                      <div className="space-y-1 pt-1.5 border-t">
                        <div className="font-bold text-muted-foreground">Saved Addresses</div>
                        {customerPerson!.addresses!.map((addr, idx) => {
                          const text = formatCustomerAddress(addr);
                          const hasCoords =
                            typeof addr.location?.latitude === "number" &&
                            typeof addr.location?.longitude === "number";
                          return (
                            <div key={addr._id || idx} className="flex items-start justify-between gap-2">
                              <span className="text-foreground">
                                <strong>{addr.label || "Home"}</strong>
                                {addr.isDefault ? " (Default)" : ""}: {text}
                              </span>
                              {hasCoords && (
                                <a
                                  href={buildGoogleMapsUrl(addr.location!.latitude!, addr.location!.longitude!)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[#176B4D] font-semibold hover:underline shrink-0"
                                >
                                  Map
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {(customerOrdersData?.items?.length ?? 0) > 1 && (
                      <div className="space-y-1.5 pt-1.5 border-t">
                        <div className="font-bold text-muted-foreground">Other Orders from {order.customer.displayName}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {customerOrdersData!.items
                            .filter((co) => co._id !== order._id)
                            .slice(0, 4)
                            .map((co) => (
                              <button
                                key={co._id}
                                type="button"
                                onClick={() => setSelectedOrderId(co._id)}
                                className="rounded-lg border bg-[#F7F8FA] dark:bg-muted hover:bg-muted px-2.5 py-1.5 text-[11px] font-semibold text-foreground"
                              >
                                #{co.orderNumber} · {LIFECYCLE_UI[co.lifecycle]?.label}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                    {customerAiCalls.length > 0 && (
                      <div className="space-y-1 pt-1.5 border-t">
                        <div className="font-bold text-foreground">Recent Phone Calls</div>
                        {customerAiCalls.slice(0, 2).map((call) => (
                          <div key={call._id} className="rounded-lg bg-[#F7F8FA] dark:bg-muted border p-2 text-[11px]">
                            <div className="font-semibold text-foreground capitalize">
                              {call.direction} · {call.status.replace("_", " ")} · {formatHumanDate(call.startedAt || call.createdAt)}
                            </div>
                            {call.summary && <div className="text-muted-foreground mt-0.5">{call.summary}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Ready By Banner (Single place — Edit Order handles changes) */}
                <div
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                    isOrderLate
                      ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                      : isFinished
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                        : "bg-white dark:bg-card border-[#C4E8DA] dark:border-border text-foreground"
                  }`}
                >
                  <Clock className={`h-4 w-4 shrink-0 ${isOrderLate ? "text-rose-600" : "text-[#176B4D]"}`} />
                  <span>
                    {isOrderLate ? "Late — Was due: " : "Ready by: "}
                    {formatHumanDate(order.promisedReturnAt)}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* ONE CLEAR PRIMARY NEXT STEP FIRST */}
                {canCheckInHere && (
                  <div
                    ref={checkInCardRef}
                    className={`rounded-2xl border-2 p-4 space-y-3 transition-colors ${
                      highlightCheckIn
                        ? "border-[#176B4D] bg-[#EDF8F3] dark:bg-emerald-950/30"
                        : "border-[#C4E8DA] dark:border-border bg-[#F7F8FA] dark:bg-muted/20"
                    }`}
                  >
                    <div className="text-sm font-bold text-foreground">
                      Next Step: Confirm Weight &amp; Print Tags
                    </div>
                    {order.lifecycle === "REQUESTED" && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-muted-foreground">Ready By</div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: "Today Evening", val: presetReadyBy(0, 18) },
                            { label: "Tomorrow Evening", val: presetReadyBy(1, 18) },
                            { label: "In 2 Days", val: presetReadyBy(2, 18) },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => setCollectPromise(p.val)}
                              className="rounded-lg border bg-card px-2.5 py-1 text-[11px] font-semibold text-[#176B4D] hover:bg-[#EDF8F3]"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="datetime-local"
                          value={collectPromise}
                          onChange={(e) => setCollectPromise(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border px-3 py-2 text-sm text-foreground bg-background"
                        />
                      </div>
                    )}
                    {order.serviceGroups.map((g) => {
                      const itemized = isItemizedOrderGroup(g);
                      const defaultCount =
                        g.garmentCount ??
                        (itemized
                          ? g.dcItems?.reduce((sum, item) => sum + (item.pieces || 0), 0)
                          : null);
                      const entry = collectGroupInputs[g.groupId] || {
                        weight:
                          g.collectedQuantity != null
                            ? String(g.collectedQuantity)
                            : g.receivedQuantity != null
                              ? String(g.receivedQuantity)
                              : "",
                        count: defaultCount != null && defaultCount > 0 ? String(defaultCount) : "1",
                        note: g.garmentCountNote || "",
                        dcItems: createInitialDcItems(g.dcItems, settings, g.code),
                      };
                      return (
                        <div key={g.groupId} className="rounded-xl border bg-card p-3 space-y-2">
                          <div className="text-xs font-bold text-foreground">
                            {getServiceLabel(g.code, settings)}
                          </div>
                          {itemized ? (
                            <DcItemsEditor
                              compact
                              items={entry.dcItems}
                              settings={settings}
                              serviceCode={g.code}
                              onChange={(nextDcItems) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, dcItems: nextDcItems },
                                }))
                              }
                            />
                          ) : (
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <label className="space-y-1">
                                <span className="font-semibold text-muted-foreground">Weight (Kg)</span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={entry.weight}
                                  onChange={(e) => {
                                    const next = sanitizeOneDecimal(e.target.value);
                                    setCollectGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, weight: next },
                                    }));
                                  }}
                                  onBlur={() =>
                                    setCollectGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, weight: trimTrailingDecimal(entry.weight) },
                                    }))
                                  }
                                  placeholder="e.g. 5"
                                  className="w-full min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="font-semibold text-muted-foreground">Clothes (Tags)</span>
                                <input
                                  type="number"
                                  min={1}
                                  value={entry.count}
                                  onChange={(e) =>
                                    setCollectGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, count: e.target.value },
                                    }))
                                  }
                                  placeholder="e.g. 10"
                                  className="w-full min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => receiveAndMaybePrintMutation.mutate(true)}
                      disabled={receiveAndMaybePrintMutation.isPending}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                    >
                      <Printer className="h-4 w-4" />
                      {receiveAndMaybePrintMutation.isPending
                        ? "Saving & Preparing Tags..."
                        : "Check In & Print Tags"}
                    </button>
                  </div>
                )}

                {order.lifecycle === "REQUESTED" && order.arrivalMethod === "HOME_PICKUP" && (
                  <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
                    <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
                      Next Step: Confirm Clothes Picked Up
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-muted-foreground">Ready By</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: "Today Evening", val: presetReadyBy(0, 18) },
                          { label: "Tomorrow Evening", val: presetReadyBy(1, 18) },
                          { label: "In 2 Days", val: presetReadyBy(2, 18) },
                        ].map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => setCollectPromise(p.val)}
                            className="rounded-lg border bg-card px-2.5 py-1 text-[11px] font-semibold text-[#176B4D] hover:bg-[#EDF8F3]"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="datetime-local"
                        value={collectPromise}
                        onChange={(e) => setCollectPromise(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border px-3 py-2 text-sm text-foreground bg-background"
                      />
                    </div>
                    {order.serviceGroups.map((g) => {
                      const itemized = isItemizedOrderGroup(g);
                      const entry = collectGroupInputs[g.groupId] || {
                        weight:
                          g.collectedQuantity != null
                            ? String(g.collectedQuantity)
                            : g.receivedQuantity != null
                              ? String(g.receivedQuantity)
                              : "",
                        count: g.garmentCount != null ? String(g.garmentCount) : "",
                        note: g.garmentCountNote || "",
                        dcItems: createInitialDcItems(g.dcItems, settings, g.code),
                      };
                      return (
                        <div key={g.groupId} className="rounded-xl border bg-card p-3 space-y-2">
                          <div className="text-xs font-bold">{getServiceLabel(g.code, settings)}</div>
                          {itemized ? (
                            <DcItemsEditor
                              compact
                              items={entry.dcItems}
                              settings={settings}
                              serviceCode={g.code}
                              onChange={(nextDcItems) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, dcItems: nextDcItems },
                                }))
                              }
                            />
                          ) : (
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={entry.weight}
                                onChange={(e) => {
                                  const next = sanitizeOneDecimal(e.target.value);
                                  setCollectGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, weight: next },
                                  }));
                                }}
                                onBlur={() =>
                                  setCollectGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, weight: trimTrailingDecimal(entry.weight) },
                                  }))
                                }
                                placeholder="Weight (Kg)"
                                className="min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                              />
                              <input
                                value={entry.note}
                                onChange={(e) =>
                                  setCollectGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, note: e.target.value },
                                  }))
                                }
                                placeholder="Clothes note"
                                className="min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => collectMutation.mutate()}
                      disabled={collectMutation.isPending || !collectPromise}
                      className="w-full min-h-[44px] rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                    >
                      {collectMutation.isPending ? "Saving..." : "Confirm Pickup & Continue"}
                    </button>
                  </div>
                )}

                {order.lifecycle === "RECEIVED" && (() => {
                  const pending = (detail?.garments || []).filter((g) => g.processingStatus === "RECEIVED");
                  const nextStage = getNextProcessingStartStage(pending);
                  const btnLabel =
                    nextStage === "DRY_CLEANING"
                      ? "Start Dry Cleaning Now"
                      : nextStage === "IRONING"
                        ? "Start Ironing Now"
                        : "Start Washing Now";
                  return (
                    <button
                      type="button"
                      onClick={() => startWashingMutation.mutate()}
                      disabled={startWashingMutation.isPending}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" />
                      {startWashingMutation.isPending ? "Starting..." : btnLabel}
                    </button>
                  );
                })()}

                {order.lifecycle === "PROCESSING" && (
                  <button
                    type="button"
                    onClick={() => packAndReadyMutation.mutate()}
                    disabled={packAndReadyMutation.isPending}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                  >
                    <Package className="h-4 w-4" />
                    {packAndReadyMutation.isPending ? "Saving..." : "Pack & Mark Ready"}
                  </button>
                )}

                {(order.lifecycle === "READY" || order.lifecycle === "PARTIALLY_HANDED_OVER") && (
                  <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-[#EDF8F3] dark:bg-emerald-950/25 p-4 space-y-3">
                    {order.returnMethod === "HOME_DELIVERY" ? (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-[#176B4D] dark:text-emerald-200">
                          Ready for Home Delivery
                        </div>
                        <Link
                          href="/pickup-delivery"
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white"
                        >
                          <Truck className="h-4 w-4" />
                          Assign Delivery Rider <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="text-xs font-bold text-[#176B4D] dark:text-emerald-200">
                          Ready for Customer Collection
                        </div>
                        {(!activeInvoice || activeInvoice.balanceDue > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                { value: "CASH", label: "Cash", icon: Banknote },
                                { value: "UPI", label: "UPI", icon: Smartphone },
                                { value: "CREDIT_CARD", label: "Card", icon: CreditCard },
                              ] as const
                            ).map((opt) => {
                              const Icon = opt.icon;
                              const active = paymentMethod === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setPaymentMethod(opt.value)}
                                  className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                    active
                                      ? "bg-[#176B4D] text-white border-[#176B4D]"
                                      : "bg-card text-foreground hover:bg-muted"
                                  }`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => payAndHandoverMutation.mutate(true)}
                          disabled={payAndHandoverMutation.isPending}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                        >
                          <HandHeart className="h-4 w-4" />
                          {payAndHandoverMutation.isPending
                            ? "Completing..."
                            : activeInvoice && activeInvoice.balanceDue <= 0
                              ? "Hand Over & Complete"
                              : "Collect Bill & Hand Over"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {order.lifecycle === "COMPLETED" && (
                  <div className="rounded-xl bg-[#EDF8F3] dark:bg-emerald-950/30 border border-[#C4E8DA] dark:border-emerald-800 p-3.5 text-sm text-[#176B4D] dark:text-emerald-200 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-bold">
                      <CheckCircle2 className="h-4 w-4" />
                      Completed &amp; Handed Over
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenBillPrint(order)}
                      className="text-xs font-bold underline"
                    >
                      Print Bill
                    </button>
                  </div>
                )}

                {order.lifecycle === "CANCELLED" && (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3 text-sm font-semibold text-rose-800 dark:text-rose-200">
                    This order was cancelled.
                  </div>
                )}

                {/* 3-Button Secondary Actions Row: Print Tags | Print Bill | Edit Order */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={printTagsMutation.isPending || order.lifecycle === "CANCELLED"}
                    onClick={handleQuickPrintTags}
                    className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
                  >
                    {printTagsMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#176B4D]" />
                    ) : (
                      <Tag className="h-4 w-4 text-[#176B4D]" />
                    )}
                    <span>Print Tags</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canPrintBillAction || printBillMutation.isPending}
                    onClick={() => handleOpenBillPrint(order)}
                    className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
                  >
                    {printBillMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#176B4D]" />
                    ) : (
                      <Printer className="h-4 w-4 text-[#176B4D]" />
                    )}
                    <span>Print Bill</span>
                  </button>

                  <button
                    type="button"
                    disabled={isFinished}
                    onClick={() => setShowEditModal(true)}
                    className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
                  >
                    <Pencil className="h-4 w-4 text-[#176B4D]" />
                    <span>Edit Order</span>
                  </button>
                </div>

                {/* 4-Step Visual Progress Bar */}
                {lifecycleMeta.step > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {STAGE_STEPS.map((stepLabel, idx) => {
                      const stepNum = idx + 1;
                      const done = lifecycleMeta.step > stepNum;
                      const current = lifecycleMeta.step === stepNum;
                      return (
                        <div key={stepLabel} className="flex flex-col items-center gap-1 text-center">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                              done || current
                                ? `bg-[#176B4D] text-white ${current ? "ring-4 ring-[#C4E8DA] dark:ring-emerald-900" : ""}`
                                : "bg-muted border text-muted-foreground"
                            }`}
                          >
                            {done ? "✓" : stepNum}
                          </div>
                          <span
                            className={`text-xs ${
                              current
                                ? "font-bold text-[#176B4D] dark:text-emerald-300"
                                : done
                                  ? "font-semibold text-foreground"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {stepLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Clothes & Bill Summary Card */}
                <div className="bg-[#F7F8FA] dark:bg-muted/40 border rounded-2xl p-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Delivery</span>
                    <span className="font-semibold text-foreground">{getOrderFlowLabel(order)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Services</span>
                    <span className="font-semibold text-foreground text-right">
                      {order.serviceGroups.map((g) => getServiceLabel(g.code, settings)).join(", ")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Weight &amp; Clothes</span>
                    <span className="font-semibold text-foreground">
                      {(() => {
                        const kg = order.serviceGroups.reduce(
                          (s, g) => s + (isItemizedOrderGroup(g) ? 0 : (g.receivedQuantity ?? g.collectedQuantity ?? 0)),
                          0,
                        );
                        const clothes = order.serviceGroups.reduce(
                          (s, g) =>
                            s +
                            (g.garmentCount ??
                              (isItemizedOrderGroup(g)
                                ? g.dcItems?.reduce(
                                    (ds, d) =>
                                      ds + (d.tagCount ?? (d.billingUnit && d.billingUnit !== "PC" ? 1 : d.pieces)),
                                    0,
                                  )
                                : 0)),
                          0,
                        );
                        return [kg > 0 ? `${kg} kg` : null, `${clothes} clothes`].filter(Boolean).join(" · ");
                      })()}
                    </span>
                  </div>

                  {order.notes && (
                    <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                      <strong>Note:</strong> {order.notes}
                    </div>
                  )}

                  {order.serviceGroups.some(
                    (g) => g.agreedRatePerUnit != null || g.dcItems?.some((d) => d.agreedRate != null),
                  ) && (
                    <div className="pt-2 border-t space-y-1 text-xs">
                      {order.serviceGroups.map((g) => {
                        if (isItemizedOrderGroup(g)) {
                          return g.dcItems.map((d, di) => (
                            <div key={`${g.groupId}-${di}`} className="flex items-center justify-between gap-2">
                              <span className="text-muted-foreground">
                                {d.label} ({d.pieces} {getDcUnitLabel(d.billingUnit)} × ₹{d.agreedRate ?? "—"})
                              </span>
                              <span className="font-semibold text-foreground">
                                {d.lineTotal != null ? `₹${d.lineTotal}` : "—"}
                              </span>
                            </div>
                          ));
                        }
                        const qty = g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity;
                        return (
                          <div key={g.groupId} className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">
                              {getServiceLabel(g.code, settings)} ({qty != null ? `${qty} kg × ` : ""}₹{g.agreedRatePerUnit ?? "—"}/kg)
                            </span>
                            <span className="font-semibold text-foreground">
                              {g.lineTotal != null ? `₹${g.lineTotal}` : "—"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(() => {
                    if (!detail.salesOrder) {
                      return (
                        <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                          <span className="font-bold text-foreground">Bill Total</span>
                          <span className="font-bold text-base text-amber-700 dark:text-amber-300">Not billed yet</span>
                        </div>
                      );
                    }
                    const defaultTaxRate =
                      invoiceSettings?.defaultTax?.enabled && (invoiceSettings.defaultTax.ratePercent ?? 0) > 0
                        ? Number(invoiceSettings.defaultTax.ratePercent)
                        : 0;
                    const soTax = Number(detail.salesOrder.taxAmount || 0);
                    let billTaxAmount = 0;
                    let billGrandTotal = Number(detail.salesOrder.grandTotal || 0);
                    let billTaxLabel = "Tax";

                    if (activeInvoice) {
                      billTaxAmount = Number(activeInvoice.taxAmount || 0);
                      billGrandTotal = Number(activeInvoice.grandTotal || 0);
                      if (defaultTaxRate > 0 && billTaxAmount > 0) {
                        billTaxLabel = `Tax (${defaultTaxRate}%)`;
                      }
                    } else if (soTax > 0) {
                      billTaxAmount = soTax;
                    } else if (defaultTaxRate > 0) {
                      billTaxAmount = Number(((billGrandTotal * defaultTaxRate) / 100).toFixed(2));
                      billGrandTotal = Number((billGrandTotal + billTaxAmount).toFixed(2));
                      billTaxLabel = `Tax (${defaultTaxRate}%)`;
                    }

                    const isPaid = activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0;

                    return (
                      <>
                        {billTaxAmount > 0 && (
                          <div className="pt-2 border-t flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground">{billTaxLabel}</span>
                            <span className="font-medium text-foreground">₹{billTaxAmount}</span>
                          </div>
                        )}
                        <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                          <span className="font-bold text-foreground">
                            {billTaxAmount > 0 ? "Total (incl. tax)" : "Total"}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-lg text-[#176B4D] dark:text-emerald-300">₹{billGrandTotal}</span>
                            {isPaid ? (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                Paid
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                Unpaid
                              </span>
                            )}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Single Manage Tags Expandable (No duplicate Print All button) */}
                {detail.garments.length > 0 && (
                  <div className="rounded-xl border bg-card p-3.5 space-y-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowManageTags((v) => !v)}
                      className="w-full flex items-center justify-between gap-2 font-bold text-foreground"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="h-4 w-4 text-[#176B4D]" />
                        Manage Tags ({activeGarments.length} clothes)
                      </span>
                      {showManageTags ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    {showManageTags && (
                      <div className="space-y-3 pt-2 border-t">
                        {selectedTagIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => printTagsMutation.mutate(selectedTagIds)}
                            className="w-full min-h-[38px] rounded-lg bg-[#176B4D] text-white font-bold py-1.5"
                          >
                            Print Selected ({selectedTagIds.length})
                          </button>
                        )}
                        <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto">
                          {detail.garments.map((g) => {
                            const isRetired = g.processingStatus === "RETIRED";
                            const checked = selectedTagIds.includes(g._id);
                            return (
                              <div
                                key={g._id}
                                className={`rounded-lg border bg-[#F7F8FA] dark:bg-muted/20 px-2.5 py-2 flex items-center justify-between ${
                                  isRetired ? "opacity-50" : ""
                                }`}
                              >
                                <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
                                  {!isRetired && (
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedTagIds((prev) =>
                                          checked ? prev.filter((id) => id !== g._id) : [...prev, g._id],
                                        )
                                      }
                                      className="h-4 w-4"
                                    />
                                  )}
                                  <div>
                                    <div className="font-bold text-foreground">
                                      {getServiceLabel(g.serviceCode, settings)} #{g.sequenceNumber} of {g.categoryTotal}
                                      {isRetired ? " (Removed)" : ""}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                      Tag {g.garmentNumber}
                                      {g.description ? ` · ${g.description}` : ""}
                                    </div>
                                  </div>
                                </label>
                                {!isRetired && (
                                  <button
                                    type="button"
                                    onClick={() => printTagsMutation.mutate([g._id])}
                                    className="min-h-[32px] rounded-lg border bg-card px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                                  >
                                    Print 1
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {!isFinished && (
                          <div className="rounded-xl border bg-[#F7F8FA] dark:bg-muted/20 p-2.5 space-y-2">
                            <div className="font-bold inline-flex items-center gap-1">
                              <SlidersHorizontal className="h-3.5 w-3.5" /> Add or Remove Clothes
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={adjustGroupId || order.serviceGroups[0]?.groupId || ""}
                                onChange={(e) => setAdjustGroupId(e.target.value)}
                                className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                              >
                                {order.serviceGroups.map((g) => (
                                  <option key={g.groupId} value={g.groupId}>
                                    {getServiceLabel(g.code, settings)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                value={appendTagCount}
                                onChange={(e) => setAppendTagCount(e.target.value)}
                                placeholder="+ Extra clothes"
                                className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                              />
                              <input
                                value={adjustReason}
                                onChange={(e) => setAdjustReason(e.target.value)}
                                placeholder="Reason (optional)"
                                className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => adjustTagsMutation.mutate()}
                              disabled={
                                (selectedTagIds.length === 0 && Number(appendTagCount || 0) <= 0) ||
                                adjustTagsMutation.isPending
                              }
                              className="w-full min-h-[36px] rounded-lg bg-[#176B4D] hover:bg-[#12563E] py-1.5 font-bold text-white disabled:opacity-50"
                            >
                              Save Tag Changes ({selectedTagIds.length} remove, +{appendTagCount})
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible More Options (with 2-step Cancel confirmation) */}
                {!isFinished && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowMoreOptions((v) => !v)}
                      className="w-full min-h-[40px] px-4 rounded-xl border bg-background hover:bg-muted text-xs font-semibold text-muted-foreground flex items-center justify-center gap-2"
                    >
                      <span>More options (Add-ons, History, Cancel Order)</span>
                      {showMoreOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    {showMoreOptions && (
                      <div className="mt-3 space-y-4 pt-3 border-t text-xs">
                        {order.pricingStatus === "PENDING" &&
                          ["COLLECTED", "RECEIVED", "PROCESSING", "READY"].includes(order.lifecycle) && (
                            <div className="space-y-2">
                              <div className="font-bold">Confirm Bill Price &amp; Extras</div>
                              {(settings?.addOnRates?.filter((a) => a.isActive !== false).length || 0) > 0 && (
                                <div className="space-y-1.5">
                                  {settings?.addOnRates
                                    .filter((a) => a.isActive !== false)
                                    .map((a) => {
                                      const existing = selectedAddOns.find((x) => x.code === a.code);
                                      return (
                                        <div key={a.code} className="flex items-center justify-between gap-2">
                                          <label className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(existing)}
                                              onChange={(e) =>
                                                setSelectedAddOns((prev) =>
                                                  e.target.checked
                                                    ? [...prev, { code: a.code, quantity: 1 }]
                                                    : prev.filter((x) => x.code !== a.code),
                                                )
                                              }
                                            />
                                            <span>
                                              {a.label} (₹{a.rate})
                                            </span>
                                          </label>
                                          {existing && (
                                            <input
                                              type="number"
                                              min={1}
                                              value={existing.quantity}
                                              onChange={(e) =>
                                                setSelectedAddOns((prev) =>
                                                  prev.map((x) =>
                                                    x.code === a.code
                                                      ? { ...x, quantity: Math.max(1, Number(e.target.value || 1)) }
                                                      : x,
                                                  ),
                                                )
                                              }
                                              className="w-14 rounded border px-2 py-0.5"
                                            />
                                          )}
                                        </div>
                                      );
                                    })}
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => confirmPriceMutation.mutate()}
                                disabled={confirmPriceMutation.isPending}
                                className="w-full min-h-[38px] rounded-xl bg-[#176B4D] py-2 font-bold text-white hover:bg-[#12563E] disabled:opacity-50"
                              >
                                {confirmPriceMutation.isPending ? "Confirming..." : "Confirm Price & Create Bill"}
                              </button>
                            </div>
                          )}

                        <div className="space-y-2">
                          <div className="font-bold text-rose-700 dark:text-rose-300">Cancel Order</div>
                          <input
                            value={cancelReason}
                            onChange={(e) => {
                              setCancelReason(e.target.value);
                              if (confirmCancelStep) setConfirmCancelStep(false);
                            }}
                            placeholder="Why is this order cancelled?"
                            className="w-full min-h-[38px] rounded-lg border px-2.5 py-1.5 bg-background"
                          />
                          {!confirmCancelStep ? (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelStep(true)}
                              disabled={!cancelReason.trim()}
                              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                            >
                              <Ban className="h-3.5 w-3.5" /> Cancel Order
                            </button>
                          ) : (
                            <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 space-y-2">
                              <p className="font-semibold text-rose-900 dark:text-rose-200">
                                Cancel order #{order.orderNumber}? You cannot undo this.
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelStep(false)}
                                  className="min-h-[36px] rounded-lg border bg-card px-3 py-1.5 font-semibold text-foreground"
                                >
                                  Keep Order
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cancelMutation.mutate()}
                                  disabled={cancelMutation.isPending}
                                  className="min-h-[36px] rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 font-bold text-white disabled:opacity-50"
                                >
                                  {cancelMutation.isPending ? "Cancelling..." : "Yes, Cancel Order"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t">
                          <LaundryWorkTimeline order={order} workspaceId={workspaceId} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Floating Feedback Toast (Always visible even when scrolled) */}
      {feedback && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-40 max-w-md rounded-2xl border px-4 py-3 text-sm font-semibold flex items-center justify-between gap-4 shadow-lg ${
            feedback.isError
              ? "bg-rose-50 dark:bg-rose-950 border-rose-300 text-rose-900 dark:text-rose-100"
              : "bg-[#176B4D] border-[#12563E] text-white"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-black/10 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showCreate && (
        <CreateLaundryOrderModal
          workspaceId={workspaceId}
          settings={settings}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            setSelectedOrderId(created._id);
            setFeedback({ text: `Order #${created.orderNumber} created!` });
            invalidate();
          }}
          onPrintInvoice={
            canWriteInvoices && canConfirmLaundryOrder
              ? (created) => {
                  setShowCreate(false);
                  setSelectedOrderId(created._id);
                  setFeedback({ text: `Order #${created.orderNumber} created!` });
                  invalidate();
                  printBillMutation.mutate(created);
                }
              : undefined
          }
        />
      )}

      {showEditModal && order && (
        <EditLaundryOrderModal
          order={order}
          settings={settings}
          onClose={() => setShowEditModal(false)}
          onSaved={(updated) => {
            setShowEditModal(false);
            setFeedback({ text: `Order #${updated.orderNumber} updated!` });
            invalidate();
          }}
        />
      )}

      <LaundryTagPrintModal job={tagPrintJob} onClose={() => setTagPrintJob(null)} />

      <InvoicePrintPreviewModal
        isOpen={Boolean(previewInvoice)}
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          setPreviewInvoice(updated);
          invalidate();
        }}
        businessInfo={docProps.businessInfo}
        paymentInstructions={docProps.paymentInstructions}
        design={docProps.design}
      />
    </div>
  );
}
