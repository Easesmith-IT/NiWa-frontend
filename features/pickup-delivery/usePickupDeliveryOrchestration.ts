"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../lib/api/api-client";
import type { BillDiscountInput, PaymentMethod } from "../../lib/api/sales-api";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { toDcItemPayloads } from "../laundry/DcItemsEditor";
import {
  assignPickupDeliveryVisit,
  collectAndCompleteDeliveryVisit,
  collectVisitAndCreateOrder,
  createPickupDeliveryVisit,
  dispatchPickupDeliveryVisit,
  getVisitInvoicePdf,
  prepareDeliveryBill,
  recordVisitAttempt,
  reschedulePickupDeliveryVisit,
} from "../laundry/laundry-api";
import { defaultReadyByInput, getAvailableServiceCodes, isItemizedService } from "../laundry/laundry-labels";
import {
  useLaundryOrders,
  useLaundrySettings,
  usePickupDeliveryVisits,
  useUnscheduledVisits,
} from "../laundry/laundry.queries";
import { listPeople } from "../people/people.api";
import {
  buildPickupDeliveryVisitParams,
  extractPickupDeliveryError,
  type CollectDraftGroup,
  type VisitDayFilter,
  type VisitStatusTab,
} from "./pickup-delivery.utils";

export function usePickupDeliveryOrchestration() {
  const { activeWorkspaceId: workspaceId, activeMembership } = useWorkspace();
  const qc = useQueryClient();

  const isRestrictedMember = activeMembership?.accessMode === "RESTRICTED";
  const canReadAllOrders =
    !isRestrictedMember ||
    ((activeMembership?.permissions?.["laundry.orders"] === "READ" ||
      activeMembership?.permissions?.["laundry.orders"] === "WRITE") &&
      (activeMembership?.dataScope?.orders ?? "ALL") === "ALL");
  const canBookVisit =
    !isRestrictedMember ||
    (activeMembership?.permissions?.["pickup_delivery.visits"] === "WRITE" &&
      (activeMembership?.dataScope?.pickupDelivery ?? "ALL") === "ALL");

  const [statusTab, setStatusTab] = useState<VisitStatusTab>("ACTIVE");
  const [typeFilter, setTypeFilter] = useState("");
  const [dayFilter, setDayFilter] = useState<VisitDayFilter>("ALL");
  const [pickedDate, setPickedDate] = useState("");
  const [search, setSearch] = useState("");
  const [riderFilter, setRiderFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [assigneeByVisit, setAssigneeByVisit] = useState<Record<string, string>>({});
  const [paymentMethodByVisit, setPaymentMethodByVisit] = useState<Record<string, PaymentMethod>>({});
  const [billingVisitId, setBillingVisitId] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [discountVisitId, setDiscountVisitId] = useState<string | null>(null);
  const [visitDiscount, setVisitDiscount] = useState<BillDiscountInput | null>(null);
  const [visitDiscountReason, setVisitDiscountReason] = useState("");
  const [collectCommandId, setCollectCommandId] = useState<string | null>(null);

  const actionKeysRef = useRef<Record<string, { commandId: string; idempotencyKey: string }>>({});
  const getActionKeys = (key: string) => {
    if (!actionKeysRef.current[key]) {
      actionKeysRef.current[key] = {
        commandId: crypto.randomUUID(),
        idempotencyKey: crypto.randomUUID(),
      };
    }
    return actionKeysRef.current[key];
  };

  // Create visit state
  const [showCreate, setShowCreate] = useState(false);
  const [visitType, setVisitType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [requestMode, setRequestMode] = useState<"CUSTOMER" | "ORDER">("CUSTOMER");
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [addressSnapshot, setAddressSnapshot] = useState("");
  const [scheduledStart, setScheduledStart] = useState(() => defaultReadyByInput(2));

  // Doorstep Collect & Create Order state
  const [collectVisit, setCollectVisit] = useState<{ id: string; revision: number } | null>(null);
  const [collectGroups, setCollectGroups] = useState<CollectDraftGroup[]>([
    { service: "WI", weight: "", clothes: "", dcItems: [] },
  ]);
  const [collectUrgent, setCollectUrgent] = useState(false);
  const [collectReadyBy, setCollectReadyBy] = useState(() => defaultReadyByInput(24));
  const [showCollectDiscount, setShowCollectDiscount] = useState(false);
  const [collectDiscount, setCollectDiscount] = useState<BillDiscountInput | null>(null);
  const [collectDiscountReason, setCollectDiscountReason] = useState("");

  // Inline modal state for Failed or Reschedule
  const [activeActionVisit, setActiveActionVisit] = useState<{
    id: string;
    revision: number;
    mode: "FAIL" | "RESCHEDULE";
  } | null>(null);
  const [failReason, setFailReason] = useState("Customer not available");
  const [failCustody, setFailCustody] = useState<"WITH_DRIVER" | "RETURNED_TO_LAUNDRY">("WITH_DRIVER");
  const [rescheduleDate, setRescheduleDate] = useState(() => defaultReadyByInput(24));

  const { data: settings } = useLaundrySettings(!canReadAllOrders);
  const availableServiceCodes = getAvailableServiceCodes(settings);

  useEffect(() => {
    if (!settings || availableServiceCodes.length === 0) return;
    setCollectGroups((prev) => {
      if (
        prev.length === 1 &&
        !availableServiceCodes.includes(prev[0].service) &&
        !prev[0].weight &&
        !prev[0].clothes &&
        prev[0].dcItems.length === 0
      ) {
        return [{ ...prev[0], service: availableServiceCodes[0] }];
      }
      return prev;
    });
  }, [settings, availableServiceCodes.join(",")]);
  const taxRatePercent =
    (settings as any)?.defaultTax?.enabled && ((settings as any)?.defaultTax?.ratePercent ?? 0) > 0
      ? Number((settings as any).defaultTax.ratePercent)
      : 0;
  const allowUnpaidHandover = Boolean(settings?.policies?.allowUnpaidHandover);
  const allowDriverDiscount = canReadAllOrders || settings?.policies?.allowDriverDiscount !== false;

  const { data: peopleList = [] } = useQuery({
    queryKey: ["crm-people", customerSearch.trim()],
    queryFn: () => listPeople(customerSearch.trim() ? { search: customerSearch.trim() } : undefined),
    enabled: Boolean(workspaceId && showCreate && canBookVisit && requestMode === "CUSTOMER"),
  });

  const { data: ordersData } = useLaundryOrders(
    { limit: 50 },
    Boolean(workspaceId && canReadAllOrders && showCreate && (requestMode === "ORDER" || visitType === "DELIVERY")),
  );

  const { data: unscheduledData } = useUnscheduledVisits(
    {
      type: typeFilter || undefined,
      page: statusTab === "NEEDS_SCHEDULING" ? page : 1,
      limit: statusTab === "NEEDS_SCHEDULING" ? pageSize : 20,
    },
    Boolean(workspaceId && canBookVisit),
  );

  const visitParams = useMemo(
    () =>
      buildPickupDeliveryVisitParams({
        page,
        pageSize,
        statusTab,
        typeFilter,
        riderFilter,
        search,
        dayFilter,
        pickedDate,
      }),
    [page, pageSize, statusTab, typeFilter, riderFilter, search, dayFilter, pickedDate],
  );

  const { data: visitsData, isLoading } = usePickupDeliveryVisits(visitParams);

  const { data: membersData } = useQuery({
    queryKey: ["workspace-members-list", workspaceId],
    queryFn: async () => {
      const res = await apiClient.get("/workspace/members");
      return res.data?.data?.members || res.data?.data || [];
    },
    enabled: Boolean(workspaceId && canBookVisit),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["pickup-delivery", workspaceId] });
    if (canReadAllOrders) {
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
    }
  };

  const createAndIssueBillMutation = useMutation({
    mutationFn: async ({ visitId }: { visitId: string }) => {
      setBillingVisitId(visitId);
      const { commandId } = getActionKeys(`bill:${visitId}`);
      const discountPayload =
        discountVisitId === visitId && visitDiscount && visitDiscount.value > 0
          ? { discount: visitDiscount, discountReason: visitDiscountReason.trim() || null }
          : {};
      return prepareDeliveryBill(visitId, { commandId, ...discountPayload });
    },
    onSuccess: (_, vars) => {
      delete actionKeysRef.current[`bill:${vars.visitId}`];
      setBillingVisitId(null);
      setDiscountVisitId(null);
      setVisitDiscount(null);
      setVisitDiscountReason("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => {
      setBillingVisitId(null);
      setErrorMsg(extractPickupDeliveryError(err, "Could not create bill"));
    },
  });

  const collectPaymentMutation = useMutation({
    mutationFn: async ({
      visitId,
      expectedRevision,
      amount,
      method,
      completeDelivery = true,
    }: {
      visitId: string;
      expectedRevision: number;
      amount: number;
      method: PaymentMethod;
      completeDelivery?: boolean;
    }) => {
      setBillingVisitId(visitId);
      const { commandId, idempotencyKey } = getActionKeys(`collect:${visitId}`);
      const discountPayload =
        discountVisitId === visitId && visitDiscount && visitDiscount.value > 0
          ? { discount: visitDiscount, discountReason: visitDiscountReason.trim() || null }
          : {};
      return collectAndCompleteDeliveryVisit(visitId, {
        commandId,
        expectedRevision,
        paymentMethod: method,
        amount,
        idempotencyKey,
        completeDelivery,
        ...discountPayload,
      });
    },
    onSuccess: (_, vars) => {
      delete actionKeysRef.current[`collect:${vars.visitId}`];
      setBillingVisitId(null);
      setDiscountVisitId(null);
      setVisitDiscount(null);
      setVisitDiscountReason("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => {
      setBillingVisitId(null);
      setErrorMsg(extractPickupDeliveryError(err, "Could not save payment"));
    },
  });

  const openVisitBillPdf = async (visitId: string) => {
    try {
      setBillingVisitId(visitId);
      const blob = await getVisitInvoicePdf(visitId);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setErrorMsg(extractPickupDeliveryError(err, "Could not open bill PDF"));
    } finally {
      setBillingVisitId(null);
    }
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createPickupDeliveryVisit({
        type: visitType,
        subjectType: "LAUNDRY_ORDER",
        ...(requestMode === "ORDER" || visitType === "DELIVERY"
          ? { subjectId }
          : { customerType: "PERSON", customerId }),
        addressSnapshot: addressSnapshot || undefined,
        scheduledStart: scheduledStart ? new Date(scheduledStart).toISOString() : undefined,
      }),
    onSuccess: () => {
      setShowCreate(false);
      setSubjectId("");
      setCustomerId("");
      setAddressSnapshot("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Could not create visit")),
  });

  const collectAndCreateMutation = useMutation({
    mutationFn: () => {
      if (!collectVisit) throw new Error("No visit selected");
      const serviceGroups = collectGroups.map((cg) =>
        isItemizedService(cg.service, settings)
          ? {
              code: cg.service,
              dcItems: toDcItemPayloads(cg.dcItems, settings, {
                includePriceOverride: true,
                serviceCode: cg.service,
              }),
            }
          : {
              code: cg.service,
              collectedQuantity: Number(cg.weight || 0),
              garmentCount: cg.clothes ? Number(cg.clothes) : undefined,
            },
      );
      return collectVisitAndCreateOrder(collectVisit.id, {
        commandId: collectCommandId || crypto.randomUUID(),
        expectedRevision: collectVisit.revision,
        priority: collectUrgent ? "URGENT" : "NORMAL",
        promisedReturnAt: collectReadyBy ? new Date(collectReadyBy).toISOString() : undefined,
        discount: collectDiscount && collectDiscount.value > 0 ? collectDiscount : undefined,
        discountReason: collectDiscountReason.trim() || undefined,
        serviceGroups,
      });
    },
    onSuccess: () => {
      setCollectVisit(null);
      setCollectCommandId(null);
      setCollectGroups([{ service: availableServiceCodes[0] || "WI", weight: "", clothes: "", dcItems: [] }]);
      setShowCollectDiscount(false);
      setCollectDiscount(null);
      setCollectDiscountReason("");
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Could not create order at pickup")),
  });

  const assignMutation = useMutation({
    mutationFn: ({
      visitId,
      memberId,
      expectedRevision,
    }: {
      visitId: string;
      memberId: string;
      expectedRevision: number;
    }) => assignPickupDeliveryVisit(visitId, { memberId, expectedRevision }),
    onSuccess: (res) => {
      setWarnings(res.attendanceWarnings || []);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Could not assign driver")),
  });

  const dispatchMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      dispatchPickupDeliveryVisit(visitId, { expectedRevision }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Could not start trip")),
  });

  const attemptMutation = useMutation({
    mutationFn: ({
      visitId,
      expectedRevision,
      outcome,
    }: {
      visitId: string;
      expectedRevision: number;
      outcome: "COMPLETED" | "FAILED";
    }) =>
      recordVisitAttempt(visitId, {
        expectedRevision,
        outcome,
        reason: outcome === "FAILED" ? failReason : undefined,
        custodyResult: outcome === "FAILED" ? failCustody : undefined,
      }),
    onSuccess: () => {
      setActiveActionVisit(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Update failed")),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      reschedulePickupDeliveryVisit(visitId, {
        expectedRevision,
        scheduledStart: new Date(rescheduleDate).toISOString(),
        reason: failReason || "Rescheduled by staff",
      }),
    onSuccess: () => {
      setActiveActionVisit(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Reschedule failed")),
  });

  const quickScheduleMutation = useMutation({
    mutationFn: (item: { orderId: string; visitType: "PICKUP" | "DELIVERY"; address: string }) =>
      createPickupDeliveryVisit({
        type: item.visitType,
        subjectType: "LAUNDRY_ORDER",
        subjectId: item.orderId,
        addressSnapshot: item.address || "Address on file",
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(extractPickupDeliveryError(err, "Could not schedule visit")),
  });

  const visits = visitsData?.items || [];
  const totalVisits = visitsData?.total ?? visits.length;
  const unscheduledItems = unscheduledData?.items || [];
  const unscheduledTotal = unscheduledData?.total ?? unscheduledItems.length;
  const ordersById = new Map((ordersData?.items || []).map((o) => [o._id, o]));

  return {
    canBookVisit,
    settings,
    taxRatePercent,
    allowUnpaidHandover,
    allowDriverDiscount,
    statusTab,
    setStatusTab,
    typeFilter,
    setTypeFilter,
    dayFilter,
    setDayFilter,
    pickedDate,
    setPickedDate,
    search,
    setSearch,
    riderFilter,
    setRiderFilter,
    showFilters,
    setShowFilters,
    page,
    setPage,
    pageSize,
    setPageSize,
    assigneeByVisit,
    setAssigneeByVisit,
    paymentMethodByVisit,
    setPaymentMethodByVisit,
    billingVisitId,
    warnings,
    errorMsg,
    discountVisitId,
    setDiscountVisitId,
    visitDiscount,
    setVisitDiscount,
    visitDiscountReason,
    setVisitDiscountReason,
    showCreate,
    setShowCreate,
    visitType,
    setVisitType,
    requestMode,
    setRequestMode,
    customerId,
    setCustomerId,
    customerSearch,
    setCustomerSearch,
    showCustomerDropdown,
    setShowCustomerDropdown,
    subjectId,
    setSubjectId,
    addressSnapshot,
    setAddressSnapshot,
    scheduledStart,
    setScheduledStart,
    collectVisit,
    setCollectVisit,
    setCollectCommandId,
    collectGroups,
    setCollectGroups,
    collectUrgent,
    setCollectUrgent,
    collectReadyBy,
    setCollectReadyBy,
    showCollectDiscount,
    setShowCollectDiscount,
    collectDiscount,
    setCollectDiscount,
    collectDiscountReason,
    setCollectDiscountReason,
    activeActionVisit,
    setActiveActionVisit,
    failReason,
    setFailReason,
    failCustody,
    setFailCustody,
    rescheduleDate,
    setRescheduleDate,
    peopleList,
    ordersData,
    ordersById,
    unscheduledItems,
    unscheduledTotal,
    visits,
    totalVisits,
    isLoading,
    membersData: membersData || [],
    openVisitBillPdf,
    createAndIssueBillMutation,
    collectPaymentMutation,
    createMutation,
    collectAndCreateMutation,
    assignMutation,
    dispatchMutation,
    attemptMutation,
    rescheduleMutation,
    quickScheduleMutation,
  };
}
