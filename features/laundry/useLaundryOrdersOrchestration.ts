"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAICalls } from "../../lib/api/ai-calling-api";
import {
  createInvoiceFromSalesOrder,
  getInvoices,
  getInvoiceSettings,
  issueInvoice,
  recordInvoicePayment,
  type InvoiceItem,
  type PaymentMethod,
} from "../../lib/api/sales-api";
import { mapInvoiceSettingsToDocumentProps } from "../../lib/utils/invoice-settings-mapper";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceModules } from "../../lib/workspace/use-workspace-modules";
import { sendTextMessage } from "../messages/message.api";
import { getPerson } from "../people/people.api";
import type { LaundryTagPrintJob } from "./LaundryTagPrinter";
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
} from "./laundry-api";
import {
  LIFECYCLE_UI,
  defaultReadyByInput,
  formatHumanDate,
  getNextProcessingStartStage,
  isItemizedOrderGroup,
} from "./laundry-labels";
import {
  DEFAULT_PAGE_SIZE,
  buildCheckInServiceGroupsPayload,
  buildCollectServiceGroupsPayload,
  buildLaundryOrdersQueryParams,
  extractLaundryApiError,
  filterCustomerAiCalls,
  type CollectGroupInput,
  type DayFilter,
  type StageTab,
} from "./laundry-orders-view.utils";
import {
  useLaundryDashboard,
  useLaundryOrder,
  useLaundryOrders,
  useLaundrySettings,
} from "./laundry.queries";

export function useLaundryOrdersOrchestration() {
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

  const [collectGroupInputs, setCollectGroupInputs] = useState<Record<string, CollectGroupInput>>({});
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
    if (searchParams.get("action") === "create") setShowCreate(true);
    const qOrderId = searchParams.get("orderId");
    if (qOrderId) {
      hasAutoSelectedRef.current = true;
      setSelectedOrderId(qOrderId);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!search.trim()) {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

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
        if (showRecentCallsDrawer) setShowRecentCallsDrawer(false);
        else if (selectedOrderId) setSelectedOrderId(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showCreate, showEditModal, previewInvoice, tagPrintJob, showRecentCallsDrawer, selectedOrderId]);

  useEffect(() => {
    if (!feedback || feedback.isError) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const isSearching = Boolean(debouncedSearch.trim());
  const isCreatedDayTab = stageTab === "DONE" || stageTab === "CALLED";

  const queryParams = useMemo(
    () =>
      buildLaundryOrdersQueryParams({
        debouncedSearch,
        urgentOnly,
        page,
        pageSize,
        stageTab,
        dayFilter,
        pickedDate,
      }),
    [debouncedSearch, urgentOnly, page, pageSize, stageTab, dayFilter, pickedDate],
  );

  const { data: settings } = useLaundrySettings();
  const { data: dashboard } = useLaundryDashboard();
  const { data: ordersData, isLoading, isPlaceholderData } = useLaundryOrders(queryParams);
  const { data: phoneOrdersCountData } = useLaundryOrders({ source: "PHONE", page: 1, limit: 1 });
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
    if (ordersData && page > totalPages) setPage(totalPages);
  }, [ordersData, page, totalPages]);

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

  const handleSelectOrder = (orderId: string | null) => {
    if (!orderId || selectedOrderId === orderId) {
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

  const collectMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      return collectLaundryOrder(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        promisedReturnAt: new Date(collectPromise).toISOString(),
        serviceGroups: buildCollectServiceGroupsPayload(detail.order, collectGroupInputs, settings),
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Clothes pickup saved! Now you can check in & print tags." });
      invalidate();
    },
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not confirm pickup"), isError: true }),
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
        serviceGroups: buildCheckInServiceGroupsPayload(detail.order, collectGroupInputs, settings),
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
        text: job ? "Checked in and tags are ready to print!" : "Order checked in and tags created!",
      });
      if (job) setTagPrintJob(job);
      invalidate();
    },
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not check in order"), isError: true }),
  });

  const printTagsMutation = useMutation({
    mutationFn: (garmentIds?: string[]) => {
      if (!detail?.order) throw new Error("No order selected");
      return createTagPrintJob(detail.order._id, garmentIds?.length ? { garmentIds } : {});
    },
    onSuccess: (job) => setTagPrintJob(job),
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not prepare tags"), isError: true }),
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
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not update tags"), isError: true }),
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
    onSuccess: () => {
      const stage = getNextProcessingStartStage(
        (detail?.garments || []).filter((g) => g.processingStatus === "RECEIVED"),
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
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not start washing"), isError: true }),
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
      return markLaundryOrderReady(detail.order._id, { expectedRevision: detail.order.revision });
    },
    onSuccess: () => {
      setFeedback({ text: "Packed and marked Ready for customer!" });
      invalidate();
    },
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not mark ready"), isError: true }),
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
        if (hasMissingWeight || hasMissingDc) throw new Error("NEEDS_WEIGHT");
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
        } catch (err: unknown) {
          if ((err as { response?: { status?: number } })?.response?.status !== 409) throw err;
          const retry = await getInvoices({ salesOrderId: soId, limit: 5 });
          inv =
            (retry.data || []).find((row) => row.status === "ISSUED" || row.status === "DRAFT") || null;
          if (!inv) throw err;
        }
      }
      if (inv.status === "DRAFT") inv = await issueInvoice(inv._id);
      return inv;
    },
    onSuccess: (inv) => {
      setPreviewInvoice(inv);
      invalidate();
    },
    onError: (err) => {
      if ((err as Error)?.message === "NEEDS_WEIGHT") {
        setHighlightCheckIn(true);
        checkInCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        setFeedback({
          text: "Enter the weight or Dry Clean items first so we can prepare the bill.",
          isError: true,
        });
        return;
      }
      setFeedback({ text: extractLaundryApiError(err, "Could not prepare bill"), isError: true });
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
        } catch (err: unknown) {
          if ((err as { response?: { status?: number } })?.response?.status !== 409) throw err;
          const retry = await getInvoices({ salesOrderId: currentOrder.salesOrderId, limit: 5 });
          inv = (retry.data || []).find((r) => r.status === "ISSUED" || r.status === "DRAFT") || null;
        }
      }
      if (inv && inv.status === "DRAFT") inv = await issueInvoice(inv._id);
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
        text: alsoHandover ? "Bill paid & clothes handed over! Order completed." : "Payment recorded!",
      });
      invalidate();
    },
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not complete payment"), isError: true }),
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
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not confirm price"), isError: true }),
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
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not send WhatsApp"), isError: true }),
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
    onError: (err) => setFeedback({ text: extractLaundryApiError(err, "Could not cancel order"), isError: true }),
  });

  const counts = dashboard?.counts;
  const order = detail?.order;
  const lifecycleMeta = order ? LIFECYCLE_UI[order.lifecycle] : null;
  const activeGarments = (detail?.garments || []).filter((g) => g.processingStatus !== "RETIRED");
  const isFinished = order ? ["COMPLETED", "CANCELLED"].includes(order.lifecycle) : false;
  const isOrderLate = Boolean(
    order && !isFinished && order.promisedReturnAt && new Date(order.promisedReturnAt).getTime() < Date.now(),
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

  const customerAiCalls = useMemo(
    () => (hasAiCalling ? filterCustomerAiCalls(aiCallsData?.calls, order?.customer?.phone) : []),
    [hasAiCalling, order?.customer?.phone, aiCallsData?.calls],
  );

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

  return {
    workspaceId,
    hasAiCalling,
    canReadSalesOrders,
    canWriteInvoices,
    canConfirmLaundryOrder,
    stageTab,
    dayFilter,
    setDayFilter,
    pickedDate,
    setPickedDate,
    page,
    setPage,
    pageSize,
    setPageSize,
    search,
    setSearch,
    urgentOnly,
    setUrgentOnly,
    selectedOrderId,
    setSelectedOrderId,
    showCreate,
    setShowCreate,
    showEditModal,
    setShowEditModal,
    showMoreOptions,
    setShowMoreOptions,
    showCustomerDetails,
    setShowCustomerDetails,
    showManageTags,
    setShowManageTags,
    showRecentCallsDrawer,
    setShowRecentCallsDrawer,
    confirmCancelStep,
    setConfirmCancelStep,
    highlightCheckIn,
    previewInvoice,
    setPreviewInvoice,
    tagPrintJob,
    setTagPrintJob,
    feedback,
    setFeedback,
    searchInputRef,
    detailPanelRef,
    checkInCardRef,
    collectGroupInputs,
    setCollectGroupInputs,
    collectPromise,
    setCollectPromise,
    paymentMethod,
    setPaymentMethod,
    selectedTagIds,
    setSelectedTagIds,
    appendTagCount,
    setAppendTagCount,
    adjustGroupId,
    setAdjustGroupId,
    adjustReason,
    setAdjustReason,
    cancelReason,
    setCancelReason,
    selectedAddOns,
    setSelectedAddOns,
    waDraftMsg,
    setWaDraftMsg,
    setShowWaBox,
    showWaBox,
    isSearching,
    isCreatedDayTab,
    settings,
    counts,
    filteredOrders,
    totalOrders,
    totalPages,
    showDayGroups,
    isLoading,
    isPlaceholderData,
    phoneOrdersTotal: phoneOrdersCountData?.total,
    detail,
    order,
    activeGarments,
    isFinished,
    isOrderLate,
    canPrintBillAction,
    canCheckInHere,
    showDetailPane,
    activeInvoice,
    invoiceSettings,
    docProps,
    customerPerson,
    customerOrders: customerOrdersData?.items,
    customerAiCalls,
    aiCalls: aiCallsData?.calls || [],
    invalidate,
    handleTabChange,
    handleSelectOrder,
    handleOpenBillPrint,
    handleQuickPrintTags,
    openWaComposer,
    collectMutation,
    receiveAndMaybePrintMutation,
    printTagsMutation,
    adjustTagsMutation,
    startWashingMutation,
    packAndReadyMutation,
    printBillMutation,
    payAndHandoverMutation,
    confirmPriceMutation,
    waMutation,
    priorityMutation,
    cancelMutation,
  };
}
